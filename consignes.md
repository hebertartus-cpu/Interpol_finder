## 📋 SAE4 — Résumé par matière

### 🎯 Objectif global
Construire une application **micro-services** (backend Node.js + client Android natif) à partir d'APIs RESTful et sources de données, en mettant l'accent sur la qualité, la sécurité, l'accessibilité et l'impact environnemental.

---

### R4.01 — Architecture logicielle *(Berdjugin)*
**Ce qu'on doit faire :**
- Créer plusieurs **micro-services communicants** en Node.js (framework Express autorisé)
- Chaque service doit être **documenté** et accompagné de **jeux de tests**
- Déposer sur GitLab : le code + un fichier **README Markdown** décrivant l'appli et son déploiement

**Rendu :** Revue de code + soutenance (code déposé la veille)

---

### R4.02 — Qualité de développement *(Mottu)*
**Ce qu'on doit faire :**
- Tester l'application de façon **méthodique et itérative**, en binôme (un développe, l'autre teste, puis on inverse)
- Montrer la **couverture de tests**, la détection de fautes et la non-régression

**Rendu :** Rapport PDF de 5 à 10 pages (hors annexes) + lien GitLab (M. Mottu en Maintainer)
**Deadline : 10 avril 2026 à 19h** sur Madoc R4.02

---

### R4.03 — Qualité et au-delà du relationnel *(Nachouki)*
**Ce qu'on doit faire :**
- Justifier la **qualité des sources de données** (cohérence, redondance)
- Justifier le **choix de modélisation** (relationnel ou non-relationnel)
- Expliquer comment maintenir la cohérence et réduire la redondance

**Rendu :** Inclus dans le rendu final (pas de deadline séparée précisée)

---

### R4.04 — Méthodes d'optimisation *(Quiniou)*
**Ce qu'on doit faire :** *(attentes non encore détaillées dans le document)*

---

### R4.05 — Anglais *(Charriau)*
**Ce qu'on doit faire :**
- Pas de tâche supplémentaire — l'évaluation de **documentation technique écrite** est mutualisée avec le projet

---

### R4.06 — Communication interne *(Cazalas)*
**Ce qu'on doit faire :**
- Préparer un **exposé oral** sur l'organisation du travail d'équipe et la pertinence de la thématique choisie

---

### R4.Real.09 — Management SI / BPMN *(Tamzalit)*
**Ce qu'on doit faire :**
- Modéliser la **logique métier** via des **diagrammes BPMN 2.0**
- Identifier les processus métier liés à l'application

**Rendu :**
- **Diaporama 4 slides max** → mardi 7 avril à 8h sur Madoc
- **Rapport PDF ~10 pages max** → vendredi 10 avril à 18h (tolérance jusqu'au 12 avril 23h)
- **Présentation orale 10 min** en semaine 15

---

### R4.Real.11 — Développement mobile Android *(Remm)*
**Ce qu'on doit faire :**
- Développer le **client Android natif** de l'application
- Ressources sur le GitLab dédié mobile

**Rendu :** Soutenance (3 créneaux prévus en semaine 15)

---

### R4.Real.12 — Automates et Langages *(Attiogbé)*
**Ce qu'on doit faire :**
- Modéliser chaque **micro-service principal** sous forme d'**automates à états** avant de coder
- Utiliser les traces des automates comme **scénarios de tests**
- Éventuellement extraire des **squelettes de code** depuis les automates

**Rendu :** Document PDF synthétique bien structuré (introduction, développement, conclusion), avec identité de l'équipe en première page

---

## 🗂️ Plan d'action

### Phase 1 — Cadrage (Semaine 1–2)
- [x] Former les équipes de 4–5 (même groupe de TD)
- [x] Choisir la thématique et les APIs RESTful à exploiter
- [x] Définir le cahier des charges (fonctionnalités, contraintes)
- [x] Créer le dépôt GitLab et configurer les accès (M. Mottu en Maintainer)
- [x] Identifier les micro-services à développer

### Phase 2 — Analyse & Modélisation (Semaine 2–4)
- [ ] **R4.Real.12** : Modéliser chaque micro-service en automate à états
- [x] **R4.Real.09** : Rédiger les diagrammes BPMN 2.0 des processus métier
- [x] **R4.03** : Analyser la qualité des sources de données, choisir la modélisation BD
- [x] **R4.06** : Préparer l'organisation d'équipe (rôles, méthode agile/itérative)

### Phase 3 — Développement itératif (Semaine 3–10)
- [x] **R4.01** : Coder les micro-services Node.js/Express + documentation Markdown
- [ ] **R4.02** : Tester en binôme à chaque itération, documenter les tests et la couverture
- [x] **R4.Real.12** : Vérifier la conformité du code avec les automates

### Phase 4 — Consolidation & rendus (Semaine 11–14)
- [ ] Finaliser le rapport de tests **R4.02** → **10 avril à 19h**
- [ ] Déposer le rapport + diaporama BPMN **R4.Real.09** → **7 avril (slides) / 10 avril (rapport)**
- [ ] Rédiger le document automates **R4.Real.12**
- [ ] Préparer l'exposé oral **R4.06**
- [ ] Déposer le code + README sur GitLab (veille soutenance)

### Phase 5 — Soutenances (Semaine 15)
- [ ] **R4.01** : Revue de code + présentation projet
- [ ] **R4.Real.09** : Présentation BPMN (10 min)
- [ ] **R4.Real.11** : Soutenance application mobile
- [ ] **R4.Real.12** : Séances de présentation/évaluation automates