# Charte visuelle du terminal

## Version 4 « Trade Sider » (19 déc. 2026) — EN VIGUEUR
Demandée par l'utilisateur après étude du terminal Trade Sider (captures de tradesiderterminal.com et vidéo « Ces SITES de TRADING
SECRETS » d'Aupa Traders, 7:32-12:50). Code : bloc « Aspect version 4 » de `src/parts/11-aspect-et-donnees.js` et couche
« Aspect version 4 » à la fin de `styles/app.css` (classe `ts` sur `<html>`). **Tout nouvel élément suit cette version.**

- **Fond** noir `#050505` ; **panneaux** `#0a0908`, bord fin `#2a2419`, angles vifs (3 px), **coins dorés** (traits de 9 px, dessinés en arrière-plan) ; le bord s'éclaire au survol.
- **Titres de panneau** : IBM Plex Mono 11,5 px, MAJUSCULES espacées, doré `#f2b01e`, petit carré doré lumineux devant.
- **Séparateurs internes** façon « • SUMMARY » (`.bgrp`) : point, titre doré en majuscules, trait qui s'efface.
- **Titre de page** : grand, blanc, majuscules ; chemin de la rubrique en petit doré.
- **Menu fixe à gauche** : groupes en petites majuscules grises, TOUTES les pages ; page ouverte = fond dégradé doré + liseré + point lumineux. Téléphone : bouton ☰ dans l'en-tête, menu qui glisse depuis la gauche, voile sombre.
- **Bandeau** sous l'en-tête : badge `LIVE` (doré clignotant si les cours ont moins de 3 min, sinon « DIFFÉRÉ » ou « FERMÉ ») + Sydney, Tokyo, Londres, New York ouvert / fermé.
- **Choix exclusif** : piste sombre, option choisie pleine dorée, texte noir, majuscules à chasse fixe.
- **Tableaux** serrés, en-têtes en petites majuscules ; ligne surlignée au survol avec liseré doré à gauche.
- **Clic** : éclair doré (contour qui s'allume puis s'éteint) sur l'élément touché. **Fiche de détail** (21 déc. 2026) : au centre de l'écran, terminal flouté derrière, titre qui s'écrit puis contenu (`ficheFx`, classe `ffx`, moins d'une demi-seconde) ; en bas de l'écran sur téléphone.
- Chiffres toujours en IBM Plex Mono ; hausse `#3fbf86`, baisse `#e5586c` ; couleurs des pays inchangées (`ANA_COL`).
- Règles de contenu inchangées (chaque bloc : titre + phrase de lecture ; date et source sur chaque donnée).

---

## Version 3 et antérieures (archive)

### Charte du 29 nov. 2026

Validée par l'utilisateur à partir de la vue d'analyse des indicateurs, inspirée de la finition de FXOS (fxos.trade).
**Tout nouvel élément du site suit cette charte.** Le code de référence est la vue d'analyse (`openAna`, `anaChart` dans `src/app.js`, classes `.ana*` dans `styles/app.css`) et la couche « Charte » à la fin de `styles/app.css`.

## Couleurs
| Rôle | Valeur |
|---|---|
| Fond de page | `#050505` (noir, un halo orangé discret en haut seulement) |
| Carte | dégradé `#121110` → `#0b0a09`, bord `#26231e` |
| Carte intérieure (chiffre, petite tuile) | `#0d0c0b` |
| Texte principal | `#f6f1e6` ; texte courant `#ddd7c9` ; secondaire `#8d877a` |
| Accent | ambre `#f2b01e` (sélection, liens d'action, prochaine date) |
| Hausse / baisse | `#3fbf86` / `#e5586c` (réservés au sens d'un chiffre) |
| Pays | USD `#f2b01e`, EUR `#5aa9e6`, GBP `#e0607e`, JPY `#c084fc`, CHF `#ef4444`, AUD `#34d399`, CAD `#fb923c`, NZD `#94a3b8` (`ANA_COL`) |

## Typographie
- IBM Plex Sans pour les titres et les phrases (titres en minuscules normales, jamais en majuscules espacées).
- IBM Plex Mono pour **les chiffres** (valeurs, pourcentages, dates courtes) et les petites étiquettes de chiffres clés.
- Un seul grand chiffre par bloc (le plus important), le reste en taille normale.

## Formes
- Cartes : rayon 20 px (16 px sur téléphone), marge intérieure 20-22 px, ombre douce vers le bas, pas d'effet de verre ni de lueur.
- Tuiles et petites cartes : rayon 14 px.
- Boutons : rayon 6 px ; pastilles (choix multiple) : rayon complet, point de couleur + nom + valeur.
- Choix exclusif (période, pays, unité) : **contrôle segmenté en piste** (fond `#161512`, option choisie en clair `#f6f1e6`).

## Graphiques (uPlot, fonction `anaChart`)
- Pas de légende séparée : **étiquette colorée au bout de chaque courbe** avec la valeur, pointillé sur la dernière valeur.
- Info-bulle au survol (date + valeurs), redessin automatique quand la taille change (net en HD / 4K).
- Courbe principale plus épaisse avec points ; comparaisons plus fines ; consensus en tirets gris.
- Barres de surprises : vert au-dessus, rouge en dessous, depuis zéro.

## Contenu
- Chaque bloc : titre court + une phrase grise qui dit comment le lire.
- Une phrase de lecture automatique en français simple quand c'est utile.
- Toute donnée garde sa date et sa source (règles 2 et 3 du cahier des charges).

## Thème clair (21 déc. 2026)
- Fabriqué par `scripts/theme_clair.py` (lancé par `build_app.py`) : `styles/clair.css` et `src/app-clair.js`, jamais modifiés à la main. On écrit toujours les couleurs du thème sombre ; la version claire est calculée.
- Couleurs à garder telles quelles (drapeaux, réglages propres au clair) : entre `/*clair:non*/` et `/*clair:oui*/`.

Fiches qui s'ouvrent au clic : entrée avec `ficheFx(box)`, sortie avec `ficheOut(box, fin)` (l'inverse de l'entrée) ; toute nouvelle fiche utilise les deux.
