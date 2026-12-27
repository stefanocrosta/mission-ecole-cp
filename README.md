# Mission école CP

Exercices de CP sur le thème des ninjas, pour la tablette et pour l'impression. Aujourd'hui : les maths. Prochaine étape : le français.

Version en ligne (artifact claude.ai privé) : https://claude.ai/artifact/UAFLD1y71Jani36KbQzkw5

## Contenu

| Fichier | Rôle |
|---|---|
| `index.html` | L'application entière : HTML, CSS et JavaScript dans un seul fichier, sans étape de build |
| `tests/generators.test.js` | Tire 300 questions par type et par niveau, et vérifie bornes, réponses et fiches |
| `tests/mission.test.js` | Joue une mission complète de 15 questions dans Chromium |
| `tests/sync.test.js` | Simule la base partagée avec 4 appareils : envoi, récupération, renommage, fusion |
| `CLAUDE.md` | Notes d'architecture et règles pour Claude Code |

## Fonctions

- **Mission (tablette)** : pavé numérique, choix multiples, placer des shurikens, dessin validé par un parent ; consigne lue à voix haute ; étoiles et rangs.
- **Fiche à imprimer** : valeurs tirées au hasard, numéro de fiche reproductible, corrigé à la fin.
- **5 niveaux** calés sur les 5 périodes du CP.
- **Espace parent** (appui long) : prénoms, niveau, exercices inclus, résultats.
- **Synchronisation** entre appareils par prénom, via la base de l'artifact claude.ai.

## Lancer en local

Ouvrir `index.html` dans un navigateur. Sans claude.ai, la progression reste dans le navigateur (pas de synchronisation), et le bouton de la fiche imprime directement.

## Tests

```bash
npm install
npx playwright install chromium   # si Chromium n'est pas déjà installé
npm test
SHOTS=1 node tests/mission.test.js   # en plus, captures d'écran et PDF de fiche
```
