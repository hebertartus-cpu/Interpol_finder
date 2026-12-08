import { CleAPI } from '../models/CleAPI.mjs';
import crypto from 'crypto';
import si from 'systeminformation';

export const cleAPIDAO = {
  checkAuthAndAdmin: async (requesterKey) => {
    const requester = await CleAPI.findOne({ key: requesterKey });
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    // 401 : Inexistante ou expirée
    if (!requester || (requester.lastUse && requester.lastUse < sixMonthsAgo)) {
      const err = new Error("Unauthorized");
      err.statusCode = 401;
      throw err;
    }

    // Update last use systématique
    requester.lastUse = new Date();
    await requester.save();

    // 403 : Pas admin
    if (!requester.isAdmin) {
      const err = new Error("Forbidden");
      err.statusCode = 403;
      throw err;
    }
    return requester;
  },

  findAll: async (requesterKey) => {
    // Vérifie les droits de l'appelant (401/403)
    await cleAPIDAO.checkAuthAndAdmin(requesterKey);

    // On retourne l'_id (la clé), la date de création et la dernière utilisation
    return await CleAPI.find({}, 'key creationDate lastUse');

  },

  create: async (requesterKey) => {
    // Vérifie les droits de l'appelant (401/403)
    await cleAPIDAO.checkAuthAndAdmin(requesterKey);

    // température du CPU
    const cpuTemp = await si.cpuTemperature();
    const tempValue = cpuTemp.main; // en Celsius

    // millisecondes
    const timestamp = Date.now();

    // aléatoire crypto
    const randomBytes = crypto.randomBytes(16).toString('hex');

    // combinaison
    const entropySources = [
      tempValue.toString(),
      timestamp.toString(),
      randomBytes,
      process.hrtime.bigint().toString(), // Temps haute résolution
    ].join('|');

    // hachage pour 64 caractères
    const hash = crypto.createHash('sha256');
    hash.update(entropySources);
    const randomKey = hash.digest('hex').substring(0, 64);

    const newKey = new CleAPI({
      key: randomKey,
      isAdmin: false,
    });

    return await newKey.save();
  },

  delete: async (requesterKey, idToDelete) => {
    // Vérifie les droits de l'appelant (401/403)
    await cleAPIDAO.checkAuthAndAdmin(requesterKey);

    // essai de suppression
    const result = await CleAPI.findOneAndDelete({ _id: idToDelete });

    // erreur si pas de suppression
    if (!result) {
      const err = new Error("Not Found");
      err.statusCode = 404;
      throw err;
    }

    return result;
  },

  purge: async (requesterKey) => {
    // Vérifie les droits de l'appelant (401/403)
    await cleAPIDAO.checkAuthAndAdmin(requesterKey);

    // calcul de la date limite (il y a 6 mois)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    // suppression :
    // on cible les clés dont lastUse est plus vieux que 6 mois ou les clés jamais utilisées dont la création est plus vieille que 6 mois
    const query = {
      $or: [
        { lastUse: { $lt: sixMonthsAgo } },
        { lastUse: { $exists: false }, creationDate: { $lt: sixMonthsAgo } }
      ]
    };

    const result = await CleAPI.deleteMany(query);

    // retourne le nombre de clés supprimées
    return {
      message: "Purge effectuée avec succès",
      deletedCount: result.deletedCount
    };
  },

  validateByKey: async (keyString) => {
    // Cherche la clé par sa valeur (pas par ID)
    const key = await CleAPI.findOne({ key: keyString });
    
    if (!key) {
      const err = new Error("Unauthorized");
      err.statusCode = 401;
      throw err;
    }

    // Vérifier que la clé n'est pas expirée
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const referenceDate = key.lastUse || key.creationDate;
    if (referenceDate < sixMonthsAgo) {
      const err = new Error("Unauthorized");
      err.statusCode = 401;
      throw err;
    }

    // Mettre à jour lastUse
    key.lastUse = new Date();
    await key.save();

    return key;
  },
};