const nodemailer = require('nodemailer');

const getTransporter = () => {
  const user = process.env.EMAIL_USER;
  const password = process.env.EMAIL_APP_PASSWORD;

  if (!user || !password) {
    throw new Error('Configuration Gmail manquante dans .env');
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user,
      pass: password,
    },
  });
};

const sendEmail = async ({ to, subject, text, html, attachments }) => {
  if (!to) {
    throw new Error('Adresse e-mail du destinataire manquante');
  }

  const transporter = getTransporter();

  return transporter.sendMail({
    from: `"CampusSave" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
    html,
    attachments,
  });
};

const sendOrderDecisionEmail = async ({
  to,
  studentName,
  businessName,
  orderTitle,
  accepted,
}) => {
  const subject = accepted
    ? 'Votre réservation a été acceptée - CampusSave'
    : 'Votre réservation a été refusée - CampusSave';

  const decision = accepted ? 'acceptée' : 'refusée';

  const text = `Bonjour ${studentName || ''},

Votre réservation auprès de ${businessName || 'notre commerçant'} pour "${orderTitle}" a été ${decision}.

${
  accepted
    ? 'Vous pouvez maintenant procéder au paiement depuis votre espace CampusSave.'
    : 'Vous pouvez consulter les autres offres disponibles sur CampusSave.'
}

Merci d'utiliser CampusSave !`;

  return sendEmail({
    to,
    subject,
    text,
  });
};

const sendPaymentConfirmationEmail = async ({
  to,
  studentName,
  businessName,
  orderTitle,
  amount,
  qrImage, // image du QR Code (renvoyée par generateOrderQr) : facultatif
}) => {
  const hasQr = typeof qrImage === 'string' && qrImage.startsWith('data:image/');

  const text = `Bonjour ${studentName || ''},

Votre paiement a été confirmé !

Commande : ${orderTitle}
Commerçant : ${businessName || 'CampusSave'}
Montant : ${Number(amount || 0).toFixed(2)} DT

${
  hasQr
    ? 'Votre QR Code est joint à ce message (qrcode-commande.png). Présentez-le au commerçant lors de la récupération.'
    : 'Votre QR Code est disponible dans votre espace CampusSave. Présentez-le au commerçant lors de la récupération.'
}

Merci d'utiliser CampusSave !`;

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; color: #263238; max-width: 520px; margin: auto; line-height: 1.6;">
      <div style="background: #15803d; color: white; padding: 20px; text-align: center;">
        <h1 style="margin: 0; font-size: 22px;">CampusSave</h1>
      </div>

      <div style="padding: 24px; background: #ffffff;">
        <p>Bonjour ${escapeHtml(studentName || '')},</p>

        <h2 style="color: #15803d; margin: 8px 0;">Paiement confirmé</h2>

        <p>
          <strong>Commande :</strong> ${escapeHtml(orderTitle)}<br />
          <strong>Commerçant :</strong> ${escapeHtml(businessName || 'CampusSave')}<br />
          <strong>Montant :</strong> ${Number(amount || 0).toFixed(2)} DT
        </p>

        ${
          hasQr
            ? `<p>Présentez ce QR Code au commerçant lors de la récupération :</p>
        <div style="text-align: center; margin: 20px 0;">
          <img src="cid:qrcode-commande" alt="QR Code de retrait" width="260" height="260"
               style="border: 1px solid #e1e6e2; border-radius: 12px; padding: 8px;" />
        </div>
        <p style="font-size: 12px; color: #64748b;">
          Ce QR Code est personnel et ne peut être utilisé qu'une seule fois.
        </p>`
            : '<p>Votre QR Code est disponible dans votre espace CampusSave.</p>'
        }

        <p style="margin-top: 24px;">Merci d'utiliser CampusSave !</p>
      </div>
    </div>
  `;

  const attachments = hasQr
    ? [
        {
          filename: 'qrcode-commande.png',
          content: Buffer.from(qrImage.split(',')[1], 'base64'),
          contentType: 'image/png',
          cid: 'qrcode-commande', // l'image s'affiche dans le corps du mail
        },
      ]
    : undefined;

  return sendEmail({
    to,
    subject: 'Paiement confirmé - CampusSave',
    text,
    html,
    attachments,
  });
};

const sendEcoPointsEarnedEmail = async ({
  to,
  studentName,
  pointsEarned,
  businessName,
}) => {
  const points = Number(pointsEarned || 0);

  const subject = 'Félicitations ! Vous avez gagné des points écologiques - CampusSave';

  const text = `Bonjour ${studentName || 'cher étudiant'},

Votre commande CampusSave a été récupérée avec succès.

Félicitations ! Vous venez de gagner ${points} points écologiques grâce à votre participation à notre initiative de lutte contre le gaspillage alimentaire.

Chaque commande récupérée contribue à réduire le gaspillage alimentaire, à encourager une consommation responsable et à construire un campus plus durable.

Votre récompense :
${points} points écologiques gagnés.

${businessName ? `Commerçant : ${businessName}\n` : ''}
Ces points ont été ajoutés à votre compte CampusSave.

Merci de faire partie de notre communauté engagée.

Ensemble, donnons une seconde chance aux aliments et construisons un avenir plus durable.

L'équipe CampusSave`;

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; color: #263238; max-width: 600px; margin: auto; line-height: 1.7;">
      <div style="background: #15803d; color: white; padding: 24px; text-align: center;">
        <h1 style="margin: 0;">CampusSave</h1>
        <p style="margin: 8px 0 0;">Agir ensemble contre le gaspillage alimentaire</p>
      </div>

      <div style="padding: 28px; background: #ffffff;">
        <p>Bonjour ${escapeHtml(studentName || 'cher étudiant')},</p>

        <h2 style="color: #15803d;">Félicitations !</h2>

        <p>
          Votre commande CampusSave a été récupérée avec succès.
        </p>

        <p>
          Vous venez de gagner des points écologiques grâce à votre
          participation à notre initiative de lutte contre le gaspillage alimentaire.
        </p>

        <div style="background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0;">
          <p style="margin: 0; color: #166534;">Votre récompense</p>
          <h1 style="font-size: 36px; color: #15803d; margin: 8px 0;">
            +${points}
          </h1>
          <p style="margin: 0; font-weight: bold;">Points écologiques</p>
        </div>

        ${
          businessName
            ? `<p><strong>Commerçant :</strong> ${escapeHtml(businessName)}</p>`
            : ''
        }

        <p>
          Chaque commande récupérée contribue à réduire le gaspillage
          alimentaire et à encourager une consommation responsable.
        </p>

        <p>
          Ces points ont été ajoutés à votre compte CampusSave.
        </p>

        <p>
          Merci de faire partie de notre communauté engagée.
          Ensemble, donnons une seconde chance aux aliments et construisons
          un avenir plus durable.
        </p>

        <p style="margin-top: 28px;">
          L'équipe CampusSave
        </p>
      </div>

      <div style="background: #f1f5f9; padding: 16px; text-align: center; font-size: 12px; color: #64748b;">
        CampusSave - Une initiative pour un campus plus durable
      </div>
    </div>
  `;

  return sendEmail({
    to,
    subject,
    text,
    html,
  });
};

// Protection contre l'injection HTML dans les champs utilisateur.
function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

module.exports = {
  sendEmail,
  sendOrderDecisionEmail,
  sendPaymentConfirmationEmail,
  sendEcoPointsEarnedEmail,
};