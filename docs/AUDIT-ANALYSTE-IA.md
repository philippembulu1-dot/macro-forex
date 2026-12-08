# Audit de l'analyste IA — 8 déc. 2026

Mission : faire de l'analyste IA un vrai analyste macro (narratif, pricing, transmission, mise à jour continue).
Ce document est l'audit. **Aucun code n'a été modifié.** Les propositions sont en fin de document : à valider avant tout travail.

---

## 1. Fonctionnement actuel

| Élément | Aujourd'hui |
|---|---|
| Programme | `scripts/ai_analyst.py` (989 lignes), workflow `ai-analyst.yml` toutes les heures + relais |
| Modèle | Gemini, offre gratuite (`ai/config.json`) : modèles « rapides » et « forts », repli automatique. Claude possible si un secret `ANTHROPIC_API_KEY` existe (payant). |
| Limite | 24 appels à l'IA par jour, pause de 3 h si quota atteint |
| Données lues | `data/macro.json` (robot), `data/reactions.json` |
| Résultat | `data/ai-analyst.json`, affiché par `src/parts/09-publications-ia.js` |

**Quatre tâches produites :**
1. **Débriefing du matin** (jusqu'à 4 par jour) : 5 lignes, situation, chaîne de causes, scénario central et alternatif, 4 sections, catalyseurs, biais or / dollar / euro.
2. **Récap de chaque séance** (Asie, Europe, États-Unis).
3. **Lecture des publications sorties** : réel contre prévu, impact dollar / euro / or.
4. **Trois scénarios avant chaque grosse annonce** (au-dessus, conforme, en dessous).

Il prépare aussi le contexte de l'agent de discussion (`data/ai-context.json`).

**Points solides, à garder :**
- Contrôle anti-invention : un chiffre absent des données est détecté et la réponse est refusée.
- Réponse en JSON imposé.
- Jamais de consigne d'achat ou de vente.
- Fait et interprétation séparés.
- Une panne de l'IA ne touche jamais les données du site.

---

## 2. Écarts avec la mission

### A. Pas de mémoire : le narratif ne peut pas être suivi (§2 et §9 de la mission)
Chaque débriefing repart de zéro : l'IA ne reçoit **ni le narratif précédent ni son biais précédent**. Il n'existe aucun historique des changements de narratif. Elle ne peut donc pas dire « ce qui a changé », ni distinguer un simple changement de sentiment d'un vrai changement de régime.

### B. Le pricing est déjà collecté mais l'IA ne le reçoit pas (§4)
- Le robot récolte les **probabilités de taux des 8 banques centrales**, réunion par réunion, avec leur historique (`cbprob`, Central Bank Watch, calculées à partir des contrats à terme). Exemple au 8 déc. : Fed, réunion du 9 déc., hausse de 25 pb à 98 %. L'IA n'en voit rien : elle ne reçoit que Kalshi pour la Fed.
- Les contrats à terme sur les fed funds (`zq`) ne lui sont pas transmis non plus.
- L'écart du pricing avec la semaine précédente est calculable avec les données déjà présentes, mais il n'est pas calculé.

### C. Données utiles collectées mais non transmises à l'IA
- **Taux** : taux réel 10 ans (DFII10), inflation anticipée (T10YIE, 5y5y), taux US 2 ans (DGS2).
- **Conditions financières** : NFCI, spreads de crédit high yield.
- **Or** : flux des ETF (GLD, World Gold Council), achats d'or des banques centrales, COT détaillé (gestionnaires, banques), volatilité GVZ.
- **Activité** : PMI (S&P Global, ISM), surprises économiques (`surprises.json`), mémoire des réactions du marché (`reactions.json`).
- **Moteur de drivers du terminal** (`drv_engine`) : thème dominant, thèmes émergents, journal des changements. C'est déjà un début de narratif mesuré.
- **Banques centrales** : projections et dots de la Fed et de la BCE, discours (`fedspeak`, `officials`).

### D. Formats absents
- Pas de rapport **hebdomadaire**.
- Pas de fiche par instrument : seuls or, dollar et euro, alors que la mission en demande 14.
- Pas de module or approfondi : il faudrait expliquer quel mécanisme domine, pas seulement donner une direction.
- En géopolitique, pas de distinction entre fait confirmé, déclaration, hypothèse et rumeur.
- Les scénarios existent pour les publications, pas pour les grands événements. Ils n'ont ni confirmations ni conditions d'invalidation.
- Pas de séparation entre le contexte hebdomadaire, le biais du jour et les catalyseurs intraday (M15–H4).

### E. Date et fraîcheur
Les prix sont datés, mais pas tous les éléments du contexte (Kalshi, par exemple). Rien n'oblige aujourd'hui l'IA à écrire « Donnée non disponible ».

### F. Limites techniques réelles
- **Gemini gratuit** : erreurs 503 fréquentes (dernière le 8 déc. au matin) et quota journalier. Un rapport hebdomadaire complet demande 3 à 5 appels du modèle « fort » : c'est faisable dans la limite de 24 par jour.
- **Données inaccessibles gratuitement** :
  - CME FedWatch (remplacé par Central Bank Watch et les contrats ZQ, déjà en place) ;
  - Bloomberg ;
  - Reuters, dont on n'a que les titres ;
  - flux quotidiens des ETF or (seulement GLD, plus le World Gold Council chaque mois).
- **Révisions des publications** : non suivies de façon fiable. Le rapport les affichera « non disponible » quand elles manquent.

---

## 3. Propositions (par étapes, chacune testable et validée par toi)

**P1. Contexte enrichi, daté et marqué** (aucun appel IA en plus)
- Ajouter au contexte de l'IA :
  - pricing des 8 banques centrales : prochaine réunion, chemin de taux, écart avec il y a 1 semaine ;
  - contrats ZQ ;
  - taux réels, taux à 2 ans, inflation anticipée, NFCI, high yield ;
  - bloc or : ETF, banques centrales, COT détaillé, GVZ ;
  - PMI, surprises économiques, moteur de drivers.
- Chaque ligne porte une source, une date et un état : *temps réel*, *différé* ou *dernière observation*.
- Toute donnée absente est écrite « Donnée non disponible ».

**P2. Mémoire du narratif** (nouveau fichier `data/ai-narrative.json`)
- Contenu :
  - narratif dominant ;
  - narratif précédent ;
  - ce qui l'a fait changer ;
  - ce qui le renforce ou le fragilise ;
  - ce que le marché surveille.
- Biais par instrument, avec un état : *conservé*, *renforcé*, *réduit* ou *invalidé*, et sa raison.
- **Historique en ajout seulement** : c'est le script qui ajoute les entrées datées. L'IA ne peut jamais réécrire le passé.
- Chaque changement est classé :
  - sentiment ;
  - correction technique ;
  - anticipations monétaires ;
  - changement de régime, seulement si plusieurs preuves concordent.

**P3. Veille hebdomadaire institutionnelle** (les 15 parties de la mission)
- Écrite le dimanche soir avec le modèle « fort ».
- Puis une **mise à jour datée** après chaque événement majeur (CPI, NFP, décision de banque centrale, choc géopolitique), qui dit ce qui change par rapport au rapport.

**P4. Fiches par instrument**
- 14 instruments, avec les 10 points de la mission.
- Le biais fondamental est séparé de la direction du prix.
- Trois horizons : contexte de la semaine, biais du jour, catalyseurs intraday pour le M15–H4, avec confirmations et invalidations.

**P5. Module or approfondi**
- Mécanismes de transmission : dollar, taux réels, Fed, inflation, pétrole, géopolitique, banques centrales, ETF, COT.
- Il dit **quel mécanisme domine** et pourquoi.
- Il ne conclut jamais « géopolitique, donc l'or monte ».

**P6. Géopolitique structurée**
- Chaque fait reçoit un statut :
  - *confirmé* : source officielle ou au moins deux agences ;
  - *déclaration* ;
  - *hypothèse* ;
  - *rumeur*.
- Pour chacun, la chaîne de transmission : énergie → inflation → banques centrales → devises, or, obligations.

**P7. Scénarios d'événements majeurs**
- Trois scénarios : conditions, actifs, mécanisme, confirmations, invalidation.
- Aucune probabilité inventée : seules celles du pricing ou des marchés de prédiction, avec leur source.

**P8. Affichage**
- Une page « Analyste » selon la charte : narratif et son historique, veille hebdomadaire, fiches par instrument.
- Les parties actuelles restent.

**Contrôles à chaque étape**
- Essai sans IA (`AI_MOCK=1`).
- Contrôle anti-invention étendu aux nouvelles parties.
- Contrôle automatique des pages.
- Aucune donnée fictive.

**Ordre conseillé :** P1 puis P2 en premier. Ce sont les fondations : sans données de pricing ni mémoire, les autres parties seraient creuses. Ensuite P3 à P5, puis P6 à P8.
