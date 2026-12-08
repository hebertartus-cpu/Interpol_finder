const RECHERCHE_API_URL = 'http://localhost:8080';

/**
 * Middleware de validation de l'ID Interpol
 * Vérifie que l'ID Interpol existe dans l'API Recherche et correspond à une personne disparue
 * @param {Object} req - Objet requête Express
 * @param {Object} res - Objet réponse Express
 * @param {Function} next - Fonction middleware suivante
 */
export const validateDisparuInterpolId = async (req, res, next) => {
  const { interpolId } = req.params;

  // Vérifier que l'interpolId est fourni
  if (!interpolId) {
    return res.status(400).json({ error: 'Bad Request', message: 'interpolId is required' });
  }

  try {
    // Appeler l'API Recherche pour valider l'ID Interpol
    const response = await fetch(
      `${RECHERCHE_API_URL}/api/trouve/personne/${encodeURIComponent(interpolId)}`,
      { method: 'GET' }
    );

    // Gérer les réponses d'erreur
    if (response.status === 404) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Interpol ID not found',
      });
    }

    if (!response.ok) {
      return res.status(503).json({
        error: 'Service Unavailable',
        message: 'Unable to validate interpolId (Recherche API unreachable)',
      });
    }

    // Extraire et valider les données de la personne
    const personne = await response.json();

    if (!personne || personne.type !== 'disparu') {
      return res.status(404).json({
        error: 'Not Found',
        message: 'Interpol ID not found for missing person',
      });
    }

    // Attacher les données à la requête et continuer
    req.personneInterpol = personne;
    next();
  } catch (err) {
    console.error('Erreur validation interpolId:', err.message);
    return res.status(503).json({
      error: 'Service Unavailable',
      message: 'Unable to validate interpolId (Recherche API unreachable)',
    });
  }
};
