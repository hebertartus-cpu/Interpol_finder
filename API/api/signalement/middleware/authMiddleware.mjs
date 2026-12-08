import dotenv from 'dotenv';
import { rateLimit, ipKeyGenerator } from 'express-rate-limit';

dotenv.config({ path: '../../.env' });

const CLEFS_API_URL = 'http://localhost:8080';

// Rate limiter - 10 requêtes par heure par IP
export const limiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 heure
  max: 10, // 10 requêtes max par IP
  message: 'Trop de requêtes depuis cette IP !',
  keyGenerator: (req) => {
    return ipKeyGenerator(req.ip);
  }
});

/**
 * Middleware pour valider une clé API
 * Extrait la clé du header X-API-Key et la valide auprès du serveur des clefs
 */
export const validateApiKey = async (req, res, next) => {
  const apiKey = req.header('X-API-Key');

  if (!apiKey) {
    return res.status(401).json({ error: 'Unauthorized', message: 'API key is missing' });
  }

  try {
    // Appel au serveur des clefs pour valider la clé
    const response = await fetch(`${CLEFS_API_URL}/api/clefs/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: apiKey })
    });

    if (!response.ok) {
      return res.status(401).json({ error: 'Unauthorized', message: 'Invalid API key' });
    }

    const data = await response.json();
    req.apiKey = data.key;
    next();
  } catch (err) {
    // Erreur réseau ou serveur down = 503 Service Unavailable
    console.error('Erreur validation clé API:', err.message);
    return res.status(503).json({ 
      error: 'Service Unavailable', 
      message: 'Unable to validate API key (API server unreachable)' 
    });
  }
};    
