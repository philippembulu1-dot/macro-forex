# Plan de travail : tout régler, étape par étape

Créé le 8 déc. 2026 après le diagnostic complet du terminal, puis revu après un second passage page par page, onglet par onglet, sur ordinateur et sur téléphone. Ce fichier sert de consigne à Claude pour les prochaines sessions.

## Déjà réglé dans la nuit du 7 au 8 déc. (vérifié en ligne)

- Porte-avions USNI à jour (le flux lu jusqu'ici était bloqué au 16 nov.).
- Détroits : le dernier jour incomplet de PortWatch est retiré (fausse chute du Bosphore).
- Géopolitique : « Les faits les plus repris » ne mélangent plus des titres sans rapport.
- Inflation officielle du Japon lue sans clé (fichier public d'e-Stat), à jour d'octobre.
- EIA, r* et 3 sources fantômes corrigés.
- Analyste IA relancé (il était bloqué depuis 19 h 17).
- Téléphone : la page ne glisse plus sur le côté (Géopolitique, Drivers, COT, Corrélations, Saisonnalité, Or, calendrier).

## Vérifié et sain (8 déc.)

- 22 pages et leurs onglets s'ouvrent sans erreur de programme.
- Relais Cloudflare : toutes les routes répondent.
- Alertes téléphone (ntfy) et e-mail : envoyées par le robot.
- Application Windows : à jour (elle ouvre le vrai site).
- Saisies manuelles d'octobre : plus utilisées nulle part (remplacées par les sources automatiques).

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

### Étape 1 : économiser les données mobiles — FAITE le 8 déc. (en attente de ta validation)
- **Problème** : le site relit `macro.json` (environ 690 Ko) toutes les 5 min, même s'il n'a pas changé. Jusqu'à environ 60 Mo par jour, écran ouvert.
- **Travail** : le robot publie un petit fichier `version` de quelques octets. Le site ne relit le gros fichier que si la version a changé. La relecture s'arrête aussi quand l'onglet est caché.
- **Validé quand** : une relecture sans changement coûte moins de 1 Ko, et les données restent à jour (badge de fraîcheur correct).

### Étape 2 : contrôle automatique avant chaque envoi — FAITE le 8 déc. (en attente de ta validation)
- **Problème** : aucun test automatique ; une erreur de syntaxe ou un nom de variable en double peut vider une page sans prévenir.
- **Travail** : un automatisme GitHub qui vérifie à chaque envoi :
  - la syntaxe de `app.js` (Node sur GitHub) et du robot (Python) ;
  - les noms en double dans `app.js` ;
  - l'ouverture des 22 pages sans erreur (audit du vrai site, qui ne tourne plus depuis le 28 nov. : il passera chaque jour) ;
  - l'affichage sur téléphone (aucune page plus large que l'écran).
  - En cas d'échec, l'alerte arrive sur ton téléphone (ntfy) et par e-mail.
- **Validé quand** : une erreur volontaire de test est bien détectée, puis retirée.

### Étape 3 : découper `app.js` en modules — FAITE et validée le 8 déc.
- **Problème** : 12 700 lignes dans un seul fichier, ce qui rend chaque correction risquée.
- **Travail** : séparer par branche (tableau de bord, macro, banques, marchés, géopolitique, actualités et calendrier, analyses, sources). On le fait **un module par sous-étape**, chacun testé et envoyé seul. Aucun changement visible pour toi.
- **Fait** : 11 modules dans `src/parts/` (de 185 à 1 754 lignes), assemblés en `src/app.js` par `python scripts/build_app.py`. Le programme reçu par le navigateur est identique (vérifié octet pour octet), donc aucun risque de casser les liens entre les parties. Le contrôle automatique refuse un `src/app.js` modifié directement. Le rangement fin par thème se fera page par page à l'étape 4.
- **Validé quand** : les 22 pages s'ouvrent comme avant, le contrôle de l'étape 2 passe et le site charge au moins aussi vite.

### Étape 4 : refaire les pages restées à l'ancienne — FAITE et validée le 8 déc.
Dans cet ordre, une page à la fois, selon la charte : Données macro, Mon biais, Confluences, Alertes, Sources et qualité.
Puis les restes de l'ancien aspect encore présents dans Or, En direct, Drivers et le détail Géopolitique, et les anciens panneaux cachés dans `index.html`, remplacés par des éléments invisibles.
- **Fait** : Mon biais, Confluences, Alertes en cartes de la charte (sélecteur en piste pour les 8 parties, champs et boutons arrondis, avis haussier/baissier en pastilles colorées) ; Données macro et Sources et qualité : badges sans capitales, bloc « Mes données » refait ; en-têtes des anciennes pages et encadré « idée » de Drivers arrondis. Tableau de Mon biais qui chevauchait la colonne voisine corrigé. Or, En direct, Géopolitique : aucun reste trouvé. Les anciens panneaux cachés de `index.html` restent cachés (les retirer ferait planter un ancien `app.js` encore en mémoire).
- **Validé quand** : chaque page a le même aspect que le reste du terminal et toutes ses données sont datées.

### Étape 5 : défauts connus — FAITE et validée le 8 déc.
- Les alertes de prix sur l'or utilisent aussi le cours PAXG quand le cours direct manque.
- La recherche trouve les sigles (NFCI, CPI, PCE, ISM…).
- Les noms des sources restent dans leur langue d'origine (pas de traduction automatique).
- Les graphiques restants passent à uPlot (`anaChart`).
- Géopolitique, onglet Pays : les petits territoires (ex. « Ahvenanmaa », îles Åland) sont regroupés avec leur pays, et les noms sont en français.
- Actualités, « D'où viennent les articles » : quand le relais ne répond pas, CNBC est marqué « relais injoignable » au lieu d'« erreur ».
- **Validé quand** : chaque point est testé sur le site.

- **Fait** : alertes de prix sur l'or avec repli PAXG (cours de moins de 5 min) ; la recherche trouve les sigles et codes (NFCI, CPI, PCE, T10Y2Y…) et ouvre la fiche ou la ligne de Mon biais ; noms de sources (The Guardian, Reuters, BBC…) plus traduits ; onglet Pays : 51 territoires rangés dans leur pays (une recherche « Åland » trouve la Finlande), noms français corrigés ; CNBC marqué « relais injoignable » quand c'est le relais qui ne répond pas ; anciennes courbes à axe de dates (écarts zone euro, écarts États-Unis − zone euro, signaux, volatilité de l'or) redessinées avec uPlot. Restent en ancien dessin : courbe des taux et chemins de taux (axe d'échéances ou de réunions, pas de dates).

### Étape 6 : robot plus régulier — FAITE le 8 déc., VÉRIFIÉE le 15 déc.
- **Problème** : GitHub saute des passages programmés (exemple : un trou de 1 h 40 le 7 déc.).
- **Travail** : renforcer le relais de relance (robot et analyste IA). Si un passage reste bloqué en file d'attente, une alerte part sur ton téléphone.
- Le passage de l'analyste IA du 7 déc. à 19 h 17, bloqué en file d'attente, est à annuler par toi dans l'onglet Actions de GitHub. Claude n'a pas le droit de le faire.
- **Validé quand** : 24 h sans trou de plus de 30 min en semaine.
- **Mesure du 15 déc.** (historique GitHub des 300 derniers passages, du 12 déc. 18:04 au 15 déc. 20:58 UTC) : 274 passages réussis, **aucun trou de plus de 30 min en semaine, aucun de plus de 75 min le week-end**.

### Étape 7 : confirmations en conditions réelles — bilan du 15 déc.
- **Fed (mercredi 9 déc., 20 h à Kinshasa)** : le résultat doit s'afficher en quelques secondes dans le calendrier.
- **Alertes Gmail** : un e-mail de test doit arriver.
- **Récapitulatif IA de la séance américaine** : il doit être publié après la clôture.
- **Validé quand** : les trois sont constatés.
- **Bilan du 15 déc.** :
  - Alertes Gmail : **abandonné** à ta demande le 14 déc. (alertes sur le téléphone par ntfy seulement).
  - Récapitulatif IA de la séance américaine : **constaté**, publié chaque soir (dernier : 14 déc., 21:01 UTC). Rapport hebdomadaire publié le 13 déc. (20:03 UTC).
  - Fed du 9 déc. : TradingView avait bien le chiffre (4,25 %). Défaut trouvé et corrigé le 15 déc. : une décision de banque centrale dont l'heure varie (BoJ : 03:30 UTC chez Forex Factory, 02:30 chez TradingView) ne recevait pas son chiffre. **À constater en vrai** : BoE et BCE le 17 déc., BoJ le 18 déc.
  - Calendrier : faux chiffres réels corrigés le 15 déc. (PPI, ZEW, Tankan) et garde-fou ajouté ; l'analyste IA refait l'analyse d'une publication si son chiffre est corrigé après coup.

### Mission « analyste IA institutionnel » — FAITE le 8 déc. (en attente de ta validation)
- Audit : `docs/AUDIT-ANALYSTE-IA.md`. Réalisé en entier (P1 à P8) : contexte enrichi daté (pricing des 8 banques centrales, contrats ZQ, taux réels, inflation anticipée, NFCI, module or, géopolitique avec statut), mémoire du narratif en ajout seulement (`data/ai-narrative.json`), rapport hebdomadaire en 15 parties (3 appels du modèle fort), mises à jour après chaque publication majeure (au plus 4 par jour), 14 fiches instruments à trois horizons, page « Veille fondamentale » dans le Briefing du matin.
- **Validé quand** : le premier vrai rapport est lu et jugé utile.

## À régler plus tard (noté le 21 déc. 2026, à ta demande)

| Point | Ce qu'il faut |
|---|---|
| ACLED (conflits) | tes identifiants gratuits, en secrets GitHub |
| e-Stat (inflation au Japon) | une clé gratuite, en secret GitHub |
| OMC (commerce mondial) | une clé gratuite, en secret GitHub |
| LBMA (prix officiel de l'or), AIE et OPEP (rapports pétrole) | bloqués par la licence : chercher un autre chiffre gratuit, sans contournement |
| Application installée | vérifier chez toi qu'elle affiche la nouvelle version (l'installation ne s'active pas dans le navigateur de test) |

## Ce que toi seul peux faire (à tout moment)

- Créer les secrets GitHub `ACLED_EMAIL` et `ACLED_PASSWORD` (conflits ACLED), `ESTAT_APP_ID` (statistiques officielles du Japon) et `WTO_API_KEY` (commerce mondial). Ce sont les 3 seules sources en panne qui peuvent être réparées (15 déc. : 321 sources sur 327 en bon état ; les 3 autres sont payantes, voir plus bas).
- Ne jamais me communiquer ces clés dans le chat.

## Ce qui ne sera pas réglé (et pourquoi)

| Source | Raison |
|---|---|
| AIE, OPEP (rapports), LBMA | données payantes ou protégées : pas de contournement |
| PMI services du Japon et de la Suisse | aucune source gratuite |
| NGA, BCE, OPEP (pannes passagères) | pannes de leurs sites : le robot réessaie seul à chaque passage |
