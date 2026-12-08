import fs from 'fs/promises';
import path from 'path';

const DATA_DIR = './data';

// dossier data 
await fs.mkdir(DATA_DIR, { recursive: true });

// fonction pour le seeding initial
export async function lireJSON(nom) {
  const filePath = path.join(DATA_DIR, `${nom}.json`);
  try {
    const contenu = await fs.readFile(filePath, 'utf-8');
    console.log(`[persistance] ${nom}.json lu`);
    return JSON.parse(contenu);
  } catch {
    console.log(`[persistance] ${nom}.json introuvable, retour null`);
    return null;
  }
}