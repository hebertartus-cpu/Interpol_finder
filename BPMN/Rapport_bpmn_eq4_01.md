# RAPPORT BPMN

- [RAPPORT BPMN](#rapport-bpmn)
    - [Equipe 4-01](#equipe-4-01)
  - [Présentation de l'API](#présentation-de-lapi)
  - [Microservice recherche](#microservice-recherche)
      - [BPMN Recherche](#bpmn-recherche)
  - [Microservice signalements](#microservice-signalements)
      - [BPMN Ajout signalement](#bpmn-ajout-signalement)
      - [BPMN Consulter signalements](#bpmn-consulter-signalements)
      - [BPMN Supprimer signalement](#bpmn-supprimer-signalement)
  - [Microservice clefs api](#microservice-clefs-api)
      - [BPMN Création clef api](#bpmn-création-clef-api)
      - [BPMN Suppression clef api](#bpmn-suppression-clef-api)
      - [BPMN Liste clefs api](#bpmn-liste-clefs-api)
      - [BPMN Purge clefs api](#bpmn-purge-clefs-api)

### Equipe 4-01

 - BLANCHET Alex
 - COZIC Martin
 - GLOANNEC Paul
 - HEBERT Artus
 - JOLY Alexis

## Présentation de l'API

L’API est composée de trois microservices :

- Un microservice de recherches de notice rouge d’INTERPOL (criminels).
- Un microservice permettant de signaler la présence d’une personne recherchée par une notice jaune INTERPOL (personnes disparues) à un lieu et un moment donné.
- Un microservice de gestion des clefs d'accès à l’API.

## Microservice recherche

#### BPMN Recherche

![BPMN recherche affinée](./svg/notices_rouges.svg)

Gestion de la recherche de notice rouge selon la requête et traitement des potentielles erreurs.

### Justification :

Ce processus modélise la logique métier de recherche d’une notice rouge INTERPOL. Il commence par la réception d’une requête utilisateur, puis vérifie la validité des paramètres, puis si la notice existe. En cas d’erreur, un message approprié est retourné. Sinon, la requête est traitée avant d’être renvoyée à l’utilisateur.


---

## Microservice signalements

#### BPMN Ajout signalement

![BPMN Ajout signalement](./svg/ajout_signalement.svg)

Gestion du signalement d'une personne par un témoin, et maintien de la base de données locale des notices jaunes à jour.

### Justification :

Ce processus décrit la logique métier d’ajout d’un signalement par un témoin. Il inclut la vérification de l’existence de la notice jaune dans la base locale, la mise à jour si nécessaire, et l’enregistrement du signalement.

---
#### BPMN Consulter signalements

![BPMN Consulter signalements](./svg/consulter_signalements.svg)

Gestion des requêtes de consultation de la base de données des signalements selon les autorisations de l'utilisateur et la précision ou non d'un identifiant INTERPOL dans la requête.

### Justification :

Ce processus gère la consultation des signalements en fonction des droits de l’utilisateur. Un administrateur peut consulter tous les signalements, avec ou sans filtre par identifiant INTERPOL.


---
#### BPMN Supprimer signalement

![BPMN Supprimer signalment](./svg/suppression_signalement.svg)

Gestion du processus de suppression de signalement avec possibilité d'annuler la suppression.

### Justification :

Ce processus permet de supprimer un signalement en toute sécurité : après confirmation initiale, la suppression est différée de 24h pour permettre une annulation si nécessaire, réduisant ainsi les risques d’erreur.

---

## Microservice clefs api

#### BPMN Création clef api

![BPMN Création clef api](./svg/creation_clef_api.svg)

Gestion du processus de génération et d'enregistrement d'une nouvelle clef API.

### Justification :

Ce processus modélise la génération d’une nouvelle clef API, avec vérification des droits de l’utilisateur et enregistrement en base de données. Ensuite la clef est générée puis est donnée à l’utilisateur.

---
#### BPMN Suppression clef api

![BPMN Suppression clef api](./svg/suppression_clef_api.svg)

Gestion de la suppression d'une clef API.

### Justification :

Ce processus gère la suppression d’une clef API, avec vérification de l’existence de la clef et la vérification des droits de l'utilisateur, ces deux points doivent être validés avant de pouvoir supprimer la clef. Une notification est envoyée pour confirmation.


---
#### BPMN Liste clefs api

![BPMN Liste clefs api](./svg/liste_clefs_api.svg)

Gestion d'une requête de consultation des clefs API actives selon les autorisations de l'utilisateur.

### Justification :

Ce processus permet à un administrateur de lister les clefs API actives, avec vérification des droits.

---
#### BPMN Purge clefs api

![BPMN Purge clefs api](./svg/purge_clefs_api.svg)

Processus de maintenance des clefs API, suppression des clefs inactives depuis plus de 6 mois.

### Justification :

Ce processus automatise la suppression des clefs inactives depuis plus de 6 mois, avec notification à l’administrateur.