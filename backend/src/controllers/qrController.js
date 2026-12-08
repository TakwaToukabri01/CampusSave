
const { db } = require('../config/firebase');
const qrTokenService = require('../services/qrTokenService');
const notificationService = require('../services/notificationService');
const emailService = require('../services/emailService');

const COLLECTIONS = {
  classic: 'orders',
  surprise: 'surpriseBasketOrders',
};

const httpError = (status, message) =>
  Object.assign(new Error(message), { status });

const handle = (res, next, err) =>
  err.status
    ? res.status(err.status).json({ message: err.message })
    : next(err);

// Génération du QR code étudiant
exports.getOrderQr = async (req, res, next) => {
  try {
    const orderType = req.query.orderType || 'classic';
    const collection = COLLECTIONS[orderType];

    if (!collection) {
      throw httpError(400, 'Type de commande invalide');
    }

    const snap = await db
      .collection(collection)
      .doc(req.params.orderId)
      .get();

    if (!snap.exists) {
      throw httpError(404, 'Commande introuvable');
    }

    const order = snap.data();

    if (order.studentId !== req.user.uid) {
      throw httpError(403, 'Accès refusé');
    }

    if (order.paymentStatus !== 'paid') {
      throw httpError(402, 'Commande non payée');
    }

    if (order.status === 'completed' || order.status === 'cancelled') {
      throw httpError(
        409,
        'Cette commande ne peut plus être récupérée'
      );
    }

    const { token, qrImage } =
      await qrTokenService.generateOrderQr(snap.id, orderType);

    return res.json({ token, qrImage, orderType });
  } catch (err) {
    return handle(res, next, err);
  }
};

// POST /api/qr/validate
// Validation de récupération par le commerçant
exports.validateQr = async (req, res, next) => {
  try {
    const decoded = qrTokenService.verifyToken(req.body.token);

    if (!decoded) {
      throw httpError(400, 'QR Code invalide');
    }

    const { orderId, orderType } = decoded;
    const collection = COLLECTIONS[orderType];

    if (!collection) {
      throw httpError(400, 'Type de commande invalide');
    }

    const orderRef = db.collection(collection).doc(orderId);

    // Transaction : récupération et points attribués une seule fois
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(orderRef);

      if (!snap.exists) {
        throw httpError(404, 'Commande introuvable');
      }

      const order = snap.data();

      if (order.merchantId !== req.user.uid) {
        throw httpError(
          403,
          'Cette commande appartient à un autre commerçant'
        );
      }

      if (order.paymentStatus !== 'paid') {
        throw httpError(402, 'Commande non payée');
      }

      if (order.status === 'completed') {
        throw httpError(409, 'Commande déjà récupérée');
      }

      if (order.status !== 'ready') {
        throw httpError(
          409,
          'La commande doit être prête avant sa récupération'
        );
      }

      const studentRef = db.collection('users').doc(order.studentId);
      const studentSnap = await tx.get(studentRef);

      const pointsEarned = Number(order.quantity) * 10;

      let student = null;

      if (studentSnap.exists) {
        student = studentSnap.data();

        const currentPoints = Number(student.ecoPoints || 0);

        tx.update(studentRef, {
          ecoPoints: currentPoints + pointsEarned,
        });
      }

      tx.update(orderRef, {
        status: 'completed',
        completedAt: new Date().toISOString(),
        ecoPointsEarned: pointsEarned,
        ecoPointsEmailStatus: 'pending',
        ecoPointsEmailSentAt: null,
        ecoPointsEmailError: null,
      });

      return {
        order,
        student,
        pointsEarned,
      };
    });

    // Notification push étudiant
    notificationService
      .sendToUser({
        uid: result.order.studentId,
        title: 'Commande récupérée',
        body: `Votre commande a été récupérée. Vous avez gagné ${result.pointsEarned} points écologiques.`,
        data: {
          orderId,
          orderType,
        },
      })
      .catch((error) => {
        console.error(
          '[CampusSave] Notification échouée:',
          error.message
        );
      });

    // Réservation atomique de l'envoi de l'email
    let shouldSendEmail = false;

    await db.runTransaction(async (tx) => {
      const freshSnap = await tx.get(orderRef);

      if (!freshSnap.exists) {
        return;
      }

      const freshOrder = freshSnap.data();

      if (freshOrder.ecoPointsEmailStatus !== 'pending') {
        return;
      }

      tx.update(orderRef, {
        ecoPointsEmailStatus: 'sending',
        ecoPointsEmailAttemptedAt: new Date().toISOString(),
      });

      shouldSendEmail = true;
    });

    // Envoi de l'email étudiant
    if (shouldSendEmail) {
      const studentEmail =
        result.student?.email ||
        result.order.studentEmail;

      const studentName =
        result.student?.displayName ||
        result.student?.name ||
        result.order.studentName ||
        '';

      const businessName =
        result.order.businessName ||
        result.order.merchantName ||
        '';

      try {
        if (!studentEmail) {
          throw new Error('Adresse email étudiant introuvable');
        }

        await emailService.sendEcoPointsEarnedEmail({
          to: studentEmail,
          studentName,
          pointsEarned: result.pointsEarned,
          businessName,
        });

        await orderRef.update({
          ecoPointsEmailStatus: 'sent',
          ecoPointsEmailSentAt: new Date().toISOString(),
          ecoPointsEmailError: null,
        });

        console.log(
          '[CampusSave] Email de points écologiques envoyé.'
        );
      } catch (error) {
        console.error(
          '[CampusSave] Échec email points écologiques:',
          error.message
        );

        await orderRef.update({
          ecoPointsEmailStatus: 'failed',
          ecoPointsEmailError: error.message,
          ecoPointsEmailFailedAt: new Date().toISOString(),
        }).catch((updateError) => {
          console.error(
            '[CampusSave] Erreur sauvegarde statut email:',
            updateError.message
          );
        });
      }
    }

    return res.json({
      message: 'Récupération validée avec succès',
      orderId,
      orderType,
      status: 'completed',
      ecoPointsEarned: result.pointsEarned,
    });
  } catch (err) {
    return handle(res, next, err);
  }
};
