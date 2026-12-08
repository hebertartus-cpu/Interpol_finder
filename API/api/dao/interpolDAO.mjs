import { Interpol } from '../models/Interpol.mjs'
import fetch from 'node-fetch'
import { fetchAvecProxy } from '../seed/seedInterpol.mjs'
import { updateIfNeeded } from '../seed/updateInterpol.mjs'
import { HttpsProxyAgent } from 'https-proxy-agent'

function resolveProxyUrl(env) {
  return env.https_proxy || env.HTTPS_PROXY || env.http_proxy || env.HTTP_PROXY || null
}

// pour fetch
const proxyUrl = resolveProxyUrl(process.env)
const agent = proxyUrl ? new HttpsProxyAgent(proxyUrl) : null
let fetchFn = fetch

// Fonction utilitaire pour calculer la distance (en km) entre deux points GPS (qu'on utilisera plus bas)
function calculerDistance(lat1, lon1, lat2, lon2) {
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLon = (lon2 - lon1) * Math.PI / 180
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

// Fonction utilitaire pour recuperer les coordonnées d'une ville (qu'on utilisera plus bas)
async function getCoords(ville, fetchImpl = fetchFn, agentImpl = agent) {
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(ville)}&limit=1&lang=fr`;
    const options = {
      timeout: 10000,
      headers: { 'User-Agent': 'SAE4-IUT-Nantes/1.0' }
    };
    if (agentImpl) options.agent = agentImpl;

    const response = await fetchImpl(url, options);
    if (!response.ok) {
      console.error(`[Géo] Erreur HTTP ${response.status} pour ${ville}`);
      return null;
    }

    const data = await response.json();
    const feature = data?.features?.[0];
    if (feature) {
      return {
        lat: feature.geometry.coordinates[1],
        lon: feature.geometry.coordinates[0],
      };
    }
    return null;
  } catch (error) {
    console.error(`[Géo] Erreur pour ${ville}:`, error.message);
    return null;
  }
}

// pour pas rechercher 40 fois les memes coordonnées
const geoCache = new Map()

// pour temporiser les requetes
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms))

// références aux fonctions pour pouvoir les mocker dans les tests
let getCoordsFn = getCoords
let sleepFn = sleep
let geoCacheRef = geoCache
let fetchAvecProxyFn = fetchAvecProxy

export const interpolDAO = {
  // fonctions de test pour mocker les dépendances externes
  __setGeoTestHooks: ({ getCoordsHook, sleepHook, cacheHook } = {}) => {
    if (typeof getCoordsHook === 'function') getCoordsFn = getCoordsHook
    if (typeof sleepHook === 'function') sleepFn = sleepHook
    if (cacheHook instanceof Map) geoCacheRef = cacheHook
  },

  __setHttpTestHooks: ({ fetchHook } = {}) => {
    if (typeof fetchHook === 'function') fetchFn = fetchHook
  },

  __setFetchTestHook: ({ fetchAvecProxyHook } = {}) => {
    if (typeof fetchAvecProxyHook === 'function') fetchAvecProxyFn = fetchAvecProxyHook
  },

  __resetGeoTestHooks: () => {
    fetchFn = fetch
    getCoordsFn = getCoords
    sleepFn = sleep
    geoCacheRef = geoCache
    fetchAvecProxyFn = fetchAvecProxy
    geoCache.clear()
  },

  __testInternals: {
    resolveProxyUrl,
    calculerDistance,
    getCoords,
    sleep,
    proxyUrl,
    hasAgent: !!agent,
  },

  findAll: () => Interpol.find().lean(),

  findPersonneById: async (interpolId) => {
    const id = interpolId.replace('-', '/');
    console.log(`[DAO] Recherche de la personne avec interpolId : "${id}"`);

    const result = await Interpol.findOne({
      $or: [
        { 'criminels.interpolId': id },
        { 'disparus.interpolId': id },
      ]
    }).lean();

    if (!result) {
      console.warn(`[DAO] Aucun document trouvé pour l'interpolId : ${id}`);
      return null;
    }

    const personne =
      (result.criminels || []).find(p => p.interpolId === id) ||
      (result.disparus || []).find(p => p.interpolId === id);

    if (!personne) {
      console.warn(`[DAO] Document trouvé mais interpolId ${id} absent des tableaux.`);
      return null;
    }

    console.log(`[DAO] Personne trouvée : ${personne.nom} ${personne.prenom || ''}`);
    return personne;
  },

  searchByNom: (nom) => Interpol.findOne({
    $or: [
      { 'criminels.nom': new RegExp(nom, 'i') },
      { 'disparus.nom': new RegExp(nom, 'i') },
    ]
  }),

  upsert: (data) => Interpol.findOneAndUpdate({}, data, { upsert: true, new: true }),

  deleteAll: () => Interpol.deleteMany({}),

  findCriminelAleatoire: async function () {
    // Récupère tous les documents
    const documents = await interpolDAO.findAll()

    // Vérifie s'il y a des documents
    if (!documents || documents.length === 0) {
      throw new Error("Aucun document trouvé.")
    }

    // Récupère le premier document
    const document = documents[0]

    // Vérifie s'il y a des criminels
    if (!document.criminels || document.criminels.length === 0) {
      throw new Error("Aucun criminel trouvé.")
    }

    // Génère un index aléatoire
    const randomIndex = Math.floor(Math.random() * document.criminels.length)

    // Récupère le criminel aléatoire
    const randomCriminel = document.criminels[randomIndex]

    return randomCriminel
  },


  findPaysDeCrime: async function (pays) {

    const documents = await Interpol.find().lean()

    // Filtrer les criminels pour ne retourner que ceux qui correspondent au pays
    const criminels = documents.flatMap(doc => doc.criminels || [])
      .filter(c => c.paysCrime?.toLowerCase() === pays.toLowerCase())

    if (criminels.length === 0) {
      const err = new Error(`Aucune personne n'a fait de meurtres dans ce pays.: ${pays}`)
      err.statusCode = 404
      throw err
    }

    return { criminels }
  },


  insulteCriminel: async function (interpolId) {

    const id = interpolId.replace('-', '/')

    // on cherche le criminel correspondant
    const interpol = await Interpol.findOne({ 'criminels.interpolId': id })
    const criminel = interpol?.criminels.find(c => c.interpolId === id)

    if (!criminel) {
      const err = new Error(`Criminel à l'id ${id} non trouve`)
      err.statusCode = 404
      throw err
    }

    // on recupere l'insulte
    const response = await fetchAvecProxyFn('https://pasfutefute.fr/api/quotes/random')
    const data = await response.json()
    const insulte = data.quote || "Il/elle est au niveau d'Alex."

    return `${criminel.prenom} ${criminel.nom}, ${insulte}`
  },


  findNaissanceProche: async function (dateStr) {

    // vérifier que la date est au format jj-mm-aaaa et valide
    const dateParts = dateStr.split('-')
    if (dateParts.length !== 3) {
      const err = new Error("Format de date invalide. Attendu: jj-mm-aaaa")
      err.statusCode = 400
      throw err
    }
    const day = parseInt(dateParts[0], 10)
    const month = parseInt(dateParts[1], 10) - 1 // mois 0-11
    const year = parseInt(dateParts[2], 10)
    const date = new Date(year, month, day)

    if (isNaN(date.getTime()) || date.getDate() !== day || date.getMonth() !== month || date.getFullYear() !== year) {
      const err = new Error("Format de date invalide. Attendu: jj-mm-aaaa")
      err.statusCode = 400
      throw err
    }

    // récupérer tous les criminels
    const documents = await Interpol.find({ 'criminels': { $exists: true, $not: { $size: 0 } } }).lean()
    if (!documents || documents.length === 0) {
      const err = new Error("Aucun criminel trouvé dans la base de données.")
      err.statusCode = 404
      throw err
    }

    // extraire tous les criminels avec date de naissance valide
    let allCriminels = []
    documents.forEach(doc => {
      if (doc.criminels) {
        allCriminels = allCriminels.concat(doc.criminels)
      }
    })

    const criminelsWithDate = allCriminels.filter(c => c.dateOfBirth)
    if (criminelsWithDate.length === 0) {
      const err = new Error("Aucun criminel avec une date de naissance valide trouvé.")
      err.statusCode = 404
      throw err
    }

    // calculer la différence en jours pour chaque criminel
    const criminelsWithDiff = criminelsWithDate.map(c => {
      const birthDate = new Date(c.dateOfBirth)
      if (isNaN(birthDate.getTime())) {
        return null // ignorer les dates invalides
      }
      const diffTime = Math.abs(birthDate - date)
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
      return { ...c, diffDays, birthDate }
    }).filter(c => c !== null)

    if (criminelsWithDiff.length === 0) {
      const err = new Error("Aucun criminel né autour de cette date n'a été trouvé.")
      err.statusCode = 404
      throw err
    }

    // trier par différence de jours
    criminelsWithDiff.sort((a, b) => a.diffDays - b.diffDays)

    // retourner la liste triée
    return { status: 200, criminels: criminelsWithDiff }
  },


  findNaissanceProcheGeo: async function (villeUtilisateur) {

    if (!villeUtilisateur) {
      const err = new Error("Le nom de la ville est obligatoire")
      err.statusCode = 400
      throw err
    }

    // coordonnées de la ville cible (avec cache)
    const villeCibleClean = villeUtilisateur.toLowerCase().trim()
    let cibleGPS = geoCacheRef.get(villeCibleClean)

    await sleepFn(1000)
    // si pas dans le cache on cherche sur l'api et ajoute dans le cache
    if (!cibleGPS) {
      cibleGPS = await getCoordsFn(villeUtilisateur)
      if (cibleGPS) geoCacheRef.set(villeCibleClean, cibleGPS)
    }

    if (!cibleGPS) {
      const err = new Error(`La ville "${villeUtilisateur}" n'a pas pu être localisée.`)
      err.statusCode = 400
      throw err
    }

    // voir les console.log si-dessous
    const documents = await Interpol.find().lean()
    const tousLesCriminels = documents.flatMap(doc => doc.criminels || [])
    console.log(`[Géo] Total criminels : ${tousLesCriminels.length}`)
    console.log(`[Géo] Avec villeNaissance : ${tousLesCriminels.filter(c => c.villeNaissance).length}`)

    const avecVille = tousLesCriminels.filter(c => c.villeNaissance)
    console.log(`[Géo] Traitement des ${avecVille.length} criminels avec ville`)

    const resultats = []

    // on ajoute la distance aux criminels
    for (const c of avecVille) {
      try {
        const villeClean = c.villeNaissance.toLowerCase().trim();
        let criminelGPS = geoCacheRef.get(villeClean);

        // si pas dans le cache
        if (!criminelGPS) {
          console.log(`[Géo] Récupération pour : ${c.villeNaissance}...`);
          criminelGPS = await getCoordsFn(c.villeNaissance);
          if (criminelGPS) geoCacheRef.set(villeClean, criminelGPS);
          await sleepFn(1000);
        }

        // si la ville est compatible
        if (criminelGPS) {
          const dist = calculerDistance(
            cibleGPS.lat, cibleGPS.lon,
            criminelGPS.lat, criminelGPS.lon
          );
          resultats.push({
            interpolId: c.interpolId,
            nom: c.nom,
            prenom: c.prenom,
            villeNaissance: c.villeNaissance,
            crimes: c.crimes,
            distance: Math.round(dist),
            unite: "km"
          });
        }
      } catch (e) {
        console.warn(`Erreur pour ${c.villeNaissance}`);
      }
    }

    resultats.sort((a, b) => a.distance - b.distance)
    return resultats
  },

  findCrimePorteSur: async function (mot) {

    if (!mot || mot.trim() === '') {
      const err = new Error('Le mot de recherche est obligatoire');
      err.statusCode = 400;
      throw err;
    }

    // Langues fréquentes dans les crimes Interpol
    const langues = ['en', 'es', 'ar', 'ru', 'zh', 'pt', 'de', 'it'];

    // Traduire le mot dans toutes les langues
    const traductions = new Set([mot.toLowerCase()]);
    await Promise.all(langues.map(async (lang) => {
      try {
        const res = await fetchAvecProxyFn(
          `https://api.mymemory.translated.net/get?q=${encodeURIComponent(mot)}&langpair=fr|${lang}`
        );
        const data = await res.json();
        // Traduction principale
        if (data.responseData?.translatedText) {
          traductions.add(data.responseData.translatedText.toLowerCase());
        }
        // Traductions alternatives
        if (data.matches) {
          data.matches.forEach(match => {
            if (match.translation) {
              traductions.add(match.translation.toLowerCase());
            }
          });
        }
      } catch {
        // si la traduction échoue on continue
      }
    }));

    console.log(`[crime] Recherche avec : ${[...traductions].join(', ')}`);

    // Construire la regex avec toutes les traductions
    const regex = new RegExp([...traductions].map(t =>
      t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') // échapper les caractères spéciaux
    ).join('|'), 'i');

    // recherche en fonction de l'expression passée en input.
    const document = await Interpol.findOne({
      'criminels.crimes': regex
    }).lean();

    if (!document) {
      const err = new Error("Aucun crime correspondant n'a été trouvé");
      err.statusCode = 404;
      throw err;
    }

    // tri
    const criminels = document.criminels
      .filter(c => c.crimes && regex.test(c.crimes))
      .map(c => ({
        interpolId: c.interpolId,
        nom: c.nom,
        prenom: c.prenom,
        crimes: c.crimes,
        lien: `http://172.21.180.254:8080/api/trouve/personne/${c.interpolId.replace('/', '-')}`,
      }));

    if (criminels.length === 0) {
      const err = new Error("Aucun crime correspondant n'a été trouvé");
      err.statusCode = 404;
      throw err;
    }

    return criminels;
  },

  findVisagePaysNaissance: async (pays) => {

    // si l'entrée est bonne
    if (!pays || !/^[a-zA-ZÀ-ÿ\s\-']+$/.test(pays)) {
      const err = new Error('Le paramètre doit être un nom de pays valide');
      err.statusCode = 400;
      throw err;
    }

    const document = await Interpol.findOne().lean();
    const criminels = (document?.criminels || [])
      .filter(c => c.paysNaissance?.toLowerCase() === pays.toLowerCase() && c.image)
      .map(c => ({
        interpolId: c.interpolId,
        crimes: c.crimes,
        image: c.image,
      }));

    if (criminels.length === 0) {
      const err = new Error(`Aucun criminel né en ${pays} avec une photo`);
      err.statusCode = 404;
      throw err;
    }

    return criminels;
  },

  findVisagePaysCrime: async (pays) => {

    // si l'entrée est bonne
    if (!pays || !/^[a-zA-ZÀ-ÿ\s\-']+$/.test(pays)) {
      const err = new Error('Le paramètre doit être un nom de pays valide');
      err.statusCode = 400;
      throw err;
    }

    const document = await Interpol.findOne().lean();
    const criminels = (document?.criminels || [])
      .filter(c => c.paysCrime?.toLowerCase() === pays.toLowerCase() && c.image)
      .map(c => ({
        interpolId: c.interpolId,
        crimes: c.crimes,
        image: c.image,
      }));

    if (criminels.length === 0) {
      const err = new Error(`Aucun criminel ayant agi en ${pays} avec une photo`);
      err.statusCode = 404;
      throw err;
    }

    return criminels;
  },

  findMechantPasChezLui: async () => {

    const document = await Interpol.findOne().lean();

    // filtrage basique
    const criminels = (document?.criminels || [])
      .filter(c => c.paysCrime && c.nationalite &&
        c.paysCrime.toLowerCase() !== c.nationalite.toLowerCase())
      .map(c => ({
        interpolId: c.interpolId,
        nom: c.nom,
        prenom: c.prenom,
        nationalite: c.nationalite,
        paysCrime: c.paysCrime,
        image: c.image,
        lien: `http://172.21.180.254:8080/api/trouve/personne/${c.interpolId.replace('/', '-')}`,
      }));

    if (criminels.length === 0) {
      const err = new Error('Aucun criminel ayant agi hors de son pays');
      err.statusCode = 404;
      throw err;
    }

    return criminels;
  },




  // les disparus
  findDisparuProche: async function (dateStr) {

    // formatage
    const dateParts = dateStr.split('-');
    if (dateParts.length !== 3) {
      const err = new Error("Format de date invalide. Attendu: jj-mm-aaaa");
      err.statusCode = 400;
      throw err;
    }

    const day = parseInt(dateParts[0], 10);
    const month = parseInt(dateParts[1], 10) - 1;
    const year = parseInt(dateParts[2], 10);
    const date = new Date(year, month, day);

    if (isNaN(date.getTime()) || date.getDate() !== day || date.getMonth() !== month || date.getFullYear() !== year) {
      const err = new Error("Format de date invalide. Attendu: jj-mm-aaaa");
      err.statusCode = 400;
      throw err;
    }

    const document = await Interpol.findOne().lean();
    const disparusAvecDate = (document?.disparus || []).filter(d => d.dateEvenement);

    if (disparusAvecDate.length === 0) {
      const err = new Error("Aucun disparu avec une date d'événement trouvé.");
      err.statusCode = 404;
      throw err;
    }

    // calcul
    const disparusAvecDiff = disparusAvecDate.map(d => {
      const dateEvenement = new Date(d.dateEvenement);
      if (isNaN(dateEvenement.getTime())) return null;
      const diffDays = Math.ceil(Math.abs(dateEvenement - date) / (1000 * 60 * 60 * 24));
      return { ...d, diffDays };
    }).filter(d => d !== null);

    disparusAvecDiff.sort((a, b) => a.diffDays - b.diffDays);

    return { disparus: disparusAvecDiff };
  },

  findDisparuProcheGeo: async (villeUtilisateur) => {

    // vérifier que la ville est renseignée
    if (!villeUtilisateur) {
      const err = new Error("Le nom de la ville est obligatoire");
      err.statusCode = 400;
      throw err;
    }

    // coordonnées de la ville cible (avec cache)
    const villeCibleClean = villeUtilisateur.toLowerCase().trim();
    let cibleGPS = geoCacheRef.get(villeCibleClean);

    if (!cibleGPS) {
      cibleGPS = await getCoordsFn(villeUtilisateur);
      if (cibleGPS) geoCacheRef.set(villeCibleClean, cibleGPS);
    }

    // si la ville n'a pas pu être localisée
    if (!cibleGPS) {
      const err = new Error(`La ville "${villeUtilisateur}" n'a pas pu être localisée.`);
      err.statusCode = 400;
      throw err;
    }

    const document = await Interpol.findOne().lean();

    // filtrer les disparus ayant un lieu de disparition
    const avecLieu = (document?.disparus || []).filter(d => d.lieuDisparition);
    console.log(`[Géo] Total disparus : ${(document?.disparus || []).length}`);
    console.log(`[Géo] Avec lieuDisparition : ${avecLieu.length}`);

    const resultats = [];

    for (const d of avecLieu) {
      try {
        const lieuClean = d.lieuDisparition.toLowerCase().trim();
        let disparuGPS = geoCacheRef.get(lieuClean);

        // si pas dans le cache, on cherche sur l'api
        if (!disparuGPS) {
          console.log(`[Géo] Récupération pour : ${d.lieuDisparition}...`);
          disparuGPS = await getCoordsFn(d.lieuDisparition);
          if (disparuGPS) geoCacheRef.set(lieuClean, disparuGPS);
          await sleepFn(1000);
        }

        // si le lieu est compatible, on calcule la distance
        if (disparuGPS) {
          const dist = calculerDistance(
            cibleGPS.lat, cibleGPS.lon,
            disparuGPS.lat, disparuGPS.lon
          );
          resultats.push({
            interpolId: d.interpolId,
            nom: d.nom,
            prenom: d.prenom,
            lieuDisparition: d.lieuDisparition,
            paysPassages: d.paysPassages,
            dateEvenement: d.dateEvenement,
            distance: Math.round(dist),
            unite: "km"
          });
        }
      } catch (e) {
        console.warn(`Erreur pour ${d.lieuDisparition}`);
      }
    }

    // trier par distance croissante
    resultats.sort((a, b) => a.distance - b.distance);
    return resultats;
  },

  findPeutEtreAlle: async function (pays) {

    // vérifier que le pays est valide
    if (!pays || !/^[a-zA-ZÀ-ÿ\s\-']+$/.test(pays)) {
      const err = new Error('Le paramètre doit être un nom de pays valide');
      err.statusCode = 400;
      throw err;
    }

    const document = await Interpol.findOne().lean();

    // recherche
    const disparus = (document?.disparus || [])
      .filter(d => d.paysPassages?.some(p => p.toLowerCase() === pays.toLowerCase()))
      .map(d => ({
        interpolId: d.interpolId,
        nom: d.nom,
        prenom: d.prenom,
        paysPassages: d.paysPassages,
        dateEvenement: d.dateEvenement,
        lien: `https://ws-public.interpol.int/notices/v1/yellow/${d.interpolId.replace('/', '-')}`,
      }));

    if (disparus.length === 0) {
      const err = new Error(`Aucun disparu ayant pu passer par ${pays}`);
      err.statusCode = 404;
      throw err;
    }

    return disparus;
  },

  ajouterPaysVisite: async function (interpolId, pays) {

    // vérifier que le pays est valide
    if (!pays || !/^[a-zA-ZÀ-ÿ\s\-']+$/.test(pays)) {
      const err = new Error('Le paramètre doit être un nom de pays valide');
      err.statusCode = 400;
      throw err;
    }

    const id = interpolId.replace('-', '/');
    const document = await Interpol.findOne({ 'disparus.interpolId': id }).lean();
    if (!document) {
      const err = new Error(`Disparu à l'id ${id} non trouvé`);
      err.statusCode = 404;
      throw err;
    }

    const disparu = document.disparus.find(d => d.interpolId === id);
    if (!disparu) {
      const err = new Error(`Disparu à l'id ${id} non trouvé`);
      err.statusCode = 404;
      throw err;
    }

    // vérifier que le pays n'est pas déjà dans la liste
    if (disparu.paysPassages?.some(p => p === pays)) {
      const err = new Error(`${pays} est déjà dans la liste des pays visités`);
      err.statusCode = 400;
      throw err;
    }

    // ajouter le pays
    await Interpol.findOneAndUpdate(
      { 'disparus.interpolId': id },
      { $push: { 'disparus.$.paysPassages': pays } },
      { returnDocument: 'after' }
    );

    return { interpolId: id, paysAjoute: pays };
  },

}