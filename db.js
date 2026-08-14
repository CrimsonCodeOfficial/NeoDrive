import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

const db = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'neodrivedb',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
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