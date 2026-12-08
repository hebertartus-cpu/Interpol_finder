import express from 'express';
import { signalementController } from '../../controller/signalementController.mjs';
import { validateApiKey, limiter } from '../middleware/authMiddleware.mjs';
import { validateDisparuInterpolId } from '../middleware/interpolMiddleware.mjs';
import { validateSignalementPayload } from '../middleware/validateSignalementPayload.mjs';

const router = express.Router();

router.get('/consulter', validateApiKey, async (req, res, next) => {
    // #swagger.tags = ['Signalement']
    // #swagger.summary = 'Lister tous les signalements'
    // #swagger.description = 'Récupère la liste complète des signalements enregistrés dans le système.'
    // #swagger.parameters['X-API-Key'] = { in: 'header', description: 'Clé API', required: true, type: 'string' }
    /* #swagger.responses[200] = { 
        description: 'Liste des signalements récupérée avec succès.',
        schema: [{ dateSignalement: '2026-03-25', coordonnees: '45.5, 2.5', image: null, interpolId: '123' }] 
    } */
    /* #swagger.responses[401] = { description: 'API key invalide ou manquante' } */
    try {
        const result = await signalementController.consulter();
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
});

router.get('/consulter/:interpolId', validateApiKey, validateDisparuInterpolId, async (req, res, next) => {
    // #swagger.tags = ['Signalement']
    // #swagger.summary = 'Consulter les signalements d\'une personne disparue par ID Interpol'
    // #swagger.description = 'Récupère la liste des signalements pour une personne disparue identifiée par son interpolId.'
    // #swagger.parameters['X-API-Key'] = { in: 'header', description: 'Clé API', required: true, type: 'string' }
    /* #swagger.parameters['interpolId'] = { 
        in: 'path', 
        description: 'ID unique de l'individu chez Interpol', 
        required: true, 
        type: 'string' 
    } */
    /* #swagger.responses[200] = { description: 'Liste des signalements récupérée avec succès.' } */
    /* #swagger.responses[401] = { description: 'API key invalide ou manquante.' } */
    /* #swagger.responses[404] = { description: 'ID Interpol introuvable ou non associé à une personne disparue.' } */
    try {
        const result = await signalementController.consulter(req.params.interpolId);
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
});

router.post('/ajouter/:interpolId', limiter, validateDisparuInterpolId, validateSignalementPayload, async (req, res, next) => {
    // #swagger.tags = ['Signalement']
    // #swagger.summary = 'Ajouter un nouveau signalement'
    // #swagger.description = '10 requêtes par heure autorisées'
    /* #swagger.parameters['interpolId'] = { in: 'path', description: 'ID de l'individu concerné' } */
    /* #swagger.parameters['body'] = {
            in: 'body',
            description: 'Détails du signalement',
            required: true,
            schema: { 
                dateSignalement: '2026-03-25T10:00:00.000Z',
                coordonnees: '47.2184,-1.5536',
                image: 'https://example.com/photo.jpg'
            }
    } */
    /* #swagger.responses[201] = { description: 'Objet correctement créé' } */
    /* #swagger.responses[404] = { description: 'interpolId incorrect ou non associé à une personne disparue' } */
    /* #swagger.responses[422] = { description: 'Données manquantes ou invalides' } */
    try {
        const result = await signalementController.create(req.params.interpolId, req.body);
        res.status(201).json(result);
    } catch (err) {
        next(err);
    }
});


router.delete('/clore/:interpolId', validateApiKey, validateDisparuInterpolId, async (req, res, next) => {
    // #swagger.tags = ['Signalement']
    // #swagger.summary = 'Clore les signalements d\'une personne disparue (suppression differee)'
    // #swagger.parameters['X-API-Key'] = { in: 'header', description: 'Clé API', required: true, type: 'string' }
    /* #swagger.parameters['interpolId'] = { in: 'path', description: 'ID Interpol d\'une personne disparue', required: true, type: 'string' } */
    /* #swagger.responses[202] = { description: 'Suppression planifiée' } */
    /* #swagger.responses[401] = { description: 'API key invalide ou manquante' } */
    /* #swagger.responses[404] = { description: 'interpolId incorrect ou non associé à une personne disparue' } */
    try {
        const result = await signalementController.delete(req.params.interpolId);
        res.status(202).json(result);
    } catch (err) {
        next(err);
    }
});


router.put('/declore/:interpolId', validateApiKey, validateDisparuInterpolId, async (req, res, next) => {
    // #swagger.tags = ['Signalement']
    // #swagger.summary = 'Annuler une suppression planifiee de signalements'
    // #swagger.parameters['X-API-Key'] = { in: 'header', description: 'Clé API', required: true, type: 'string' }
    /* #swagger.parameters['interpolId'] = { in: 'path', description: 'ID Interpol d\'une personne disparue', required: true, type: 'string' } */
    /* #swagger.responses[200] = { description: 'Annulation effectuée ou aucune suppression planifiée' } */
    /* #swagger.responses[401] = { description: 'API key invalide ou manquante' } */
    /* #swagger.responses[404] = { description: 'interpolId incorrect ou non associé à une personne disparue' } */
    try {
        const result = await signalementController.declore(req.params.interpolId);
        res.status(200).json(result);
    } catch (err) {
        next(err);
    }
});

export default router;