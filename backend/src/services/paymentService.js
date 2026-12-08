
const { getDhmadConfig } = require('../config/dhmad');

async function request(path, options = {}) {
  const { apiKey, baseUrl } = getDhmadConfig();

  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      ...options.headers,
    },
  });

  const text = await res.text();
  let data = {};

  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }

  if (!res.ok) {
    console.error('Erreur API DHMAD :', res.status, data);

    throw Object.assign(
      new Error(`DHMAD a refusé la requête (HTTP ${res.status})`),
      { status: 502, details: data }
    );
  }

  return data;
}

async function initPayment({
  amountMillimes,
  orderId,
  description,
  successUrl,
  email,
}) {
  // Le contrôleur transmet le montant en millimes.
  // DHMAD attend un montant en TND.
  const amountTnd = Number((amountMillimes / 1000).toFixed(3));

  if (!Number.isFinite(amountTnd) || amountTnd <= 0) {
    throw Object.assign(new Error('Montant de paiement invalide'), {
      status: 400,
    });
  }

  const merchantReference = `campussave_${orderId}`;

  const data = await request('/charges', {
    method: 'POST',
    body: JSON.stringify({
      title: description || `Commande CampusSave ${orderId}`,
      amount: amountTnd,
      currency: 'TND',
      merchantReference,
      redirectUrl: successUrl,
      receiptEmail: email,
      metadata: {
        orderId,
        application: 'CampusSave',
      },
      enabledPaymentMethods: [
        'paypal_card',
        'd17',
        'virement_bancaire',
      ],
    }),
  });

  const charge = data.charge;

  if (
    !charge?.url ||
    charge.merchantReference !== merchantReference ||
    charge.currency !== 'TND' ||
    Math.abs(Number(charge.amount) - amountTnd) >= 0.001
  ) {
    console.error('Réponse DHMAD inattendue :', data);

    throw Object.assign(
      new Error('Les informations retournées par DHMAD sont invalides.'),
      { status: 502 }
    );
  }

  return {
    payUrl: charge.url,
    paymentRef: charge.merchantReference,
    chargeId: charge.id,
  };
}

async function getPaymentDetails(paymentRef) {
  const data = await request(
    `/charges/${encodeURIComponent(paymentRef)}`,
    { method: 'GET' }
  );

  return data.charge || data;
}

const isCompleted = details =>
  details?.status === 'completed';

module.exports = {
  initPayment,
  getPaymentDetails,
  isCompleted,
};
