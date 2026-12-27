# Mission école CP — notes pour Claude

## En bref
- Application d'exercices de CP pour deux enfants (thème ninja, inspiré de Naruto). Interface en français.
- Un seul fichier : `index.html` (HTML + CSS + JS, vanilla, sans build ni dépendance d'exécution). Garder ce format.
- Déployée comme artifact claude.ai privé : slug `dbf14507-1ddb-4407-9849-c1ab715cfce4`, https://claude.ai/artifact/UAFLD1y71Jani36KbQzkw5
- Capacités déclarées sur l'artifact : `db` (synchronisation) et `downloads` (téléchargement de fiche). Toute republication doit les garder.
- Claude Code ne peut pas republier l'artifact lui-même : après une modification, l'utilisateur republie `index.html` depuis claude.ai (en demandant à Claude d'y mettre à jour l'artifact avec ce fichier).

## Règles de contenu
- Ne jamais dessiner ni intégrer d'images des personnages de Naruto (droit d'auteur). Le ninja mascotte (`<symbol id="ninja">`) est un personnage original ; les noms des personnages dans les énoncés sont acceptés.
- Prévu plus tard : l'utilisateur pourra choisir ses propres images, qui resteront sur l'appareil (jamais envoyées dans l'artifact ni dans la base).
- Nombres en lettres : orthographe rectifiée (traits d'union partout), fonction `mot()`.
- Titres et libellés simples et descriptifs, sans formules décoratives.

## Architecture de `index.html`
- `<style id="sheetcss">` : composants visuels partagés par l'appli et la fiche imprimable (la fiche téléchargée embarque ce CSS).
- `<svg id="defs">` : symboles (ninja, shuriken, kunai, onigiri, ramen, fleur, étoile, haut-parleur).
- `LEVELS` : 5 périodes du CP (P1 sept–oct … P5 mai–juin), avec `max`, `read`, `steps`.
- `TYPES` : un type d'exercice = `label`, `mode` (`pad` | `choice` | `place` | `draw`), niveau minimum, consigne et colonnes pour la fiche. `print: true` = fiche seulement (tableaux 1–20 et 10–100).
- `GEN[type](L)` renvoie une question : `{who, text, speak, vis, blanks | choices+ans | place | draw, key, ptext?}`. `vis` contient des `.blank` avec `data-i` dans l'ordre de `blanks`.
- Aléatoire à graine (`mulberry32`) : une fiche est reproductible par son numéro (`buildSheet(level, seed)`).
- Hook de test : `window.__mn` (`gen`, `buildSheet`, `mot`, `LEVELS`, `TYPES`, `state`).

## Données
- Local : `localStorage['mathsNinja.v1']` = `{profiles[], cur, settings{qcount, sound, autoread, types, updated}}`. Ne pas casser ce format (données existantes sur les tablettes) : ajouter des champs, ne pas renommer.
- Base de l'artifact (synchronisation, dernier écrit gagne) :
  - `profiles/<slugify(prénom)>` : `{name, level, stars, missions, stats, history, updated}`.
  - `settings/famille` : `{qcount, types, updated}`. Son et voix restent par appareil.
- Comparaisons avec `stable()` (JSON à clés triées), sinon boucle d'écritures. Une écriture à la fois par document (`SY.inflight`, `SY.again`).
- Profils par défaut vides (« Ninja 1 », « Ninja 2 ») ignorés si la base a déjà des profils. Les données d'avant la synchronisation (sans `updated`) sont fusionnées avec `mergeOld()`.

## Contraintes du cadre claude.ai
- Bloqués dans l'artifact : `window.print`, `alert/confirm/prompt`, téléchargements par `<a download>`. Utiliser la capacité `downloads` (déjà fait pour la fiche).
- `window.claude.use(name)` peut arriver après le chargement : passer par `withClaude()`.
- Polices : Google Fonts (Andika, Bangers) seulement.

## Tests
- `npm test` doit passer avant chaque livraison. Ajouter un test pour chaque nouveau type ou générateur.

## Prochaine étape : le français
- Même artifact, même profils et mêmes étoiles : ajouter un choix Maths / Français à l'accueil.
- Préfixer les types de français (`fr-…`) pour que `stats` reste lisible, et les rendre réglables dans l'espace parent.
- Pistes : son ↔ lettre, syllabes, reconstituer un mot, mot ↔ image, dictée de mots par la voix, compléter une phrase.
