
const DEFAULT_BASE_URL = 'https://sandbox.dhmad.tn/api/v1';

function getDhmadConfig() {
  const apiKey = process.env.DHMAD_API_KEY;
  const baseUrl = (
    process.env.DHMAD_BASE_URL || DEFAULT_BASE_URL
  ).replace(/\/+$/, '');

  console.log('[DHMAD CONFIG] Base URL:', baseUrl);
  console.log('[DHMAD CONFIG] API key loaded:', Boolean(apiKey));
  console.log('[DHMAD CONFIG] API key prefix:', apiKey?.slice(0, 11));

  if (!apiKey) {
    throw Object.assign(
      new Error('DHMAD non configuré (DHMAD_API_KEY manquante)'),
      { status: 500 }
    );
  }

  return { apiKey, baseUrl };
}

module.exports = { getDhmadConfig, DEFAULT_BASE_URL };
