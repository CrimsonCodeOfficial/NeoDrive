import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import db from './db.js';
import session from 'express-session';
import bcrypt from 'bcrypt';

import { envoyerMailConfirmation, envoyerMailModification, envoyerMailSuppression } from './emailService.js';
// 🔹 Import des fonctions Google Calendar
import { ajouterEvenementCalendar, supprimerEvenementCalendar } from './calendarService.js';
import dotenv from 'dotenv';
dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Configuration des sessions pour garder l'admin connecté
app.use(session({
  secret: process.env.SESSION_SECRET || 'votre_secret_de_session',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 3600000 * 2 } // Session valide 2 heures
}));

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Distribuer automatiquement tous les fichiers statiques (images, CSS, JS)
app.use(express.static(__dirname));

// 🔹 Middleware Anti-Cache pour interdire le retour arrière après déconnexion
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

// Middleware qui bloque l'accès si on n'est pas connecté
function verifierAdmin(req, res, next) {
  if (req.session && req.session.admin) {
    return next();
  }
  return res.redirect('/login');
}

// --- ROUTES PAGES HTML ---

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'login.html'));
});

app.get('/admin', verifierAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});


// --- ROUTES AUTHENTIFICATION ---

app.post('/api/auth/login', async (req, res) => {
  const { email, mot_de_passe } = req.body;

  try {
    const [rows] = await db.execute('SELECT * FROM administrateur WHERE email = ?', [email]);
    if (rows.length === 0) {
      return res.status(401).send('Email ou mot de passe incorrect.');
    }

    const admin = rows[0];
    const valide = await bcrypt.compare(mot_de_passe, admin.mot_de_passe);

    if (!valide) {
      return res.status(401).send('Email ou mot de passe incorrect.');
    }

    req.session.admin = { id: admin.id, nom: admin.nom, email: admin.email };
    return res.status(200).send('OK');
  } catch (error) {
    console.error('Erreur login :', error);
    return res.status(500).send('Erreur serveur lors de la connexion.');
  }
});

app.get('/api/auth/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/login');
});
// 🔹 Vérification du statut de la session admin (pour le frontend)
app.get('/api/auth/check', (req, res) => {
  if (req.session && req.session.admin) {
    return res.status(200).json({ loggedIn: true, admin: req.session.admin });
  }
  return res.status(401).json({ loggedIn: false });
});

// Route pour récupérer TOUS les membres (Salariés et Admins) pour les listes déroulantes
app.get('/api/salaries', verifierAdmin, async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT id, nom, email, role FROM administrateur ORDER BY nom ASC');
    res.json(rows);
  } catch (err) {
    console.error('❌ Erreur récupération salariés :', err.message);
    res.status(500).send('Erreur récupération salariés.');
  }
});

// Route pour créer un utilisateur (Admin ou Salarié)
app.post('/api/admin/creer-utilisateur', verifierAdmin, async (req, res) => {
  const { nom, email, mot_de_passe, role } = req.body;

  if (!nom || !email || !mot_de_passe) {
    return res.status(400).send('Tous les champs sont obligatoires.');
  }

  try {
    const hash = await bcrypt.hash(mot_de_passe, 10);
    
    await db.execute(
      'INSERT INTO administrateur (nom, email, mot_de_passe, role) VALUES (?, ?, ?, ?)',
      [nom, email, hash, role || 'salarie']
    );

    console.log(`👤 Nouvel utilisateur créé : ${nom} (${role})`);
    res.status(201).send('Utilisateur créé avec succès !');
  } catch (err) {
    console.error('❌ Erreur création utilisateur :', err.message);
    res.status(500).send('Erreur lors de la création en base de données.');
  }
});

// --- ROUTES RÉSERVATIONS ---

// 1. Prise de rendez-vous depuis le site public (Formulaire Client)
app.post('/reservation', async (req, res) => {
  const { nom, prenom, email, telephone, prestation, date, details } = req.body;

  if (!nom || !prenom || !email || !telephone || !prestation || !date) {
    return res.status(400).send('Veuillez remplir tous les champs obligatoires.');
  }

  const dateRdv = new Date(date);
  const aujourdhui = new Date();
  aujourdhui.setHours(0, 0, 0, 0);

  if (dateRdv < aujourdhui) {
    return res.status(400).send('La date sélectionnée est déjà passée.');
  }

  try {
    const [exist] = await db.execute(
      'SELECT id FROM `réservation` WHERE date = ? AND prestation = ?',
      [date, prestation]
    );

    if (exist.length > 0) {
      return res.status(400).send('Désolé, ce créneau est déjà réservé.');
    }

    const sql = `
      INSERT INTO \`réservation\` (nom, prenom, email, telephone, prestation, date, details)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    
    const [result] = await db.execute(sql, [
      nom, prenom, email, telephone, prestation, date, details || null
    ]);

    const rdvId = result.insertId;

    // 📅 Synchronisation Google Calendar
    const googleEventId = await ajouterEvenementCalendar({
      rdvId,
      clientNom: `${prenom} ${nom}`,
      prestation,
      date
    });

    if (googleEventId) {
      await db.execute('UPDATE `réservation` SET google_event_id = ? WHERE id = ?', [googleEventId, rdvId]);
    }

    // Envoi du mail de confirmation au client
    await envoyerMailConfirmation(email, `${prenom} ${nom}`, date, prestation);

    console.log(`✅ Réservation enregistrée avec succès ! (ID : ${rdvId})`);
    res.status(200).send('Votre réservation a bien été enregistrée !');

  } catch (error) {
    console.error('❌ Erreur serveur :', error.message);
    res.status(500).send('Erreur lors de l\'enregistrement de votre réservation.');
  }
});

// 2. Création manuelle d'un RDV par l'Admin avec attribution salarié
app.post('/api/reservations/admin', verifierAdmin, async (req, res) => {
  const { nom, prenom, email, telephone, prestation, date, heure_debut, heure_fin, details, salarie_id } = req.body;

  try {
    const sql = `
      INSERT INTO \`réservation\` (nom, prenom, email, telephone, prestation, date, heure_debut, heure_fin, details, salarie_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await db.execute(sql, [
      nom, prenom, email, telephone, prestation, date, heure_debut || null, heure_fin || null, details || null, salarie_id || null
    ]);
    const rdvId = result.insertId;

    // 📅 Synchronisation Google Calendar avec horaires précis
    const googleEventId = await ajouterEvenementCalendar({
      rdvId,
      clientNom: `${prenom} ${nom}`,
      prestation,
      date,
      heure_debut,
      heure_fin
    });

    if (googleEventId) {
      await db.execute('UPDATE `réservation` SET google_event_id = ? WHERE id = ?', [googleEventId, rdvId]);
    }
    
    await envoyerMailConfirmation(email, `${prenom} ${nom}`, date, prestation);
    res.status(201).send('Rendez-vous créé !');
  } catch (err) {
    console.error('❌ Erreur création RDV admin :', err.message);
    res.status(500).send('Erreur création RDV.');
  }
});

// 3. Obtenir toutes les réservations avec les noms des salariés
app.get('/api/reservations', verifierAdmin, async (req, res) => {
  try {
    const sql = `
      SELECT r.*, a.nom AS salarie_nom 
      FROM \`réservation\` r
      LEFT JOIN administrateur a ON r.salarie_id = a.id
      ORDER BY r.id DESC
    `;
    const [rows] = await db.execute(sql);
    res.json(rows);
  } catch (error) {
    console.error('❌ Erreur récupération RDV :', error.message);
    res.status(500).json({ message: 'Erreur lecture BDD.' });
  }
});

// 4. Route pour modifier la date ET/OU le salarié d'un RDV
app.put('/api/reservations/:id', verifierAdmin, async (req, res) => {
  const { id } = req.params;
  const { nouvelleDate, heure_debut, heure_fin, salarie_id } = req.body;

  try {
    const [rows] = await db.execute('SELECT * FROM `réservation` WHERE id = ?', [id]);
    
    if (rows.length === 0) {
      return res.status(404).send('Réservation introuvable.');
    }

    const rdv = rows[0];
    const dateFinale = nouvelleDate || rdv.date;
    const hDebutFinale = heure_debut || rdv.heure_debut;
    const hFinFinale = heure_fin || rdv.heure_fin;

    // Mettre à jour la date, les heures et l'attribution du salarié
    await db.execute(
      'UPDATE `réservation` SET date = ?, heure_debut = ?, heure_fin = ?, salarie_id = ? WHERE id = ?', 
      [dateFinale, hDebutFinale, hFinFinale, salarie_id || null, id]
    );

    // 📅 Synchronisation Google Calendar (Maj)
    if (rdv.google_event_id) {
      await supprimerEvenementCalendar(rdv.google_event_id);
    }
    
    const nouveauGoogleEventId = await ajouterEvenementCalendar({
      rdvId: id,
      clientNom: `${rdv.prenom} ${rdv.nom}`,
      prestation: rdv.prestation,
      date: dateFinale,
      heure_debut: hDebutFinale,
      heure_fin: hFinFinale
    });

    if (nouveauGoogleEventId) {
      await db.execute('UPDATE `réservation` SET google_event_id = ? WHERE id = ?', [nouveauGoogleEventId, id]);
    }

    await envoyerMailModification(rdv.email, `${rdv.prenom} ${rdv.nom}`, dateFinale, rdv.prestation);

    console.log(`✏️ RDV #${id} mis à jour avec horaires.`);
    res.status(200).send('Rendez-vous mis à jour.');

  } catch (error) {
    console.error('❌ Erreur modification :', error.message);
    res.status(500).send('Erreur lors de la modification.');
  }
});

// 5. Supprimer un rendez-vous
app.delete('/api/reservations/:id', verifierAdmin, async (req, res) => {
  const { id } = req.params;

  try {
    const [rows] = await db.execute('SELECT * FROM `réservation` WHERE id = ?', [id]);

    if (rows.length === 0) {
      return res.status(404).send('Réservation introuvable.');
    }

    const rdv = rows[0];

    // 📅 Suppression de l'événement dans Google Calendar
    if (rdv.google_event_id) {
      await supprimerEvenementCalendar(rdv.google_event_id);
    }

    await db.execute('DELETE FROM `réservation` WHERE id = ?', [id]);

    // Envoi du mail de suppression au client
    await envoyerMailSuppression(rdv.email, `${rdv.prenom} ${rdv.nom}`, rdv.prestation, rdv.date);

    console.log(`🗑️ Réservation #${id} supprimée et email envoyé à ${rdv.email}`);
    res.status(200).send('Réservation supprimée et email envoyé.');

  } catch (error) {
    console.error('❌ Erreur suppression :', error.message);
    res.status(500).send('Erreur lors de la suppression.');
  }
});


// --- LANCEMENT DU SERVEUR ---

app.listen(PORT, () => {
  console.log(`🚀 Serveur NeoDrive démarré sur http://localhost:${PORT}`);
});