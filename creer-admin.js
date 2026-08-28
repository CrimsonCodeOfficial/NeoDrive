import bcrypt from 'bcrypt';
import db from './db.js';

async function creerCompteAdmin() {
  const email = "admin@neodrive.fr";      // Votre email de connexion
  const motDePasseClair = "admin123";      // Votre mot de passe de connexion

  try {
    const hash = await bcrypt.hash(motDePasseClair, 10);
    
    await db.execute(
      'INSERT INTO administrateur (nom, email, mot_de_passe) VALUES (?, ?, ?)',
      ['Administrateur', email, hash]
    );

    console.log('\n✅ COMPTE ADMIN CRÉÉ AVEC SUCCÈS !');
    console.log(`Email        : ${email}`);
    console.log(`Mot de passe : ${motDePasseClair}\n`);
  } catch (error) {
    console.error('❌ Erreur :', error.message);
  } finally {
    process.exit();
  }
}

creerCompteAdmin();