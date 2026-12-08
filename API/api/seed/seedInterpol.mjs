import { Interpol } from '../models/Interpol.mjs';
import dotenv from 'dotenv';
import fetch from 'node-fetch';
import { HttpsProxyAgent } from 'https-proxy-agent';
dotenv.config();

const INTERPOL_URL_CRIMINELS = 'https://ws-public.interpol.int/notices/v1/red';
const INTERPOL_URL_DISPARUS  = 'https://ws-public.interpol.int/notices/v1/yellow';
const MAX_PAGES = parseInt(process.env.SEED_MAX_PAGES) || 999;

// ─── Proxy ──────────────────────────────────────────────────────
const proxyUrl = process.env.https_proxy || process.env.HTTPS_PROXY ||
                 process.env.http_proxy  || process.env.HTTP_PROXY  || null;
const agent = proxyUrl ? new HttpsProxyAgent(proxyUrl) : null;
if (agent) console.log(`[proxy] Proxy detecte : ${proxyUrl}`);
else       console.log(`[proxy] Aucun proxy detecte, connexion directe`);

// ─── fetch si proxy ───────────────────────────────────────────────
async function fetchAvecProxy(url, timeout = 30000) {
  const options = {
    timeout,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'application/json',
      'Origin': 'https://interpol.api.bund.dev',
      'Referer': 'https://interpol.api.bund.dev/',
    }
  };
  if (agent) options.agent = agent;
  return fetch(url, options);
}

// ─── code pays to nom français ────────────────────────────────────
const cachePays = new Map();
async function codeVersPaysFr(code) {
  if (!code) return null;
  if (cachePays.has(code)) return cachePays.get(code);
  try {
    const res  = await fetchAvecProxy(`https://restcountries.com/v3.1/alpha/${code}`, 10000);
    const data = await res.json();
    const nom  = data?.[0]?.translations?.fra?.common || code;
    cachePays.set(code, nom);
    return nom;
  } catch {
    return code;
  }
}

// ─── fetch détail d'une personne ───────────────────────────────────────────────
async function fetchDetail(url) {
  try {
    const res  = await fetchAvecProxy(url);
    return await res.json();
  } catch {
    return {};
  }
}

// ─── fetch une page ──────────────────────────────────────────────────────────
async function fetchPage(url, page) {
  const fullUrl = `${url}?page=${page}&resultPerPage=20`;
  try {
    const res  = await fetchAvecProxy(fullUrl);
    const text = await res.text();
    if (res.status !== 200) {
      console.error(`[page] Erreur ${res.status} sur la page ${page}`);
      throw new Error(`Status ${res.status}`);
    }
    return JSON.parse(text);
  } catch (err) {
    console.error(`[page] Echec page ${page} : ${err.message}`);
    throw err;
  }
}

// ─── fetch toutes les pages ──────────────────────────────────────────────────
export async function fetchAll(url) {
  let page = 1;
  let notices = [];

  while (page <= MAX_PAGES) {
    const data  = await fetchPage(url, page);
    const batch = data._embedded?.notices || [];

    for (let i = 0; i < batch.length; i++) {
      const detail = await fetchDetail(batch[i]._links.self.href);
      notices.push({ ...batch[i], ...detail });
    }

    console.log(`[fetchAll] Page ${page} traitee — ${notices.length} notices au total`);

    if (!data._links?.next) break;
    page++;
  }

  return notices;
}

// ─── formater une personne ───────────────────────────────────────────────────
export async function formaterPersonne(p, type) {
  const paysCode = p.nationalities?.[0] || p.country_of_birth_id || null;

  const paysAConvertir = [
    paysCode,
    p.country_of_birth_id,
    ...(type === 'disparu' ? (p.countries_likely_to_be_visited || []) : []),
    ...(type === 'criminel' ? [p.arrest_warrants?.[0]?.issuing_country_id || null] : []),
  ];

  const paysConverts = await Promise.all(paysAConvertir.map(codeVersPaysFr));

  const nationalite  = paysConverts[0];
  const paysNaissance = paysConverts[1];
  const paysPassages = type === 'disparu' ? paysConverts.slice(2).filter(Boolean) : [];
  const paysCrime    = type === 'criminel' ? (paysConverts[2] || null) : null;

  const crimes = p.arrest_warrants
    ?.map(w => w.charge)
    .filter(Boolean)
    .join(' | ') || '';

  return {
    prenom:        p.forename || '',
    nom:           p.name     || '',
    dateOfBirth:   p.date_of_birth ? new Date(p.date_of_birth) : null,
    nationalite,
    paysNaissance,
    villeNaissance: p.place_of_birth || null,
    image:         p._links?.thumbnail?.href || null,
    interpolId:    p.entity_id,
    type,
    ...(type === 'criminel' && { crimes, paysCrime }),
    ...(type === 'disparu'  && {
      paysPassages,
      dateEvenement: p.date_of_event ? new Date(p.date_of_event) : null,
      lieuDisparition: p.place || null,
    }),
  };
}

// ─── Seed principal ──────────────────────────────────────────────────────────
export async function seed() {
  console.log('[seed] Recuperation des notices Interpol...');

  const criminelsBruts = await fetchAll(INTERPOL_URL_CRIMINELS);
  const disparusBruts  = await fetchAll(INTERPOL_URL_DISPARUS);

  console.log(`[seed] ${criminelsBruts.length} criminels et ${disparusBruts.length} disparus recuperes`);
  console.log('[seed] Formatage en cours...');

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

  await Interpol.findOneAndUpdate(
    {},
    {
      total:       criminels.length + disparus.length,
      lastRefresh: new Date(),
      criminels,
      disparus,
    },
    { upsert: true, new: true }
  );

  console.log(`[seed] Termine : ${criminels.length} criminels, ${disparus.length} disparus`);
}

export { fetchAvecProxy };