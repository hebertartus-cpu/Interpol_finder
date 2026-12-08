'use strict'
import dotenv from 'dotenv'
dotenv.config()
import mongoose from 'mongoose';
import { Interpol } from '../api/models/Interpol.mjs';
import { updateIfNeeded } from '../api/seed/updateInterpol.mjs';
import { seed } from '../api/seed/seedInterpol.mjs';

const serverPort  = process.env.PORT_RECHERCHE || 8081
const mongoDBName = process.env.MONGO_DB_RECHERCHE || 'rechercheDB'

let mongoServer = null;

async function connectDatabase() {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  mongoServer = await MongoMemoryServer.create({
    registerInterrupts: false,
    instance: {
      dbPath: './data/db-recherche',
      storageEngine: 'wiredTiger',
    }
  });
  const uri = mongoServer.getUri();
  console.log("Mongo persistant @ " + uri);
  await mongoose.connect(uri, { dbName: mongoDBName });
  console.log(`Connecte a la base : ${mongoDBName}`);
}

const { default: app } = await import('../app/appRecherche.mjs')

connectDatabase().then(async () => {

  // Seed uniquement si la base est vide
  const count = await Interpol.countDocuments();
  if (count === 0) {
    console.log('[recherche] Base vide, seed en cours...');
    await seed();
  } else {
    console.log('[recherche] Donnees trouvees en base, mise a jour si necessaire...');
    await updateIfNeeded();
  }

  const server = app.listen(serverPort, '0.0.0.0', () =>
    console.log(`Service Recherche sur port ${serverPort}`)
  );

  for (let signal of ["SIGTERM", "SIGINT"]) {
    process.on(signal, async () => {
      console.info(`\n${signal} recu. Arret en cours...`);

      try {
        await mongoose.disconnect();
        console.log('[recherche] Mongoose deconnecte');
      } catch (err) {
        console.error('[recherche] Erreur deconnexion Mongoose :', err.message);
      }

      if (mongoServer) {
        try {
          await mongoServer.stop();
          console.log('[recherche] MongoMemoryServer arrete');
        } catch (err) {
          console.error('[recherche] Erreur arret MongoMemoryServer :', err.message);
        }
      }

      server.close(() => {
        console.log('[recherche] Serveur HTTP ferme');
        process.exit(0);
      });
    });
  }

}).catch(err => {
  console.error("Erreur de demarrage :", err);
});