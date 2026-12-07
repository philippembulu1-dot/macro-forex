# Plan de travail : tout régler, étape par étape

Créé le 8 déc. 2026 après le diagnostic complet du terminal. Ce fichier sert de consigne à Claude pour les prochaines sessions.

## Règle de fonctionnement

- **Une seule étape à la fois**, dans l'ordre ci-dessous.
- À la fin de chaque étape, Claude envoie un **bilan court** : ce qui marche, ce qui est en échec (source et cause), ce qui reste.
- Claude **attend ton « validé »** avant de passer à l'étape suivante. Si tu dis « refais » ou « change », il corrige la même étape.
- Les règles du projet restent valables : aucun chiffre inventé, date et fraîcheur sur chaque donnée, charte `docs/DESIGN.md`, aucun secret demandé ni affiché, avertissement légal conservé, pas de journal de trading.

## Méthode pour chaque étape

1. **Diagnostic** : lire le code concerné et mesurer le problème avec des chiffres (taille, temps, nombre d'erreurs).
2. **Correction** : modifier seulement ce qui est nécessaire, sans retirer d'élément utilisé par le programme.
3. **Test local** : serveur `site-local`, page ouverte dans le navigateur, console sans erreur, contrôle visuel.
4. **Envoi** : `python scripts/bump_build.py`, un commit clair en français, envoi sur `main`.
5. **Vérification en ligne** : vrai site et prochain passage du robot (un vrai appel réseau depuis GitHub, jamais de supposition).
6. **Bilan** : message court, puis attente de ta validation.

## Les étapes, dans l'ordre

### Étape 1 : économiser les données mobiles
- **Problème** : le site relit `macro.json` (environ 690 Ko) toutes les 5 min, même s'il n'a pas changé. Jusqu'à environ 60 Mo par jour, écran ouvert.
- **Travail** : le robot publie un petit fichier `version` de quelques octets. Le site ne relit le gros fichier que si la version a changé. La relecture s'arrête aussi quand l'onglet est caché.
- **Validé quand** : une relecture sans changement coûte moins de 1 Ko, et les données restent à jour (badge de fraîcheur correct).

### Étape 2 : contrôle automatique avant chaque envoi
- **Problème** : aucun test automatique ; une erreur de syntaxe ou un nom de variable en double peut vider une page sans prévenir.
- **Travail** : un automatisme GitHub qui vérifie à chaque envoi :
  - la syntaxe de `app.js` (Node sur GitHub) et du robot (Python) ;
  - les noms en double dans `app.js` ;
  - l'ouverture des 22 pages sans erreur (audit du vrai site).
  - En cas d'échec, l'alerte arrive sur ton téléphone (ntfy) et par e-mail.
- **Validé quand** : une erreur volontaire de test est bien détectée, puis retirée.

### Étape 3 : découper `app.js` en modules
- **Problème** : 12 700 lignes dans un seul fichier, ce qui rend chaque correction risquée.
- **Travail** : séparer par branche (tableau de bord, macro, banques, marchés, géopolitique, actualités et calendrier, analyses, sources). On le fait **un module par sous-étape**, chacun testé et envoyé seul. Aucun changement visible pour toi.
- **Validé quand** : les 22 pages s'ouvrent comme avant, le contrôle de l'étape 2 passe et le site charge au moins aussi vite.

### Étape 4 : refaire les pages restées à l'ancienne
Dans cet ordre, une page à la fois, selon la charte : Données macro, Mon biais, Confluences, Alertes, Sources et qualité.
- **Validé quand** : chaque page a le même aspect que le reste du terminal et toutes ses données sont datées.

### Étape 5 : défauts connus
- Les alertes de prix sur l'or utilisent aussi le cours PAXG quand le cours direct manque.
- La recherche trouve les sigles (NFCI, CPI, PCE, ISM…).
- Les noms des sources restent dans leur langue d'origine (pas de traduction automatique).
- Les graphiques restants passent à uPlot (`anaChart`).
- **Validé quand** : chaque point est testé sur le site.

### Étape 6 : robot plus régulier
- **Problème** : GitHub saute des passages programmés (exemple : un trou de 1 h 40 le 7 déc.).
- **Travail** : renforcer le relais de relance (robot et analyste IA). Si un passage reste bloqué en file d'attente, une alerte part sur ton téléphone.
- **Validé quand** : 24 h sans trou de plus de 30 min en semaine.

### Étape 7 : confirmations en conditions réelles
- **Fed (mercredi 9 déc., 20 h à Kinshasa)** : le résultat doit s'afficher en quelques secondes dans le calendrier.
- **Alertes Gmail** : un e-mail de test doit arriver.
- **Récapitulatif IA de la séance américaine** : il doit être publié après la clôture.
- **Validé quand** : les trois sont constatés.

## Ce que toi seul peux faire (à tout moment)

- Créer les secrets GitHub `ACLED_EMAIL` et `ACLED_PASSWORD` (conflits ACLED), et `WTO_API_KEY` (commerce mondial).
- Ne jamais me communiquer ces clés dans le chat.

## Ce qui ne sera pas réglé (et pourquoi)

| Source | Raison |
|---|---|
| AIE, OPEP (rapports), LBMA | données payantes ou protégées : pas de contournement |
| PMI services du Japon et de la Suisse | aucune source gratuite |
| NGA, BCE, OPEP (pannes passagères) | pannes de leurs sites : le robot réessaie seul à chaque passage |
