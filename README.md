# 🚨 API Interpol — Recherche affinée et signalements

API REST en **microservices** qui s'appuie sur les données d'Interpol (notices rouges et jaunes) et y ajoute de nouvelles routes : recherches croisées, signalements de personnes disparues et gestion de clefs d'accès.

> Projet universitaire.
> Auteurs : Artus Hébert, Martin Cozic, Alexy Joly, Alex Blanchet 

---

## 📖 Présentation

Interpol publie des notices : les **notices rouges** (personnes recherchées) et les **notices jaunes** (personnes disparues). Notre API les exploite pour proposer des fonctionnalités absentes de l'API d'origine :

- **parcourir et comparer** efficacement les notices (par pays, date, ville, mot-clé, visage…) ;
- **signaler** la présence d'une personne portée disparue, à une date et à un lieu précis, et consulter les signalements ;
- **gérer des clefs d'API** pour protéger l'accès aux routes sensibles.

## 🧱 Architecture

Un **proxy** reçoit toutes les requêtes et les redirige vers le bon microservice.

```mermaid
graph TD;
    client[Client] --> proxy[Proxy<br>:8080]
    proxy -->|/api/trouve| recherche[Recherche affinée]
    proxy -->|/api/signalement| signalements[Signalements]
    proxy -->|/api/clefs| clefs[Clefs API]
    recherche --- db[(Base de données)]
    signalements --- db
    clefs --- db
```

| Microservice | Préfixe de routes | Rôle |
|--------------|-------------------|------|
| **Proxy** | — | Point d'entrée unique de l'API (port `8080` par défaut) |
| **Recherche affinée** | `/api/trouve` | Parcourir et comparer les notices rouges et jaunes |
| **Signalements** | `/api/signalement` | Signaler et consulter les apparitions de personnes disparues (notices jaunes) |
| **Clefs API** | `/api/clefs` | Créer, lister et supprimer les clefs d'accès (réservé à l'administrateur) |


## API utilisées

### interpol: 

https://ws-public.interpol.int/notices/v1/red

https://interpol.api.bund.dev

### API pour erreures:

https://pasfutefute.fr/api/quotes/random

## 🚀 Démarrage rapide

Après avoir cloné le projet, depuis la racine (le dossier `API`) :

```bash
npm i
npm run start-db
```

Puis, **dans des terminaux séparés** :

```bash
npm run start-clefs
npm run start-recherche
npm run start-signalements
npm run start-proxy
```

Le proxy écoute sur <http://localhost:8080>. Vérification :

```bash
curl -i http://localhost:8080/ping
curl -i http://localhost:8080/doc
```

## 🔐 Authentification

Les routes marquées 🔑 exigent une clef d'API, envoyée dans l'en-tête `X-API-Key`. Les routes marquées 👑 exigent une clef **administrateur**.

```bash
curl -i -H "X-API-Key: <votre-clef>" http://localhost:8080/api/signalement/consulter
```

Pour les tests en local, deux clefs sont utilisées : `admin` (administrateur) et `normal` (utilisateur).

## 🧭 Routes

### Recherche affinée — `/api/trouve`

| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/api/trouve/test` | Test du service |
| GET | `/api/trouve/personnes` | Liste de toutes les personnes |
| GET | `/api/trouve/personne/{interpolId}` | Une personne par son identifiant Interpol |

**Notices rouges** (`/api/trouve/rouge`)

| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/aleatoire` | Une personne aléatoire de la liste rouge |
| GET | `/paysdecrime/{pays}` | Crimes commis dans un pays (nom en français), avec identifiant et lien vers les personnes concernées |
| GET | `/insulte/{interpolId}` | Prénom et nom du criminel suivis d'une insulte |
| GET | `/naissanceproche/{date}` | Criminels nés le plus près d'une date (format `JJ-MM-AAAA`) |
| GET | `/naissanceprochegeo/{ville}` | Criminels nés le plus près d'une ville, avec la distance |
| GET | `/crimeportesur/{mot}` | Crimes dont la description contient un mot (toutes langues), avec les personnes concernées |
| GET | `/visage/paysnaissance/{pays}` | Visages des criminels nés dans un pays |
| GET | `/visage/payscrime/{pays}` | Visages des criminels ayant agi dans un pays |
| GET | `/mechantpaschezlui` | Criminels ayant agi hors de leur pays d'origine |

**Notices jaunes** (`/api/trouve/jaune`)

| Méthode | Route | Description |
|---------|-------|-------------|
| GET | `/aleatoire` | Une personne disparue aléatoire |
| GET | `/disparuproche/{date}` | Disparus les plus proches d'une date (`JJ-MM-AAAA`) |
| GET | `/disparuprochegeo/{ville}` | Disparus les plus proches d'une ville, avec la distance |
| GET | `/peutetrealler/{pays}` | Disparus ayant pu passer par un pays |
| POST | `/estaller/{interpolId}` | Ajoute un pays à la liste des pays visités par une personne. Corps : `{"pays": "France"}` |

### Signalements — `/api/signalement`

| Méthode | Route | Accès | Description |
|---------|-------|-------|-------------|
| GET | `/consulter` | 🔑 | Tous les signalements, du plus récent au plus ancien |
| GET | `/consulter/{interpolId}` | 🔑 | Signalements d'une personne disparue |
| POST | `/ajouter/{interpolId}` | public | Signale une personne vue. Corps : date, coordonnées GPS et, si possible, une photo |
| DELETE | `/clore/{interpolId}` | 🔑 | Personne retrouvée : programme la suppression de ses signalements |
| PUT | `/declore/{interpolId}` | 🔑 | Annule cette suppression programmée |

Exemple de signalement :

```bash
curl -i -X POST "http://localhost:8080/api/signalement/ajouter/2026/20268" \
  -H "Content-Type: application/json" \
  -d '{"dateSignalement":"2026-03-26T10:00:00.000Z","coordonnees":"47.2184,-1.5536","image":"https://picsum.photos/seed/test/400/300"}'
```

> ⏱️ L'ajout de signalement est limité à **10 requêtes par heure et par adresse IP** (au-delà : `429`).

### Clefs API — `/api/clefs`

| Méthode | Route | Accès | Description |
|---------|-------|-------|-------------|
| POST | `/creer` | 👑 | Génère une nouvelle clef aléatoire |
| GET | `/lister` | 👑 | Liste les clefs, avec leur date de création et de dernière utilisation |
| DELETE | `/supprimer/{keyId}` | 👑 | Supprime une clef |
| DELETE | `/purger` | 👑 | Supprime les clefs inutilisées depuis plus de six mois |
| POST | `/validate` | — | Vérifie la validité d'une clef. Corps : `{"key": "..."}` |

## 📋 Codes de réponse

| Code | Signification | Corps JSON (exemple) |
|------|---------------|----------------------|
| `200` | Succès | le contenu demandé |
| `201` | Objet créé | `{"success": "Objet correctement créé"}` |
| `202` | Demande prise en compte | `{"success": "demande prise en compte"}` |
| `400` | Paramètre invalide (date, pays, ville…) | `{"error": "Format de date invalide. Attendu: JJ-MM-AAAA"}` |
| `401` | Clef absente ou invalide | `{"error": "Clé API absente ou non valide."}` |
| `403` | Droits administrateur requis | `{"error": "Accès refusé. Droits administrateur requis."}` |
| `404` | Identifiant introuvable | `{"error": "Aucun criminel trouvé avec l'ID xyz"}` |
| `422` | Données manquantes ou invalides | `{"error": "Coordonnées GPS obligatoires pour le signalement."}` |
| `429` | Trop de requêtes | — |

## 🧪 Tester l'API

La batterie complète de commandes cURL (une par route, avec les cas d'échec) est disponible dans [`docs/commandes-curl.md`](docs/commandes-curl.md).

Variables utiles pour les copier-coller :

```bash
export BASE_URL="http://localhost:8080"
export API_KEY_ADMIN="admin"
export API_KEY_USER="normal"
export INTERPOL_ID="2026/20268"
```

## 📎 Ressources

- 📁 Google Drive de l'équipe : _lien à ajouter_

## 👥 Auteurs

Artus Hébert, Martin Cozic, Alexy Joly, Alex Blanchet

# eq_4_01_COZIC-Martin_JOLY-Alexis_BLANCHET-Alex_GLOANNEC-Paul_HEBERT-Artus

lien dossier google drive : [ici](https://drive.google.com/drive/folders/1SKoN1Y08bVdI9NerJqvgAP7UclwW52e4?usp=drive_link)

