import swaggerAutogen from 'swagger-autogen';

const doc = {
    info: {
        title: "API SAE Interpol",
        description: `
## Architecture Microservices (SAE 2.03)
Cette API agit comme un **Proxy Central (Gateway)**. Elle redirige les flux vers trois microservices spécialisés :

---

### Recherche Affinée — \`/api/trouve\`
Parcourt efficacement les notices Interpol (Rouges et Jaunes) pour extraire des statistiques et des comparaisons avancées.

**Notices Rouges (Criminels) :**
- Recherche aléatoire, par pays de crime, par mot-clé dans la description
- Recherche par date de naissance ou ville de naissance (proximité géographique)
- Récupération des visages par pays de naissance ou pays de crime
- Liste des criminels ayant agi hors de leur pays d'origine

**Notices Jaunes (Disparus) :**
- Recherche par date de disparition ou ville (proximité géographique)
- Liste des pays potentiellement visités
- Ajout d'un pays visité (\`POST\`)

---

### Signalement Notices Jaunes — \`/api/signalement\`
Permet de signaler la présence d'une personne disparue à un lieu et une date précis.

- **Ajout** : coordonnées GPS obligatoires, photo optionnelle
- **Consultation** : liste des signalements ou par ID Interpol (\`Clef requise\`)
- **Clore** : suppression différée des signalements (202 — délai d'une heure) (\`Clef requise\`)
- **Déclore** : annulation de la suppression si la personne est re-disparue (\`Clef requise\`)

---

### Gestion des Clefs API — \`/api/clefs\`
Microservice d'administration gérant les accès à l'API. **Réservé aux administrateurs.**

- **Créer** : génère une nouvelle clef API aléatoire (\`Admin requis\`)
- **Lister** : retourne toutes les clefs avec date de création et dernière utilisation (\`Admin requis\`)
- **Supprimer** : supprime une clef par son ID (\`Admin requis\`)
- **Purger** : supprime toutes les clefs non utilisées depuis plus de 6 mois (\`Admin requis\`)

---

### Sécurité
L'authentification se fait via le header \`x-api-key\`.

| Code | Signification |
|------|--------------|
| **401** | Clé absente ou invalide |
| **403** | Droits insuffisants (Admin requis) |
| **404** | ID Interpol introuvable |
| **400** | Paramètre invalide (pays, date, ville...) |
| **422** | Données incomplètes (coordonnées GPS obligatoires) |
| **202** | Demande de suppression prise en compte (délai d'1h) |
        `,
    },
    host: "172.21.180.254:8080", // IP de la vm
    basePath: "/api",
    schemes: ["http"],
}

const outputFile = "./swagger.json";

// Ajout des fichiers de routes pour que swagger puisse les lire
const endpointsFiles = [
    './api/route.mjs'
];

swaggerAutogen()(outputFile, endpointsFiles, doc);