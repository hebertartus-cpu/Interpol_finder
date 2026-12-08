# Recap des tests

## 0. Mutation testing (demarrage rapide)


### Commande a lancer
- Depuis la racine du projet:

```bash
npm i
npm run test:mutation:...
```

### Où lire le resultat
- Rapport HTML: [reports/mutation/mutation.html](reports/mutation/mutation.html)
- Etat actuel: score mutation controllers a 100%
- Etat actuel: score mutation modeles a 100%

## 1. DAO
s
### Couvert
- signalementDAO via [api/test/daoSignalement.test.mjs](api/test/daoSignalement.test.mjs)
  - findAll (collection vide, collection avec donnees)
  - create
  - findById (id existant, id inexistant)
  - delete (suppression existante, suppression inexistante)
- interpolDAO via [api/test/daoInterpol.test.mjs](api/test/daoInterpol.test.mjs)
  - findAll
  - upsert (creation puis mise a jour)
  - findPersonneById (criminel, disparu, introuvable)
  - searchByNom (criminel, disparu, introuvable)
  - deleteAll
  - findCriminelAleatoire
  - ajouterPaysVisite
  - findPaysDeCrime (cas nominal + erreur)
  - findNaissanceProche (cas nominal + erreur)
  - findCrimePorteSur (cas nominal + erreur)
  - findDisparuProche (cas nominal + erreur)
  - findPeutEtreAlle (cas nominal + erreur)
  - insulteCriminel (cas nominal + erreur)
  - findNaissanceProcheGeo (cas nominal + erreur)

### Partiellement couvert
- cleAPIDAO via [api/test/daoCleAPI.test.mjs](api/test/daoCleAPI.test.mjs)
  - Fichier de test present, mais sans cas de test executes actuellement (structure a completer).

## 2. Controller

### Couvert
- clefAPIController via [api/test/controllerClefAPI.test.mjs](api/test/controllerClefAPI.test.mjs)
  - Structure exportee (presence des methodes)
  - Delegation vers DAO: findAll, create, delete, purge, validate
  - Propagation des erreurs DAO
- interpolController via [api/test/controllerInterpol.test.mjs](api/test/controllerInterpol.test.mjs)
  - Structure exportee
  - Delegation: findAll, findPersonneById, ajouterPaysVisite
  - Routage dispatchRouge (toutes actions + action inconnue)
  - Routage dispatchJaune (toutes actions + action inconnue)
- signalementController via [api/test/controllerSignalement.test.mjs](api/test/controllerSignalement.test.mjs)
  - Structure exportee
  - consulter (avec/sans interpolId)
  - create (normalisation de interpolId)
  - delete (planification differee, anti-doublon)
  - declore (annulation et cas non planifie)
  - Execution du callback differe et liberation de l etat interne
  - Tests renforces anti-mutants (optional chaining, calcul de date, branche catch/log, garde unref)

## 3. Model

### Couvert
- Tests model dedies via [api/test/model.test.mjs](api/test/model.test.mjs)
  - CleAPI
    - key required
    - default isAdmin et creationDate
    - contrainte unique declaree dans le schema
    - verification du type lastUse (Date)
  - Interpol
    - nom required dans les sous-documents
    - enum type (criminel/disparu)
    - type obligatoire
    - default lastRefresh
    - contrat de schema sur les types des champs personne
    - verification tableau string pour paysPassages
    - default prenom a null
    - type Number pour total
  - Signalement
    - coordonnees required
    - default image et dateSignalement
    - type String pour interpolId

### Observation
- Les models restent verifies indirectement par les tests DAO (operations Mongoose sur les collections).
- Les tests modeles sont sans dependance a mongodb-memory-server pour eviter les erreurs de distro Linux non supportee.
- Mutation testing modeles: 100.00% (44 tues, 0 survivant).
