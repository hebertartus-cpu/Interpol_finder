'use strict'
import dotenv from 'dotenv'
dotenv.config()
import mongoose from 'mongoose';
import { CleAPI } from '../api/models/CleAPI.mjs';
import { lireJSON } from '../persistance/persistance.mjs';

const serverPort = process.env.PORT_CLEFS || 8083
const mongoDBName = process.env.MONGO_DB_CLEFS || 'authDB'

let mongoServer = null;

async function connectDatabase() {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  mongoServer = await MongoMemoryServer.create({
    registerInterrupts: false,
    instance: {
      dbPath: './data/db-clefs',
      storageEngine: 'wiredTiger',
    }
  });
  const uri = mongoServer.getUri();
  console.log("Mongo persistant @ " + uri);
  await mongoose.connect(uri, { dbName: mongoDBName });
  console.log(`Connecte a la base : ${mongoDBName}`);
}

const { default: app } = await import('../app/appClefs.mjs')

connectDatabase().then(async () => {

  // Seed uniquement si la base est vide
  const count = await CleAPI.countDocuments();
  if (count === 0) {
    console.log('[clefs] Base vide, seed en cours...');
    const clefs = await lireJSON('clefs');
    await CleAPI.insertMany(clefs);
  } else {
    console.log(`[clefs] ${count} clefs trouvees en base`);
  }

  const server = app.listen(serverPort, '0.0.0.0', () =>
    console.log(`Service Clefs sur port ${serverPort}`)
  );

  for (let signal of ["SIGTERM", "SIGINT"]) {
    process.on(signal, async () => {
      console.info(`\n${signal} recu. Arret en cours...`);

      try {
        await mongoose.disconnect();
        console.log('[clefs] Mongoose deconnecte');
      } catch (err) {
        console.error('[clefs] Erreur deconnexion Mongoose :', err.message);
      }

      if (mongoServer) {
        try {
          await mongoServer.stop();
          console.log('[clefs] MongoMemoryServer arrete');
        } catch (err) {
          console.error('[clefs] Erreur arret MongoMemoryServer :', err.message);
        }
      }

      server.close(() => {
        console.log('[clefs] Serveur HTTP ferme');
        process.exit(0);
      });
    });
  }

}).catch(err => {
  console.error("Erreur de demarrage :", err);
});