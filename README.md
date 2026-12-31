# Mission école CP

Exercices de CP et de Petite Section sur le thème des ninjas, pour la tablette et pour l'impression. Maths, français (mots outils) et anglais (premiers mots).

Version en ligne (artifact claude.ai privé) : https://claude.ai/artifact/UAFLD1y71Jani36KbQzkw5

## Contenu

| Fichier | Rôle |
|---|---|
| `index.html` | L'application entière : HTML, CSS et JavaScript dans un seul fichier, sans étape de build |
| `tests/generators.test.js` | Tire 300 questions par type et par niveau, et vérifie bornes, réponses et fiches |
| `tests/mission.test.js` | Joue une mission complète de 15 questions dans Chromium |
| `tests/sync.test.js` | Simule la base partagée avec 4 appareils : envoi, récupération, renommage, fusion |
| `tests/regressions.test.js` | Rejoue les cas particuliers déjà corrigés (appui long, clavier, reprise de mission…) |
| `tests/mission-du-jour.test.js` | Joue la mission du jour sur plusieurs jours simulés |
| `tests/contraste.test.js` | Vérifie que les textes restent lisibles en mode clair et en mode sombre |
| `tests/profils.test.js` | Code, suppression, réglages par enfant, évolution du ninja |
| `tests/petite-section.test.js` | Joue les exercices de Petite Section, vérifie la classe et la période affichées |
| `tests/portrait.test.js` | Compose un portrait, vérifie les temps de réponse |
| `tests/revisions.test.js` | Joue les écrans à écouter, les mots à ne pas confondre et le rattrapage |
| `tests/anglais.test.js` | Joue l'anglais (CP et Petite Section) et les mots de la classe |
| `tests/francais.test.js` | Joue les exercices de français et les explications de calcul |
| `tests/run.js` | Lance tous les tests en même temps |
| `tests/backup.test.js` | Exporte, importe, et relit la sauvegarde de référence `tests/fixtures/sauvegarde-v1.json` |
| `CLAUDE.md` | Notes d'architecture et règles pour Claude Code |

## Fonctions

- **Mission (tablette)** : pavé numérique, choix multiples, placer des shurikens, dessin validé par un parent ; consigne lue à voix haute ; étoiles et rangs.
- **Calcul** : additions et soustractions en ligne et en colonnes, doubles et moitiés, nombre qui manque, décomposer un nombre, trois nombres, égal ou pas égal, explications pas à pas (« Apprendre à calculer », « Explique-moi »).
- **Mission du jour** : 15 questions enchaînées (erreurs à revoir, mots outils, calcul), à refaire autant de fois qu'on veut. Les acquis reviennent après 1, 3, 7, 14 puis 30 jours.
- **Exercices libres** : accès direct à chaque exercice et aux fiches.
- **Mon ninja** : chaque enfant compose son portrait. « Voir mon évolution » montre les rangs, qui recommencent à chaque période, et les calculs maîtrisés. « Les autres ninjas » montre ceux déjà rencontrés.
- **Temps de réponse** (espace parent) : par exercice, et mots encore hésitants.
- **Journal** (espace parent) : dates des nouveaux mots, des acquis et des changements de période.
- **Toucher et écouter** : alphabet en trois écritures, nombres de 1 à 100, mots outils. Non noté.
- **Mission rattrapage** : les questions ratées reviennent jusqu'à être réussies du premier coup.
- **Français** : trouver le mot entendu, lire le mot montré, retourner une carte et la lire, écrire le mot entendu ; ou « Entraînement complet » (3 questions de chaque). Séances « Mots à ne pas confondre » (p et q ; le, la, les, des ; etc.). 33 mots outils, à compléter dans l'espace parent. Cartes en script ou en attaché, fiche d'écriture à imprimer.
- **Fiche à imprimer** : valeurs tirées au hasard, numéro de fiche reproductible, corrigé à la fin.
- **5 niveaux** calés sur les 5 périodes du CP.
- **Anglais** : écouter et toucher l'image ou le mot, lire le mot, le dire (un parent valide, la réponse est écrite). Animaux, météo, nombres, couleurs, salutations.
- **Petite Section** : missions de 5 questions sans rien à lire (quantités, prénom et lettres, formes, suites, images, sons, mémoire, ballons, mots de la classe, anglais), dont une activité avec un adulte (bouger, chercher, tracer). La classe se choisit dans l'espace parent ; elle est affichée avec la période à côté de chaque prénom.
- **Espace parent** (appui long) : profils (ajout, code facultatif, suppression), réglages propres à chaque enfant, résultats.
- **Sauvegarde** (espace parent) : export et import d'un fichier JSON, avec un résumé avant remplacement.
- **Synchronisation** entre appareils par prénom, via la base de l'artifact claude.ai.

## Lancer en local

Ouvrir `index.html` dans un navigateur. Sans claude.ai, la progression reste dans le navigateur (pas de synchronisation), et le bouton de la fiche imprime directement.

## Mettre en ligne

1. `npm test` doit passer.
2. Par précaution, exporter les données (espace parent, « Sauvegarde »). La progression survit normalement à une mise à jour.
3. Republier `index.html` sur l'artifact existant (même lien), depuis claude.ai ou Claude Code. Ne pas créer un nouvel artifact : la progression est dans la base de celui-ci.
4. Vérifier que les capacités `db` et `downloads` sont toujours déclarées, puis que l'accueil affiche « Progression synchronisée entre vos appareils. »

## Tests

```bash
npm install
npx playwright install chromium   # la première fois, et après une mise à jour de Playwright
npm test
SHOTS=1 node tests/mission.test.js   # en plus, captures d'écran et PDF de fiche
```

## Images

Une partie des images vient d'[Iconoforge](https://iconoforge.forge.apps.education.fr/) (Emmanuel Gaunard, licence CC0 1.0), retouchées. Liste et retouches : `images/images.json` ; préparation : `node outils/images.js`.
