import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const db = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1', // 👈 Remplacement de localhost par 127.0.0.1
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'neodrivedb',
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 10000 // Force un retour d'erreur rapide (10s) si MySQL est éteint
});

// Test de connexion initial
db.getConnection()
  .then(connection => {
    console.log('✅ Connexion à la base de données MySQL "neodrivedb" réussie !');
    connection.release();
  })
  .catch(err => {
    console.error('❌ Erreur de connexion à la base de données :', err.message);
  });

export default db;