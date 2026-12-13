# Diagnostic du terminal : 12 décembre 2026

## 1. Ce qui marche (vérifié sur les données publiées par le robot)
- **293 sources sur 306 en bon état** au passage de 12 h 13 UTC.
- Chiffres contrôlés à la source :
  - PIB américain T3 2026 = +4,3 % (identique à la FRED, publié le 25 nov.) ;
  - taux américain à 10 ans = 4,88 % (11 déc.) ;
  - COT CFTC du mardi 8 déc. ;
  - taux de la Fed 4,25 % après la hausse du 10 déc.
- Taux directeurs des 8 banques centrales sur 20 ans (BRI mensuel), attentes de marché (Central Bank Watch), articles du jour (14 sources).
- Analyste IA (Gemini), contrôle du site (22 pages, ordinateur et téléphone) : en marche.

## 2. Ce qui ne marchait pas : cause et solution

| Problème | Cause | Solution | État |
|---|---|---|---|
| **Robot lancé seulement toutes les 6 à 12 h depuis le 8 déc.** (au lieu de 15 min) | Un passage « zombie » bloqué en file d'attente depuis le 7 déc. Le relais croyait qu'un passage attendait et ne relançait rien. L'annulation normale échouait sans rien dire. Le minuteur de GitHub saute la plupart des passages. | 1. Les relais ignorent les attentes de plus de 30 min. 2. Annulation forcée des zombies. 3. Relance automatique et alerte ntfy si rien n'est publié depuis 2 h (4 h le week-end). | Corrigé (robot et analyste IA) |
| Stocks pétroliers EIA figés au 27 nov. | `ir.eia.gov` refuse les serveurs de GitHub (403). Le secours FRED était faux : la FRED ne republie pas ces séries (erreur 400). | Secours par la page publique `www.eia.gov`, acceptée depuis GitHub (sonde du 12 déc.). La valeur d'il y a un an est lue dans l'historique de chaque série. | Corrigé |
| Communiqués RBNZ | `rbnz.govt.nz` refuse GitHub (403) | Titres via Google Actualités | Corrigé (11 déc.) |
| NGA (navires) | Site de la NGA en panne (503, même hors GitHub) | Relais UKHO et UKMTO, état « partiel » | Signalé honnêtement |
| Articles Calculated Risk vieux de 325 jours | L'ancienne adresse du flux redirige ailleurs | Nouvelle adresse (feedburner), vérifiée par la sonde | Corrigé |
| Pannes passagères (502, 503, délai) | Serveurs momentanément indisponibles | Chaque appel réessaie 3 fois (2 s puis 6 s). La source garde ses derniers chiffres et est reprise au passage suivant. | En place |

## 3. Ce qui reste en échec (normal ou hors de ma portée)
- **E-mails d'alerte** : il manque les secrets GitHub `GMAIL_USER` et `GMAIL_APP_PASSWORD`. Seul l'utilisateur peut les créer.
- **En attente d'une clé gratuite** : ACLED (conflits), e-Stat (IPC officiel du Japon), OMC (commerce). L'utilisateur doit créer les clés lui-même.
- **Licence ou protection anti-robots** : LBMA (or), AIE et OPEP (rapports mensuels). On ne contourne pas ces protections ; le site affiche les liens à la place.
- **Calendrier « semaine suivante »** : l'export Forex Factory n'existe plus (404), mais TradingView fournit déjà les 2 semaines suivantes (vérifié le 13 déc. : événements du 21 au 25 déc. présents). L'appel inutile est retiré.
- **Google Actualités** limite parfois le robot (503). C'est passager, le passage suivant reprend.

## 4. Comment tout fonctionne seul, même en cas de problème
1. **Chaque source est isolée** : une panne n'arrête jamais les autres. Une source en panne garde ses derniers chiffres, avec leur date et un badge de fraîcheur. On n'affiche jamais de chiffre inventé.
2. **Nouvel essai immédiat** : 3 tentatives espacées en cas de panne passagère. Un refus définitif (403, 404) passe directement au secours.
3. **Secours par source** : une seconde adresse officielle ou publique quand la première refuse (EIA, RBNZ, NGA, banques centrales…).
3 bis. **Seconde chance (13 déc.)** : à la fin du passage, le robot relance une fois les blocs touchés par une panne passagère. Ce nouvel essai ne peut qu'ajouter des chiffres, jamais en effacer.
4. **Nouvel essai à chaque passage** : toutes les 15 min en semaine, toutes les heures le week-end.
5. **Relais** : après chaque passage, le relais demande le suivant. Le minuteur de GitHub est peu fiable, le relais le complète.
6. **Surveillant** (`scripts/watchdog.sh`) :
   - il annule les passages bloqués, de force si besoin ;
   - il relance le robot s'il n'a rien publié depuis 2 h, et l'analyste IA s'il est arrêté depuis 3 h ;
   - il prévient le téléphone (ntfy).
6 bis. **Alerte de panne durable (13 déc.)** : une source qui marchait et échoue 12 passages d'affilée fait partir une alerte sur le téléphone, une seule fois. Une autre alerte part quand elle revient. Les clés, licences et secrets manquants ne déclenchent pas d'alerte.
7. **Contrôle du site** (`verif.yml`) : 22 pages testées à chaque envoi et chaque jour, avec une alerte ntfy en cas d'échec.
8. **Sans abonnement Claude** : le robot, l'analyste IA (Gemini) et les contrôles tournent sur GitHub, gratuitement. Seules les nouvelles modifications du site demandent Claude.

## 5. Améliorations proposées (prochaines étapes)
- Fait le 13 déc. : « Fraîcheur des données » affiche en grand l'heure du dernier passage (vert, orange au-delà de 2 h ou 4 h le week-end, rouge au-delà de 6 h), la dernière seconde chance et les pannes durables.
- Prévoir une seconde source pour les fils Google Actualités (Bing) quand Google limite le robot.
- Mettre à jour la règle de fraîcheur des données trimestrielles et mensuelles : la date d'une donnée trimestrielle est le début du trimestre, pas sa publication.
