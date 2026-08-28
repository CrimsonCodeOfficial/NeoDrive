import { google } from 'googleapis';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Chargement des identifiants Google Cloud
const KEYPATH = path.join(__dirname, 'credentials.json');
const SCOPES = ['https://www.googleapis.com/auth/calendar'];
const CALENDAR_ID = 'c66b2e7dcaad1ed8410ec8bc1d286b63c450bff35df81ba051038d5a4ed01f6e@group.calendar.google.com';

const auth = new google.auth.GoogleAuth({
  keyFile: KEYPATH,
  scopes: SCOPES,
});

const calendar = google.calendar({ version: 'v3', auth });

/**
 * Créer un événement dans Google Agenda avec horaires explicites (début & fin)
 */
export async function ajouterEvenementCalendar({ rdvId, clientNom, prestation, date, heure_debut, heure_fin }) {
  try {
    // Nettoyage au cas où la date arrive au format ISO complet
    const dateSeule = String(date).split('T')[0];

    // Sécurisation des valeurs par défaut si non renseignées
    const hDebut = heure_debut || '09:00';
    const hFin = heure_fin || '10:00';

    // Format ISO local (ex: "2026-08-28T09:00:00")
    const startIsoString = `${dateSeule}T${hDebut}:00`;
    const endIsoString = `${dateSeule}T${hFin}:00`;

    const event = {
      summary: `RDV #${rdvId} - ${prestation} (${clientNom})`,
      description: `Rendez-vous NeoDrive pour ${clientNom}.\nPrestation : ${prestation}`,
      start: {
        dateTime: startIsoString,
        timeZone: 'Europe/Paris',
      },
      end: {
        dateTime: endIsoString,
        timeZone: 'Europe/Paris',
      },
    };

    const res = await calendar.events.insert({
      calendarId: CALENDAR_ID,
      requestBody: event,
    });

    console.log(`📅 Événement Google Calendar créé : ${res.data.id}`);
    return res.data.id;
  } catch (error) {
    console.error('❌ Erreur Google Calendar :', error.message);
    return null;
  }
}

/**
 * Supprimer un événement Google Agenda
 */
export async function supprimerEvenementCalendar(googleEventId) {
  if (!googleEventId) return;
  try {
    await calendar.events.delete({
      calendarId: CALENDAR_ID,
      eventId: googleEventId,
    });
    console.log(`🗑️ Événement Google Calendar #${googleEventId} supprimé.`);
  } catch (error) {
    console.error('❌ Erreur suppression Google Calendar :', error.message);
  }
}