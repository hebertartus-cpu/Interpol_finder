import { signalementDAO } from "../dao/signalementDAO.mjs";

const normalizeInterpolId = (interpolId) => interpolId?.replace('-', '/');
// Delai par defaut: 24h avant suppression effective des signalements.
const DEFAULT_CLOSURE_DELAY_MS = 24 * 60 * 60 * 1000;
const closureDelayMs = Number.parseInt(`${DEFAULT_CLOSURE_DELAY_MS}`, 10);
// Stockage en memoire des suppressions deja planifiees, pour eviter les doublons.
// Cle = interpolId normalise, Valeur = infos du timer + date planifiee.
const pendingClosures = new Map();

export const signalementController = {
  consulter: async (interpolId) => {
      if (interpolId) {
        return await signalementDAO.findByInterpolId(interpolId)
      } else {
        return await signalementDAO.findAll()
      }
  },
  create: async (interpolId, data) => {
    const payload = {
      ...data,
      interpolId: normalizeInterpolId(interpolId),
    };

    return signalementDAO.create(payload);
  },
  delete: async (interpolId) => {
    const normalizedId = normalizeInterpolId(interpolId);

    // Si une suppression est deja planifiee pour cet ID, on ne recree pas un second timer.
    if (pendingClosures.has(normalizedId)) {
      const existing = pendingClosures.get(normalizedId);
      return {
        message: 'Suppression deja planifiee',
        interpolId: normalizedId,
        scheduledFor: existing.scheduledFor,
      };
    }

    // On planifie la suppression a maintenant + 24h, puis on repond immediatement (HTTP 202).
    const scheduledForDate = new Date(Date.now() + closureDelayMs);
    const timeoutId = setTimeout(async () => {
      try {
        // Suppression effective au moment ou le timer se declenche.
        await signalementDAO.deleteByInterpolId(normalizedId);
      } catch (err) {
        console.error(`[signalement] Erreur suppression differee pour ${normalizedId}:`, err.message);
      } finally {
        // Nettoyage de la map: la suppression n'est plus en attente.
        pendingClosures.delete(normalizedId);
      }
    }, closureDelayMs);

    // N'empeche pas le process Node de s'arreter juste a cause de ce timer.
    if (typeof timeoutId.unref === 'function') {
      timeoutId.unref();
    }

    pendingClosures.set(normalizedId, { timeoutId, scheduledFor: scheduledForDate.toISOString() });

    return {
      message: 'Suppression planifiee',
      interpolId: normalizedId,
      scheduledFor: scheduledForDate.toISOString(),
      delayMs: closureDelayMs,
    };
  },
  declore: async (interpolId) => {
    const normalizedId = normalizeInterpolId(interpolId);

    if (!pendingClosures.has(normalizedId)) {
      return {
        message: 'Aucune suppression planifiee pour cet interpolId',
        interpolId: normalizedId,
      };
    }

    const { timeoutId } = pendingClosures.get(normalizedId);
    clearTimeout(timeoutId);
    pendingClosures.delete(normalizedId);

    return {
      message: 'Suppression annulee',
      interpolId: normalizedId,
    };
  },
};