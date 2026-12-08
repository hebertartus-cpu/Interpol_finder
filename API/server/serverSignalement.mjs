'use strict'
import dotenv from 'dotenv'
dotenv.config()
import mongoose from 'mongoose';
import { Signalement } from '../api/models/Signalements.mjs';
import { lireJSON } from '../persistance/persistance.mjs';

const serverPort = process.env.PORT_SIGNALEMENT || 8082
const mongoDBName = process.env.MONGO_DB_SIGNALEMENT || 'signalementsDB'

let mongoServer = null;

async function connectDatabase() {
  const { MongoMemoryServer } = await import('mongodb-memory-server');
  mongoServer = await MongoMemoryServer.create({
    registerInterrupts: false,
    instance: {
      dbPath: './data/db-signalement',
      storageEngine: 'wiredTiger',
    }
  });
  const uri = mongoServer.getUri();
  console.log("Mongo persistant @ " + uri);
  await mongoose.connect(uri, { dbName: mongoDBName });
  console.log(`Connecte a la base : ${mongoDBName}`);
}

const { default: app } = await import('../app/appSignalement.mjs')

connectDatabase().then(async () => {

  // Seed uniquement si la base est vide (= si on vient de clone le projet)
  const count = await Signalement.countDocuments();
  if (count === 0) {
    console.log('[signalement] Base vide, seed en cours...');
    const data = await lireJSON('signalements');
    if (data && data.length > 0) {
      await Signalement.insertMany(data);
      console.log(`[signalement] ${data.length} signalements inseres`);
    } else {
      console.log('[signalement] Aucun signalement dans le JSON');
    }
  } else {
    console.log(`[signalement] ${count} signalements en base`);
  }

  const server = app.listen(serverPort, '0.0.0.0', () =>
    console.log(`Service Signalement sur port ${serverPort}`)
  );

  for (let signal of ["SIGTERM", "SIGINT"]) {
    process.on(signal, async () => {
      console.info(`\n${signal} recu. Arret en cours...`);

      try {
        await mongoose.disconnect();
        console.log('[signalement] Mongoose deconnecte');
      } catch (err) {
        console.error('[signalement] Erreur deconnexion Mongoose :', err.message);
      }

      if (mongoServer) {
        try {
          await mongoServer.stop();
          console.log('[signalement] MongoMemoryServer arrete');
        } catch (err) {
          console.error('[signalement] Erreur arret MongoMemoryServer :', err.message);
        }
      }

      server.close(() => {
        console.log('[signalement] Serveur HTTP ferme');
        process.exit(0);
      });
    });
  }

}).catch(err => {
  console.error("Erreur de demarrage :", err);
});