import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

// Charger les variables d'environnement depuis le fichier .env
dotenv.config();

// Transporter Nodemailer utilisant les variables d'environnement
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

/**
 * Template de base HTML pour assurer un design harmonieux
 */
function genererTemplateEmail({ titre, badge, message, detailsHTML }) {
  return `
  <!DOCTYPE html>
  <html lang="fr">
  <head>
    <meta charset="UTF-8">
    <style>
      body { font-family: 'Segoe UI', Arial, sans-serif; background-color: #f4f6f9; margin: 0; padding: 20px; color: #333; }
      .container { max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.08); }
      .header { background: #1a252f; color: #ffffff; text-align: center; padding: 30px 20px; }
      .header h1 { margin: 0; font-size: 24px; letter-spacing: 1px; }
      .content { padding: 30px 25px; line-height: 1.6; }
      .badge { display: inline-block; padding: 6px 14px; background-color: #e8f4fd; color: #1e88e5; font-weight: bold; border-radius: 20px; font-size: 13px; margin-bottom: 15px; }
      .details-box { background-color: #f8f9fa; border-left: 4px solid #1a252f; padding: 15px 20px; margin: 20px 0; border-radius: 4px; }
      .details-box p { margin: 6px 0; }
      .footer { background: #f8f9fa; text-align: center; padding: 15px; font-size: 12px; color: #7f8c8d; border-top: 1px solid #eeeeee; }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="header">
        <h1>NeoDrive</h1>
      </div>
      <div class="content">
        <span class="badge">${badge}</span>
        <h2>${titre}</h2>
        <p>${message}</p>
        <div class="details-box">
          ${detailsHTML}
        </div>
        <p>Si vous avez la moindre question ou souhaitez modifier des informations, n'hésitez pas à répondre directement à cet e-mail.</p>
        <p>À très bientôt,<br><strong>L'équipe NeoDrive</strong></p>
      </div>
      <div class="footer">
        © ${new Date().getFullYear()} NeoDrive — Tous droits réservés.<br>
        Ceci est un message automatique, merci de ne pas y répondre si aucune modification n'est requise.
      </div>
    </div>
  </body>
  </html>
  `;
}

// 1. Mail de Confirmation
export async function envoyerMailConfirmation(emailClient, nomClient, date, prestation) {
  const dateFormatee = new Date(date).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  
  const html = genererTemplateEmail({
    badge: '✓ Confirmation de réservation',
    titre: `Bonjour ${nomClient},`,
    message: `Nous avons le plaisir de vous confirmer la prise en compte de votre rendez-vous chez <strong>NeoDrive</strong>.`,
    detailsHTML: `
      <p><strong>Prestation réservée :</strong> ${prestation}</p>
      <p><strong>Date du rendez-vous :</strong> ${dateFormatee}</p>
      <p><strong>Statut :</strong> Confirmé</p>
    `
  });

  try {
    await transporter.sendMail({
      from: `"NeoDrive" <${process.env.SMTP_USER}>`,
      to: emailClient,
      subject: `🚘 Confirmation de votre rendez-vous - NeoDrive`,
      html: html
    });
    console.log(`📧 Mail de confirmation envoyé à ${emailClient}`);
  } catch (err) {
    console.error(`❌ Erreur envoi mail confirmation :`, err.message);
  }
}

// 2. Mail de Modification
export async function envoyerMailModification(emailClient, nomClient, nouvelleDate, prestation) {
  const dateFormatee = new Date(nouvelleDate).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const html = genererTemplateEmail({
    badge: '✏️ Mise à jour du rendez-vous',
    titre: `Bonjour ${nomClient},`,
    message: `Votre rendez-vous pour la prestation <strong>${prestation}</strong> chez <strong>NeoDrive</strong> a été mis à jour.`,
    detailsHTML: `
      <p><strong>Prestation :</strong> ${prestation}</p>
      <p><strong>Nouvelle date :</strong> ${dateFormatee}</p>
    `
  });

  try {
    await transporter.sendMail({
      from: `"NeoDrive" <${process.env.SMTP_USER}>`,
      to: emailClient,
      subject: `📅 Modification de votre rendez-vous - NeoDrive`,
      html: html
    });
    console.log(`📧 Mail de modification envoyé à ${emailClient}`);
  } catch (err) {
    console.error(`❌ Erreur envoi mail modification :`, err.message);
  }
}

// 3. Mail d'Annulation / Suppression
export async function envoyerMailSuppression(emailClient, nomClient, prestation, date) {
  const dateFormatee = new Date(date).toLocaleDateString('fr-FR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const html = genererTemplateEmail({
    badge: '🚫 Annulation de rendez-vous',
    titre: `Bonjour ${nomClient},`,
    message: `Nous vous informons que votre rendez-vous prévu initialement le <strong>${dateFormatee}</strong> chez <strong>NeoDrive</strong> a été annulé.`,
    detailsHTML: `
      <p><strong>Prestation concernée :</strong> ${prestation}</p>
      <p><strong>Date annulée :</strong> ${dateFormatee}</p>
    `
  });

  try {
    await transporter.sendMail({
      from: `"NeoDrive" <${process.env.SMTP_USER}>`,
      to: emailClient,
      subject: `❌ Annulation de votre rendez-vous - NeoDrive`,
      html: html
    });
    console.log(`📧 Mail d'annulation envoyé à ${emailClient}`);
  } catch (err) {
    console.error(`❌ Erreur envoi mail suppression :`, err.message);
  }
}