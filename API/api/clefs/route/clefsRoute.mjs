import express from 'express';
import { clefAPIController } from '../../controller/clefAPIController.mjs';
const router = express.Router();

router.get('/lister', async (req, res, next) => {
    // #swagger.tags = ['Clefs']
    // #swagger.summary = 'Lister les clefs API'
    // #swagger.description = 'Retourne la liste des clefs API avec leur date de création et de dernière utilisation. Nécessite une clef admin.'
    // #swagger.parameters['x-api-key'] = { in: 'header', description: 'Clef API admin', required: true, type: 'string' }
    /* #swagger.responses[200] = { description: 'Succès' }
       #swagger.responses[401] = { description: 'Clé absente ou invalide', schema: { error: 'Clé API absente ou non valide.' } }
       #swagger.responses[403] = { description: 'Droits insuffisants', schema: { error: 'Accès refusé. Droits administrateur requis.' } } */
    try {
        const requesterId = req.headers['x-api-key'];
        const result = await clefAPIController.findAll(requesterId);
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
});

router.post('/creer', async (req, res, next) => {
    // #swagger.tags = ['Clefs']
    // #swagger.summary = 'Créer une nouvelle clef API'
    // #swagger.description = 'Génère une nouvelle clef API aléatoire. Nécessite une clef admin.'
    // #swagger.parameters['x-api-key'] = { in: 'header', required: true, type: 'string', description: 'Clef API admin' }
    /* #swagger.security = [{ "apiKeyAuth": [] }]
       #swagger.responses[201] = { description: 'Clef créée', schema: { success: 'Objet correctement créé' } }
       #swagger.responses[401] = { description: 'Clé absente ou invalide', schema: { error: 'Clé API absente ou non valide.' } }
       #swagger.responses[403] = { description: 'Droits insuffisants', schema: { error: 'Accès refusé. Droits administrateur requis.' } } */
    try {
        const requesterKey = req.headers['x-api-key'];
        
        const nouvelleCle = await clefAPIController.create(requesterKey);
        
        // Code 201: Created
        res.status(201).json(nouvelleCle);
    } catch (err) {
        next(err);
    }
});

router.delete('/supprimer/:keyId', async (req, res, next) => {
    // #swagger.tags = ['Clefs']
    // #swagger.summary = 'Supprimer une clef API'
    // #swagger.description = 'Supprime une clef API par son identifiant. Nécessite une clef admin.'
    // #swagger.parameters['x-api-key'] = { in: 'header', required: true, type: 'string', description: 'Clef API admin' }
    // #swagger.parameters['keyId'] = { in: 'path', required: true, type: 'string', description: 'Identifiant de la clef à supprimer' }
    /* #swagger.security = [{ "apiKeyAuth": [] }]
       #swagger.responses[200] = { description: 'Clef supprimée', schema: { message: 'Clé supprimée avec succès' } }
       #swagger.responses[401] = { description: 'Clé absente ou invalide', schema: { error: 'Clé API absente ou non valide.' } }
       #swagger.responses[403] = { description: 'Droits insuffisants', schema: { error: 'Accès refusé. Droits administrateur requis.' } }
       #swagger.responses[404] = { description: 'Clef introuvable', schema: { error: 'Aucun criminel trouvé avec l\'ID xyz' } } */
    try {
        const requesterKey = req.headers['x-api-key'];
        const idToDelete = req.params.keyId;

        await clefAPIController.delete(requesterKey, idToDelete);
        
        res.status(200).json({ message: "Clé supprimée avec succès" });
    } catch (err) {
        next(err);
    }
});

router.delete('/purger', async (req, res, next) => {
    // #swagger.tags = ['Clefs']
    // #swagger.summary = 'Purger les clefs inactives'
    // #swagger.description = 'Supprime toutes les clefs API non utilisées depuis plus de 6 mois. Nécessite une clef admin.'
    // #swagger.parameters['x-api-key'] = { in: 'header', required: true, type: 'string', description: 'Clef API admin' }
    /* #swagger.security = [{ "apiKeyAuth": [] }]
       #swagger.responses[200] = { description: 'Purge effectuée' }
       #swagger.responses[401] = { description: 'Clé absente ou invalide', schema: { error: 'Clé API absente ou non valide.' } }
       #swagger.responses[403] = { description: 'Droits insuffisants', schema: { error: 'Accès refusé. Droits administrateur requis.' } } */
    try {
        const requesterKey = req.headers['x-api-key'];

        const result = await clefAPIController.purge(requesterKey);
        
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
});

router.post('/validate', async (req, res, next) => {
    // #swagger.tags = ['Clefs']
    // #swagger.summary = 'Valider une clé API'
    // #swagger.description = 'Valide une clé API et met à jour sa date de dernière utilisation.'
    /* #swagger.parameters['body'] = { 
        in: 'body', 
        description: 'Clé API à valider', 
        required: true, 
        schema: { key: '64characterhexstring' } 
    } */
    /* #swagger.responses[200] = { description: 'Clé valide' } */
    /* #swagger.responses[401] = { description: 'Clé invalide ou expirée' } */
    try {
        const { key } = req.body;
        
        if (!key) {
            return res.status(400).json({ error: 'Bad Request', message: 'key is required' });
        }

        const validatedKey = await clefAPIController.validate(key);
        res.status(200).json({ key: validatedKey.key });
    } catch (err) {
        next(err);
    }
});

export default router;