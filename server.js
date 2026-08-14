import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import db from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Distribuer automatiquement tous les fichiers statiques (images, CSS, JS)
app.use(express.static(__dirname));

// Route principale : envoie directement votre index.html au navigateur
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Route POST pour enregistrer la réservation
// Route POST pour enregistrer la réservation
app.post('/reservation', async (req, res) => {
  const { nom, prenom, email, telephone, prestation, date, details } = req.body;

  // 1. Validation de présence des champs
  if (!nom || !prenom || !email || !telephone || !prestation || !date) {
    return res.status(400).send('Veuillez remplir tous les champs obligatoires.');
  }

  // 2. RESTRICTION : Empêcher de réserver une date déjà passée
  const dateRdv = new Date(date);
  const aujourdhui = new Date();
  aujourdhui.setHours(0, 0, 0, 0);

  if (dateRdv < aujourdhui) {
    return res.status(400).send('La date sélectionnée est déjà passée.');
  }

  try {
    // 3. RESTRICTION : Vérifier si la date est DÉJÀ PRISE pour cette prestation
    const [exist] = await db.execute(
      'SELECT id FROM `réservation` WHERE date = ? AND prestation = ?',
      [date, prestation]
    );

    // S'il y a déjà au moins 1 résultat, le créneau est occupé !
    if (exist.length > 0) {
      console.log(`⚠️ Date déjà prise : ${date} pour ${prestation}`);
      return res.status(400).send('Désolé, ce créneau est déjà réservé. Veuillez choisir une autre date.');
    }

    // 4. Si la date est LIBRE, on procède à l'insertion
    const sql = `
      INSERT INTO \`réservation\` (nom, prenom, email, telephone, prestation, date, details)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `;
    
    const [result] = await db.execute(sql, [
      nom,
      prenom,
      email,
      telephone,
      prestation,
      date,
      details || null
    ]);

    console.log(`✅ Réservation enregistrée avec succès ! (ID : ${result.insertId})`);
    res.status(200).send('Votre réservation a bien été enregistrée !');

  } catch (error) {
    console.error('❌ Erreur serveur :', error.message);
    res.status(500).send('Erreur lors de l\'enregistrement de votre réservation.');
  }
});

// 1. Route pour afficher la page HTML d'administration
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'admin.html'));
});

// 2. Route API pour récupérer toutes les réservations depuis MySQL
app.get('/api/reservations', async (req, res) => {
  try {
    // Récupère les réservations triées de la plus récente à la plus ancienne
    const [rows] = await db.execute('SELECT * FROM `réservation` ORDER BY id DESC');
    res.json(rows);
  } catch (error) {
    console.error('❌ Erreur récupération réservations :', error.message);
    res.status(500).json({ message: 'Erreur lors de la récupération des données.' });
  }
});

// Lancement du serveur
app.listen(PORT, () => {
  console.log(`🚀 Serveur NeoDrive démarré sur http://localhost:${PORT}`);
});