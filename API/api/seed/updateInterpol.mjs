import { Interpol } from '../models/Interpol.mjs';
import dotenv from 'dotenv';
import {fetchAll, formaterPersonne} from './seedInterpol.mjs';
dotenv.config();

const INTERPOL_URL_CRIMINELS = 'https://ws-public.interpol.int/notices/v1/red';
const INTERPOL_URL_DISPARUS  = 'https://ws-public.interpol.int/notices/v1/yellow';
const REFRESH_MS = (parseInt(process.env.INTERPOL_REFRESH_HOURS)) * 60 * 60 * 1000;

export async function updateIfNeeded() {
  const existing = await Interpol.findOne();
  const lastRefresh = existing?.lastRefresh ? new Date(existing.lastRefresh) : null;

  if (lastRefresh && (Date.now() - lastRefresh) < REFRESH_MS) {
    console.log('[interpol] Donnees a jour, pas de mise a jour necessaire');
    return false;
  }

  console.log('[interpol] Mise a jour des donnees Interpol...');

  const criminelsBruts = await fetchAll(INTERPOL_URL_CRIMINELS);
  const disparusBruts  = await fetchAll(INTERPOL_URL_DISPARUS);

  const BATCH = 5;
  async function formaterEnBatch(liste, type) {
    const resultats = [];
    for (let i = 0; i < liste.length; i += BATCH) {
      const batch = liste.slice(i, i + BATCH);
      const res   = await Promise.all(batch.map(p => formaterPersonne(p, type)));
      resultats.push(...res);
    }
    return resultats;
  }

  const [criminels, disparus] = await Promise.all([
    formaterEnBatch(criminelsBruts, 'criminel'),
    formaterEnBatch(disparusBruts,  'disparu'),
  ]);

  // Récupérer les interpolId déjà en base
  const existingIds = new Set([
    ...(existing?.criminels?.map(c => c.interpolId) || []),
    ...(existing?.disparus?.map(d => d.interpolId)  || []),
  ]);

  // Filtrer uniquement les nouveaux
  const nouveauxCriminels = criminels.filter(c => !existingIds.has(c.interpolId));
  const nouveauxDisparus  = disparus.filter(d => !existingIds.has(d.interpolId));

  if (nouveauxCriminels.length === 0 && nouveauxDisparus.length === 0) {
    console.log('[interpol] Aucune nouvelle donnee');
  } else {
    // Ajouter uniquement les nouveaux au document existant
    await Interpol.findOneAndUpdate(
      {},
      {
        $push: {
          criminels: { $each: nouveauxCriminels },
          disparus:  { $each: nouveauxDisparus },
        },
        $set: {
          lastRefresh: new Date(),
          total: (existing?.total || 0) + nouveauxCriminels.length + nouveauxDisparus.length,
        }
      },
      { upsert: true, returnDocument: 'after' }
    );
    console.log(`[interpol] ${nouveauxCriminels.length} criminels et ${nouveauxDisparus.length} disparus ajoutes`);
  }

  return true;
}


export const updater = { updateIfNeeded };