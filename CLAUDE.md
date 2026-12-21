# Terminal macro/forex personnel : consignes pour Claude Code

Langue : **français simple** (utilisateur débutant, Kinshasa, UTC+1). Réponses **courtes** : le forfait est gratuit et limité.
Historique complet du projet (sources vérifiées, pièges, décisions, détail de chaque étape) : **`docs/HISTORIQUE.md`** — à lire seulement pour le sujet en cours (chercher avec Grep, ne pas tout lire).

## Le projet
- Site : https://philippembulu1-dot.github.io/macro-forex/ — dépôt `philippembulu1-dot/macro-forex`, on travaille directement sur **`main`** (pousser soi-même, sans demander ; jamais de force-push).
- Focus : or (XAU/USD), indices, 8 devises majeures. Budget zéro : tout gratuit, sans carte bancaire.
- Site : `index.html` (coquille), **`src/parts/*.js`** (programme en 11 modules, assemblés en `src/app.js` par `python scripts/build_app.py` ; ne jamais modifier `src/app.js` directement), **`styles/app.css`** (style), `sw.js` (application installable).
- Robot : `scripts/update_data.py` (Python standard), workflow `.github/workflows/update-data.yml` (horaires dans `scripts/planning.py` : 90 s après chaque publication, 15 min le jour, 30 min la nuit, 1 h le week-end et les jours fériés ; le job « relais » attend cette heure puis relance, le cron n'est qu'un secours ; robot 2 et analyste IA lancés par le robot 1 seulement s'ils ont du travail). Données publiées sur la branche **`data`** (un seul commit réécrit), instantané quotidien sur `main`. Le robot ne tourne que depuis `main`.
- Autres : `ai-analyst.yml` (analyste IA), `sonde.yml` (tester une adresse depuis GitHub avant de la déclarer utilisable), `site-audit.yml` (audit du vrai site), `desktop/` (application Windows).

## Règles non négociables
1. Pas de journal de trading.
2. **Aucun chiffre inventé** : sinon saisie manuelle avec badge « à vérifier » et date ; valeurs de démonstration étiquetées « Démo ».
3. Chaque donnée porte une **date** et un **état de fraîcheur** ; chaque source du robot est isolée (une panne n'arrête pas les autres).
4. Ne jamais dire qu'une source marche sans un vrai appel réseau (depuis GitHub : `sonde.yml`).
5. Avertissement légal permanent en pied de page.
6. Secrets GitHub (`FRED_API_KEY`, `MYFXBOOK_*`, `ACCESS_CODE`, `GEMINI*`, `CLOUDFLARE_API_TOKEN`) : ne jamais les demander, afficher, ni utiliser le code d'accès de l'utilisateur.
7. **Charte visuelle unique : `docs/DESIGN.md`.** Tout nouvel élément du site la suit (cartes sombres arrondies, chiffres en IBM Plex Mono, titres en minuscules normales, sélecteurs en piste, graphiques uPlot via `anaChart` avec étiquettes de fin de courbe).

## Façon de travailler
- Un changement = un commit clair en français ; tester en local avant de pousser.
- **Avant chaque envoi qui modifie le site : `python scripts/bump_build.py`** (numéro `APP_BUILD` + `build.json`, réassemble `src/app.js`) : sinon l'utilisateur ne reçoit pas l'avis « Nouvelle version disponible ».
- Contrôle : `python scripts/check_static.py` en local ; le workflow `verif.yml` teste les 22 pages (ordinateur + téléphone) à chaque envoi et alerte par ntfy.
- Plan de travail en cours : **`docs/PLAN-TRAVAIL.md`** (une étape à la fois, validation de l'utilisateur entre chaque).
- Test local : serveur `python -m http.server 8765` (`.claude/launch.json` « site-local ») ; débloquer en copiant `h` de `data/acces.json` dans `localStorage["mf-acces"]` ; **désinscrire le service worker et recharger `src/app.js` / `styles/app.css` avec `fetch(..., {cache: "reload"})`** sinon l'ancienne version s'affiche.
- Git est dans `C:\Program Files\Git\cmd` ; Node n'est pas installé (vérifier la syntaxe JS dans le navigateur).
- Fin de chaque étape : ce qui marche, ce qui est en échec (source et cause), étape suivante proposée.

## Pistes ouvertes (voir `docs/HISTORIQUE.md` §17-18)
- Confirmer la première publication du robot sur la branche `data` (workflow « Mise à jour des données »).
- Suivre `docs/PLAN-TRAVAIL.md` (étapes 1 à 3 faites le 8 déc. 2026).
- Défaut connu restant : noms de sources traduits (or dans le calculateur, repli PAXG des alertes, sigles dans la recherche et jours fériés : corrigés, vérifié le 13 déc. 2026).
