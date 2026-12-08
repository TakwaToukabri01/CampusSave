
const { db, auth } = require('../config/firebase');
const paymentService = require('../services/paymentService');
const notificationService = require('../services/notificationService');
const emailService = require('../services/emailService');
const { generateOrderQr } = require('../services/qrTokenService');

const COLLECTIONS = {
  classic: 'orders',
  surprise: 'surpriseBasketOrders'
};

const ACCEPTED_STATUSES = ['accepted', 'confirmed'];

const httpError = (status, message) =>
  Object.assign(new Error(message), { status });

const handle = (res, next, err) =>
  err.status
    ? res.status(err.status).json({ message: err.message })
    : next(err);

const isAccepted = status =>
  ACCEPTED_STATUSES.includes(status);

function getCollection(orderType) {
  const collection = COLLECTIONS[orderType || 'classic'];

  if (!collection) {
    throw httpError(400, 'Type de commande invalide');
  }

  return collection;
}

// CampusSave et DHMAD utilisent les montants en TND.
function getAmountTnd(order) {
  const total = Number(
    order.totalPrice ?? order.total ?? order.amount
  );

  if (!Number.isFinite(total) || total <= 0) {
    throw httpError(422, 'Montant de la commande invalide');
  }

  return Number(total.toFixed(3));
}

function toMillimes(order) {
  return Math.round(getAmountTnd(order) * 1000);
}

function getOrderTitle(order) {
  return order.offerTitle || order.basketTitle || 'Commande CampusSave';
}

// Vérification des informations retournées par DHMAD.
function isValidCompletedCharge(details, order, paymentRef) {
  if (details?.status !== 'completed') return false;

  if (details.merchantReference !== paymentRef) return false;

  if (details.currency !== 'TND') return false;

  const expectedAmount = getAmountTnd(order);
  const actualAmount = Number(details.amount);

  return (
    Number.isFinite(actualAmount) &&
    Math.abs(actualAmount - expectedAmount) < 0.001
  );
}

async function sendPaymentEmail(order, orderId, orderType = 'classic') {
  try {
    if (!auth || !order.studentId) return;

    const user = await auth.getUser(order.studentId);

    if (!user.email) {
      console.warn('Aucun e-mail associé à cet étudiant.');
      return;
    }

    // Génération du QR Code de retrait.
    let qrImage;

    try {
      ({ qrImage } = await generateOrderQr(orderId, orderType));
    } catch (error) {
      console.error("QR Code non généré pour l'e-mail :", error.message);
    }

    await emailService.sendPaymentConfirmationEmail({
      to: user.email,
      studentName: order.studentName,
      businessName: order.businessName,
      orderTitle: getOrderTitle(order),
      amount: order.totalPrice ?? order.total ?? order.amount,
      qrImage
    });
  } catch (error) {
    console.error('Erreur e-mail de paiement :', error.message);
  }
}

// Notification et e-mail après confirmation du paiement.
function notifyPayment(order, orderId, orderType = 'classic') {
  notificationService
    .sendToUser({
      uid: order.studentId,
      title: 'Paiement confirmé',
      body: 'Ta commande est payée. Ton QR Code est disponible dans ton espace CampusSave.',
      data: {
        orderId,
        orderType,
        status: 'accepted'
      }
    })
    .catch(error => {
      console.error('Notification échouée :', error.message);
    });

  sendPaymentEmail(order, orderId, orderType);
}

// Confirmation atomique du paiement.
async function markOrderAsPaid(
  orderRef,
  expectedPaymentRef = null,
  provider = 'dhmad'
) {
  return db.runTransaction(async tx => {
    const snap = await tx.get(orderRef);

    if (!snap.exists) {
      throw httpError(404, 'Commande introuvable');
    }

    const order = snap.data();

    if (
      expectedPaymentRef &&
      order.paymentRef !== expectedPaymentRef
    ) {
      throw httpError(409, 'Référence de paiement invalide');
    }

    // Vérifier d'abord si la commande est déjà payée.
    if (order.paymentStatus === 'paid') {
      return {
        already: true,
        order
      };
    }

    if (!isAccepted(order.status)) {
      throw httpError(
        409,
        'Le commerçant doit accepter la réservation avant le paiement.'
      );
    }

    tx.update(orderRef, {
      paymentStatus: 'paid',
      paymentProvider: provider,
      paidAt: new Date().toISOString()
    });

    return {
      already: false,
      order
    };
  });
}

// Création d'une session de paiement.
exports.initPayment = async (req, res, next) => {
  try {
    const { orderId, orderType = 'classic' } = req.body;

    if (typeof orderId !== 'string' || !orderId.trim()) {
      throw httpError(400, 'orderId requis');
    }

    const collection = getCollection(orderType);
    const orderRef = db.collection(collection).doc(orderId);
    const snap = await orderRef.get();

    if (!snap.exists) {
      throw httpError(404, 'Commande introuvable');
    }

    const order = snap.data();

    if (order.studentId !== req.user.uid) {
      throw httpError(403, 'Accès refusé');
    }

    if (order.paymentStatus === 'paid') {
      return res.json({
        orderId,
        orderType,
        paymentStatus: 'paid',
        status: order.status,
        simulated: order.paymentProvider !== 'dhmad',
        message: 'Commande déjà payée'
      });
    }

    if (!isAccepted(order.status)) {
      throw httpError(
        409,
        'Votre réservation doit être acceptée par le commerçant avant le paiement.'
      );
    }

    const mode = (
      process.env.PAYMENT_MODE || 'simulation'
    ).toLowerCase();

    // Mode simulation conservé comme solution de secours.
    if (mode === 'simulation') {
      const { already } = await markOrderAsPaid(
        orderRef,
        null,
        'simulation'
      );

      if (!already) {
        notifyPayment(order, orderId, orderType);
      }

      return res.json({
        orderId,
        orderType,
        paymentStatus: 'paid',
        status: order.status,
        simulated: true,
        message: 'Paiement simulé confirmé avec succès'
      });
    }

    if (mode !== 'dhmad') {
      throw httpError(
        500,
        'PAYMENT_MODE doit être simulation ou dhmad'
      );
    }

    const web = process.env.WEB_URL || 'http://localhost:5173';

    let studentEmail;

    if (auth && order.studentId) {
      try {
        const user = await auth.getUser(order.studentId);
        studentEmail = user.email;
      } catch (error) {
        console.warn(
          'E-mail étudiant indisponible :',
          error.message
        );
      }
    }

    const { payUrl, paymentRef, chargeId } =
      await paymentService.initPayment({
        amountMillimes: toMillimes(order),
        orderId,
        description: `Commande CampusSave ${orderId}`,
        successUrl:
          `${web}/payment/success?orderId=${encodeURIComponent(orderId)}&orderType=${orderType}`,
        email: studentEmail
      });

    await orderRef.update({
      paymentRef,
      chargeId: chargeId || null,
      paymentStatus: 'pending',
      paymentProvider: 'dhmad',
      paymentInitAt: new Date().toISOString()
    });

    return res.json({
      orderId,
      orderType,
      payUrl,
      paymentRef,
      paymentStatus: 'pending',
      status: order.status,
      simulated: false
    });

  } catch (error) {
    handle(res, next, error);
  }
};

// Recherche d'une commande avec sa référence DHMAD.
async function findOrderByPaymentRef(paymentRef) {
  for (const [orderType, collection] of Object.entries(COLLECTIONS)) {
    const snapshot = await db
      .collection(collection)
      .where('paymentRef', '==', paymentRef)
      .limit(1)
      .get();

    if (!snapshot.empty) {
      return {
        ref: snapshot.docs[0].ref,
        order: snapshot.docs[0].data(),
        orderId: snapshot.docs[0].id,
        orderType
      };
    }
  }

  return null;
}

// Endpoint conservé pour compatibilité.
exports.webhook = async (req, res, next) => {
  try {
    const paymentRef =
      req.query.merchant_reference ||
      req.query.merchantReference ||
      req.query.payment_ref;

    if (typeof paymentRef !== 'string' || !paymentRef) {
      throw httpError(400, 'Référence de paiement requise');
    }

    const found = await findOrderByPaymentRef(paymentRef);

    if (!found) {
      throw httpError(404, 'Paiement inconnu');
    }

    const details = await paymentService.getPaymentDetails(paymentRef);

    if (!isValidCompletedCharge(details, found.order, paymentRef)) {
      return res.json({
        received: true,
        completed: false
      });
    }

    const { already, order } = await markOrderAsPaid(
      found.ref,
      paymentRef,
      'dhmad'
    );

    if (!already) {
      notifyPayment(order, found.orderId, found.orderType);
    }

    return res.json({
      received: true,
      completed: true
    });

  } catch (error) {
    handle(res, next, error);
  }
};

// Vérification du paiement depuis l'application.
exports.getPaymentStatus = async (req, res, next) => {
  try {
    const { orderId } = req.params;
    const { orderType = 'classic' } = req.query;

    const collection = getCollection(orderType);
    const orderRef = db.collection(collection).doc(orderId);

    let snap = await orderRef.get();

    if (!snap.exists) {
      throw httpError(404, 'Commande introuvable');
    }

    let order = snap.data();

    if (order.studentId !== req.user.uid) {
      throw httpError(403, 'Accès refusé');
    }

    if (order.paymentStatus === 'paid') {
      return res.json({
        orderId,
        orderType,
        paymentStatus: 'paid',
        status: order.status,
        simulated: order.paymentProvider !== 'dhmad'
      });
    }

    if (!isAccepted(order.status)) {
      return res.json({
        orderId,
        orderType,
        paymentStatus: order.paymentStatus || 'unpaid',
        status: order.status || null,
        simulated: order.paymentProvider !== 'dhmad'
      });
    }

    // Interroger DHMAD uniquement pour les paiements en attente.
    if (
      order.paymentStatus === 'pending' &&
      order.paymentRef &&
      order.paymentProvider === 'dhmad'
    ) {
      try {
        const details = await paymentService.getPaymentDetails(
          order.paymentRef
        );

        if (isValidCompletedCharge(details, order, order.paymentRef)) {
          const { already, order: paidOrder } =
            await markOrderAsPaid(
              orderRef,
              order.paymentRef,
              'dhmad'
            );

          if (!already) {
            notifyPayment(paidOrder, orderId, orderType);
          }

          snap = await orderRef.get();
          order = snap.data();
        }
      } catch (error) {
        console.error(
          'Vérification DHMAD échouée :',
          error.message
        );
      }
    }

    return res.json({
      orderId,
      orderType,
      paymentStatus: order.paymentStatus || 'unpaid',
      status: order.status || null,
      simulated: order.paymentProvider !== 'dhmad'
    });

  } catch (error) {
    handle(res, next, error);
  }
};
