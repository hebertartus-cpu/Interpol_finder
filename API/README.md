# README - Batterie de commandes cURL

Ce fichier fournit une palanquee de commandes cURL pour tester toutes les routes exposees via le proxy.

## 1) Demarrage rapide

Après le clone du projet, dans n'importe quel terminal, a la racine du projet (le dossier API):

```
npm i
npm run start-db
```

Dans des terminaux separes:

```
npm run start-clefs
npm run start-recherche
npm run start-signalements
npm run start-proxy
```

Le proxy ecoute par defaut sur http://localhost:8080

## 2) Variables utiles

Copie/colle ces variables dans ton terminal:

```
export BASE_URL="http://localhost:8080"
export API_KEY_ADMIN="admin"
export API_KEY_USER="normal"
export INTERPOL_ID="2026/20268"
export INTERPOL_ID_2="2026/19893"
```

## 3) Sanity checks

```
curl -i "$BASE_URL/ping"
curl -i "$BASE_URL/doc"
```

## 4) Routes Clefs (proxy -> /api/clefs)

### Lister les clefs (admin requis)

```
curl -i -X GET "$BASE_URL/api/clefs/lister" \
  -H "X-API-Key: $API_KEY_ADMIN"
  ```

### Echec lister sans clef

```
curl -i -X GET "$BASE_URL/api/clefs/lister"
```

### Creer une clef (admin requis)

```
curl -i -X POST "$BASE_URL/api/clefs/creer" \
  -H "X-API-Key: $API_KEY_ADMIN"
```

### Echec creer avec clef non admin

```
curl -i -X POST "$BASE_URL/api/clefs/creer" \
  -H "X-API-Key: $API_KEY_USER"
```

### Valider une clef

```
curl -i -X POST "$BASE_URL/api/clefs/validate" \
  -H "Content-Type: application/json" \
  -d '{"key":"admin"}'
```

### Echec validation clef invalide

```
curl -i -X POST "$BASE_URL/api/clefs/validate" \
  -H "Content-Type: application/json" \
  -d '{"key":"clef-invalide"}'
```

### Purger les clefs inactives (admin requis)

```
curl -i -X DELETE "$BASE_URL/api/clefs/purger" \
  -H "X-API-Key: $API_KEY_ADMIN"
```

### Supprimer une clef par id (admin requis)

1) Liste les clefs:

```
curl -s -X GET "$BASE_URL/api/clefs/lister" \
  -H "X-API-Key: $API_KEY_ADMIN"
```

2) Remplace KEY_ID puis supprime:

```
curl -i -X DELETE "$BASE_URL/api/clefs/supprimer/KEY_ID" \
  -H "X-API-Key: $API_KEY_ADMIN"
```

## 5) Routes Recherche (proxy -> /api/trouve)

### Test service recherche

```
curl -i -X GET "$BASE_URL/api/trouve/test"
```

### Lister toutes les personnes

```
curl -i -X GET "$BASE_URL/api/trouve/personnes"
```

### Chercher une personne par ID

```
curl -i -X GET "$BASE_URL/api/trouve/personne/$INTERPOL_ID"
```

### Echec personne inexistante

```
curl -i -X GET "$BASE_URL/api/trouve/personne/does-not-exist"
```

### Rouge: action sans parametre

```
curl -i -X GET "$BASE_URL/api/trouve/rouge/aleatoire"
curl -i -X GET "$BASE_URL/api/trouve/rouge/mechantpaschezlui"
```

### Rouge: actions avec parametre

```
curl -i -X GET "$BASE_URL/api/trouve/rouge/paysdecrime/france"
curl -i -X GET "$BASE_URL/api/trouve/rouge/insulte/$INTERPOL_ID"
curl -i -X GET "$BASE_URL/api/trouve/rouge/naissanceproche/12-03-1995"
curl -i -X GET "$BASE_URL/api/trouve/rouge/naissanceprochegeo/nantes"
curl -i -X GET "$BASE_URL/api/trouve/rouge/crimeportesur/vol"
curl -i -X GET "$BASE_URL/api/trouve/rouge/visage/paysnaissance/france"
curl -i -X GET "$BASE_URL/api/trouve/rouge/visage/payscrime/france"
```

### Jaune: action sans parametre

```
curl -i -X GET "$BASE_URL/api/trouve/jaune/aleatoire"
```

### Jaune: actions avec parametre

```
curl -i -X GET "$BASE_URL/api/trouve/jaune/disparuproche/12-03-2018"
curl -i -X GET "$BASE_URL/api/trouve/jaune/disparuprochegeo/nantes"
curl -i -X GET "$BASE_URL/api/trouve/jaune/peutetrealler/france"
```

### Jaune: ajouter un pays potentiellement visite

```
curl -i -X POST "$BASE_URL/api/trouve/jaune/estaller/$INTERPOL_ID" \
  -H "Content-Type: application/json" \
  -d '{"pays":"France"}'
```

### Echec Jaune format payload

```
curl -i -X POST "$BASE_URL/api/trouve/jaune/estaller/$INTERPOL_ID" \
  -H "Content-Type: application/json" \
  -d '{"pays":123}'
```

## 6) Routes Signalement (proxy -> /api/signalement)

### Lister tous les signalements (clef requise)

```
curl -i -X GET "$BASE_URL/api/signalement/consulter" \
  -H "X-API-Key: $API_KEY_ADMIN"
```

### Echec lister sans clef

```
curl -i -X GET "$BASE_URL/api/signalement/consulter"
```

### Lister les signalements d'une personne disparue

```
curl -i -X GET "$BASE_URL/api/signalement/consulter/$INTERPOL_ID" \
  -H "X-API-Key: $API_KEY_ADMIN"
```

### Ajouter un signalement (pas de clef, mais limite de debit)

```
curl -i -X POST "$BASE_URL/api/signalement/ajouter/$INTERPOL_ID" \
  -H "Content-Type: application/json" \
  -d '{"dateSignalement":"2026-03-26T10:00:00.000Z","coordonnees":"47.2184,-1.5536","image":"https://picsum.photos/seed/test/400/300"}'
```

### Ajouter un signalement sans image (valide)

```
curl -i -X POST "$BASE_URL/api/signalement/ajouter/$INTERPOL_ID_2" \
  -H "Content-Type: application/json" \
  -d '{"dateSignalement":"2026-03-26T10:10:00.000Z","coordonnees":"48.8566,2.3522"}'
```

### Echec ajout: date invalide

```
curl -i -X POST "$BASE_URL/api/signalement/ajouter/$INTERPOL_ID" \
  -H "Content-Type: application/json" \
  -d '{"dateSignalement":"pas-une-date","coordonnees":"47.2184,-1.5536"}'
```

### Echec ajout: coordonnees invalides

```
curl -i -X POST "$BASE_URL/api/signalement/ajouter/$INTERPOL_ID" \
  -H "Content-Type: application/json" \
  -d '{"dateSignalement":"2026-03-26T10:00:00.000Z","coordonnees":"999,999"}'
```

### Echec ajout: champs manquants

```
curl -i -X POST "$BASE_URL/api/signalement/ajouter/$INTERPOL_ID" \
  -H "Content-Type: application/json" \
  -d '{"coordonnees":"47.2184,-1.5536"}'
```

### Clore les signalements d'une personne (clef requise)

```
curl -i -X DELETE "$BASE_URL/api/signalement/clore/$INTERPOL_ID" \
  -H "X-API-Key: $API_KEY_ADMIN"
```

### Declore les signalements d'une personne (clef requise)

```
curl -i -X PUT "$BASE_URL/api/signalement/declore/$INTERPOL_ID" \
  -H "X-API-Key: $API_KEY_ADMIN"
```

### Echec clore avec clef invalide

```
curl -i -X DELETE "$BASE_URL/api/signalement/clore/$INTERPOL_ID" \
  -H "X-API-Key: invalid"
```

## 7) Test du rate limit sur ajout signalement

La route POST /api/signalement/ajouter/:interpolId accepte 10 requetes/heure/IP.

```
for i in $(seq 1 12); do
  echo "Tentative $i"
  curl -s -o /dev/null -w "HTTP %{http_code}\n" \
    -X POST "$BASE_URL/api/signalement/ajouter/$INTERPOL_ID" \
    -H "Content-Type: application/json" \
    -d '{"dateSignalement":"2026-03-26T11:00:00.000Z","coordonnees":"47.2184,-1.5536"}'
done
```

Attendu: les premieres passent, puis HTTP 429.
