import express from 'express';
import { interpolController } from '../../controller/interpolController.mjs';
import { updateIfNeeded } from '../../seed/updateInterpol.mjs';

const router = express.Router();

router.get('/test', (req, res) => {
    // #swagger.tags = ['Recherche']
    // #swagger.description = 'Test microservice Recherche'
    res.status(200).json({ message: "recherche fonctionne bien" })
})

router.get('/personne/:id', async (req, res, next) => {
    // #swagger.tags = ['Recherche']
    // #swagger.summary = 'Rechercher une personne par son identifiant'
    // #swagger.description = 'Renvoie une personne par son identifiant Interpol'
    // #swagger.parameters['id'] = { in: 'path', description: 'Identifiant Interpol', required: true }
    /* #swagger.responses[200] = { description: 'Succès' }
       #swagger.responses[404] = { description: 'Personne non trouvée', schema: { error: 'Aucun criminel trouvé avec l\'ID xyz' } } */

    // maj de la bd
    await updateIfNeeded()
    try {
        const result = await interpolController.findPersonneById(req.params.id);
        if (!result) return res.status(404).json({ message: 'Personne non trouvée' });
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
});

router.get('/personnes', async (req, res, next) => {
    // #swagger.tags = ['Recherche']
    // #swagger.summary = 'Lister toutes les personnes'
    // #swagger.description = 'Renvoie la liste de toutes les personnes'
    /* #swagger.responses[200] = { description: 'Succès' } */

    // maj de la bd
    await updateIfNeeded()
    try {
        const result = await interpolController.findAll();
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
});

router.get('/rouge/:action', async (req, res, next) => {
    // #swagger.tags = ['Recherche - Rouge']
    // #swagger.summary = 'Actions sans paramètre'
    // #swagger.description = 'Actions disponibles :<br><br>**aleatoire** — Renvoie un criminel de la liste rouge choisi aléatoirement.<br><br>**mechantpaschezlui** — Renvoie la liste des criminels ayant commis leurs crimes hors de leur pays d\'origine.'    // #swagger.parameters['action'] = { in: 'path', required: true, type: 'string' }
    /* #swagger.responses[200] = { description: 'Succès' } */
    await updateIfNeeded()
    try {
        const { action } = req.params;
        const result = await interpolController.dispatchRouge(action, undefined);
        res.json(result);
    } catch (err) { next(err); }
});

router.get('/rouge/:action/:param', async (req, res, next) => {
    // #swagger.tags = ['Recherche - Rouge']
    // #swagger.summary = 'Actions avec paramètre
    // #swagger.description = 'Actions disponibles :<br><br>**paysdecrime/{pays}** — Renvoie la liste des crimes commis dans un pays ainsi que l\'identifiant et le lien vers les personnes les ayant commis. Le pays doit être en français. Erreur 400 si le pays est invalide.<br><br>**insulte/{interpolId}** — Renvoie le prénom et nom d\'un criminel suivi d\'une insulte (ex: HALUSHKO DENYS, Elle/il est du genre à éplucher les cailloux.). Erreur 404 si l\'ID est introuvable.<br><br>**naissanceproche/{date}** — Renvoie la liste des criminels nés les plus proches d\'une date (au-dessus comme en dessous). Date au format jj-mm-aaaa. Erreur 400 si le format est invalide.<br><br>**naissanceprochegeo/{ville}** — Renvoie la liste des criminels nés les plus proches d\'une ville et la distance à ladite ville. Erreur 400 si la ville est invalide.<br><br>**crimeportesur/{mot}** — Renvoie la liste des crimes dont un mot est présent dans la description, peu importe la langue, ainsi que l\'identifiant et le lien vers les personnes les ayant commis. Erreur 400 si la chaîne est vide.<br><br>**visage/paysnaissance/{pays}** — Renvoie les visages de tous les criminels nés dans un pays (en français). Erreur 400 si le pays est invalide.<br><br>**visage/payscrime/{pays}** — Renvoie les visages de tous les criminels ayant agi dans un pays (en français). Erreur 400 si le pays est invalide.'    // #swagger.parameters['action'] = { in: 'path', required: true, type: 'string' }
    // #swagger.parameters['param'] = { in: 'path', required: true, type: 'string' }
    /* #swagger.responses[200] = { description: 'Succès' }
       #swagger.responses[400] = { description: 'Paramètre invalide', schema: { error: 'Format invalide' } }
       #swagger.responses[404] = { description: 'ID introuvable', schema: { error: 'Aucun criminel trouvé avec l\'ID xyz' } } */
    await updateIfNeeded()
    try {
        const { action, param } = req.params;
        const result = await interpolController.dispatchRouge(action, param);
        res.json(result);
    } catch (err) { next(err); }
});

router.get('/jaune/:action', async (req, res, next) => {
    // #swagger.tags = ['Recherche - Jaune']
    // #swagger.summary = 'Actions sans parmètre'
    // #swagger.description = 'Actions sans paramètre'
    // #swagger.parameters['action'] = { in: 'path', required: true, type: 'string' }
    /* #swagger.responses[200] = { description: 'Succès' } */
    await updateIfNeeded()
    try {
        const { action } = req.params;
        const result = await interpolController.dispatchJaune(action, undefined);
        res.json(result);
    } catch (err) { next(err); }
});

router.get('/jaune/:action/:param', async (req, res, next) => {
    // #swagger.tags = ['Recherche - Jaune']
    // #swagger.summary = 'Actions avec parmètre'
    // #swagger.description = 'Actions disponibles :<br><br>**disparuproche/{date}** — Renvoie la liste des disparus les plus proches d\'une date (au-dessus comme en dessous). Date au format jj-mm-aaaa. Erreur 400 si le format est invalide.<br><br>**disparuprochegeo/{ville}** — Renvoie la liste des disparus les plus proches d\'une ville et la distance à ladite ville. Erreur 400 si la ville est invalide.<br><br>**peutetrealler/{pays}** — Renvoie la liste des disparus ayant pu passer par un pays. Le pays doit être en français. Erreur 400 si le pays est invalide.'    // #swagger.parameters['action'] = { in: 'path', required: true, type: 'string' }
    // #swagger.parameters['param'] = { in: 'path', required: true, type: 'string' }
    /* #swagger.responses[200] = { description: 'Succès' }
       #swagger.responses[400] = { description: 'Paramètre invalide', schema: { error: 'Format invalide' } } */
    await updateIfNeeded()
    try {
        const { action, param } = req.params;
        const result = await interpolController.dispatchJaune(action, param);
        res.json(result);
    } catch (err) { next(err); }
});

router.post('/jaune/estaller/:interpolId', async (req, res, next) => {
    // #swagger.tags = ['Recherche - Jaune']
    // #swagger.summary = 'Ajouter un pays potentiellement visité par une personne disparue'
    // #swagger.description = 'Permet l\'ajout d\'un pays à la liste des pays pouvant être visités par une personne disparue'
    // #swagger.parameters['interpolId'] = { in: 'path', description: 'Identifiant Interpol de la personne disparue', required: true }
    /* #swagger.parameters['body'] = { in: 'body', required: true, schema: { pays: 'France' } }
       #swagger.responses[201] = { description: 'Pays ajouté', schema: { success: 'Objet correctement créé' } }
       #swagger.responses[400] = { description: 'Pays invalide', schema: { error: 'Format de date invalide. Attendu: JJ-MM-AAAA' } }
       #swagger.responses[404] = { description: 'ID Interpol non trouvé', schema: { error: 'Aucun criminel trouvé avec l\'ID xyz' } } */
    try {
        const result = await interpolController.ajouterPaysVisite(
            req.params.interpolId,
            req.body.pays
        );
        res.status(201).json(result);
    } catch (err) {
        next(err);
    }
});


export default router;