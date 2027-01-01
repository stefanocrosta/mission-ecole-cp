# Mission école CP — notes pour Claude

## En bref
- Application d'exercices de CP et de Petite Section pour deux enfants (thème ninja, inspiré de Naruto). Interface en français.
- Un seul fichier : `index.html` (HTML + CSS + JS, vanilla, sans build ni dépendance d'exécution ; seules les images y sont écrites par un script, voir « Images »). Garder ce format.
- Déployée comme artifact claude.ai privé : slug `dbf14507-1ddb-4407-9849-c1ab715cfce4`, https://claude.ai/artifact/UAFLD1y71Jani36KbQzkw5
- Capacités déclarées sur l'artifact : `db` (synchronisation) et `downloads` (téléchargement de fiche). Toute republication doit les garder.
- Republication : depuis claude.ai, ou depuis Claude Code si le serveur MCP `claude-artifacts` est disponible (`publish_files` avec le `slug` et la `base_version` en ligne ; ne jamais créer un nouvel artifact). Demander l'accord de l'utilisateur avant : les enfants utilisent la version en ligne.
- **Réaligner d'abord** (demande de l'utilisateur) : plusieurs sessions Claude travaillent sur ce dépôt. Avant de fusionner ou de mettre en ligne : `git fetch`, regarder `main` et les branches récentes (`git branch -a --no-merged`), et comparer la version en ligne (`list_files` : `sha256` de `index.html`) avec le dépôt. Réunir ce qui diffère, relancer les tests, puis livrer. Après une mise en ligne, `main` doit contenir la même version.

## Règles de contenu
- Ne jamais intégrer d'images de Naruto ni redessiner fidèlement ses personnages (droit d'auteur). Le ninja mascotte (`<symbol id="ninja">`) est un personnage original ; les noms des personnages dans les énoncés sont acceptés.
- Prévu plus tard : l'utilisateur pourra choisir ses propres images, qui resteront sur l'appareil (jamais envoyées dans l'artifact ni dans la base).
- Nombres en lettres : orthographe rectifiée (traits d'union partout), fonction `mot()`.
- Titres et libellés simples et descriptifs, sans formules décoratives.

- Ninjas des exercices (`LOOKS`, `ninjaSvg`) : silhouettes originales et simples. L'utilisateur accepte un clin d'œil au personnage (corpulence, accessoire, compagnon : un chien pour Kiba, une gourde pour Gaara, un œil couvert pour Kakashi). Têtes dans `HEADS` (même rang que `NINJAS`) : longueur et couleur des cheveux inspirées du personnage, visage visible pour la plupart, quelques capuches (`null`). Ne jamais reproduire la coiffure exacte, les marques du visage, la tenue exacte ou les emblèmes de la série.

## Architecture de `index.html`
- `<style id="sheetcss">` : composants visuels partagés par l'appli et la fiche imprimable (la fiche téléchargée embarque ce CSS).
- `<svg id="defs">` : symboles (ninja, shuriken, kunai, onigiri, ramen, fleur, étoile, haut-parleur).
- `LEVELS` : 5 périodes par classe (P1 sept–oct … P5 mai–juin). Numéro = `CLASSES[classe].base` + période : CP 1 à 5 (`max`, `read`, `steps`), Petite Section 11 à 15 (`q` : plus grande quantité). `L.cls` = classe, `L.n` = période. Tableau à trous : parcourir `ALL` (tout) ou `yearOf(niveau)` (une classe), jamais `LEVELS.slice(1)`.
- `badge(p)` (« PS · Période 2 ») accompagne le prénom partout où un profil est montré (accueil, qui joue, code, évolution, espace parent, import).
- Nouvelle classe (MS, GS…) : une entrée dans `CLASSES` et dans `LEVELS` (base 20, 30…), et des `TYPES` avec `cls`. La classe est choisie dans l'espace parent.
- `TYPES` : un type d'exercice = `label`, `mode` (`pad` | `choice` | `place` | `split` | `give` | `tell` | `draw`), `cls` (absent = CP), niveau minimum, consigne et colonnes pour la fiche. `print: true` = fiche seulement (tableaux 1–20 et 10–100).
- `GEN[type](L)` renvoie une question : `{who, text, speak, vis, blanks | choices+ans | place | draw, key, ptext?}`. `vis` contient des `.blank` avec `data-i` dans l'ordre de `blanks`.
- Aléatoire à graine (`mulberry32`) : une fiche est reproductible par son numéro (`buildSheet(level, seed)`).
- Hook de test : `window.__mn` (`gen`, `buildSheet`, `mot`, `LEVELS`, `TYPES`, `state`).

## Données
- Local : `localStorage['mathsNinja.v1']` = `{profiles[], cur, settings{qcount, sound, autoread, types, updated}}`. Ne pas casser ce format (données existantes sur les tablettes) : ajouter des champs, ne pas renommer.
- Base de l'artifact (synchronisation, dernier écrit gagne) :
  - `profiles/<slugify(prénom)>` : `{name, level, stars, missions, stats, history, revoir, suivi, journal, look, temps, reglages, pin, periodes, ninjas, updated}` (champs listés dans `PFIELDS`).
    Profil supprimé ou renommé : le document devient `{supprime: date, updated}` (jamais effacé), pour qu'un appareil éteint ne le renvoie pas. À ignorer dans les sauvegardes manuelles. `S.gone` : suppressions pas encore confirmées par la base.
  - `settings/famille` : `{qcount, types, mots, motsLe, ecriture, updated}` : anciens réglages communs, plus modifiés par l'appli, valeurs de départ de chaque enfant. Son et voix restent par appareil.
- Réglages par enfant : `p.reglages` = seulement ce qu'un parent a changé (`qcount`, `types`, `mots`, `motsLe`, `ecriture`) ; toujours lire avec `conf()` et écrire avec `setConf()`, jamais `S.settings` directement.
- `p.pin` : code de 4 chiffres facultatif contre les erreurs de profil (pas une protection), demandé à l'ouverture et au changement de profil (`renderWho`, `UN`).
- Comparaisons avec `stable()` (JSON à clés triées), sinon boucle d'écritures. Une écriture à la fois par document (`SY.inflight`, `SY.again`).
- La base livre des objets **gelés** : les copier avec `clone()` avant de les garder dans `S`, sinon la première réponse enregistrée plante.
- Les instantanés `fromCache: true` sont partiels : ils sont ignorés (`partial()`). Rien n'est envoyé avant un premier instantané complet (`SY.ready` pour les profils, `SY.setReady` pour les réglages).
- Profils par défaut vides (« Ninja 1 », « Ninja 2 ») ignorés si la base a déjà des profils. Les données d'avant la synchronisation (sans `updated`) sont fusionnées avec `mergeOld()`.
- Sauvegarde (fichier JSON) : `{app, format, exported, profiles[], settings{qcount, types}}`, lue par `readBackup()`.
  - Lecture tolérante : champ inconnu ignoré, champ absent ou invalide remplacé par défaut. Ajouter un champ ne change pas `format`, mais il faut l'ajouter à `profBody()` et à `cleanProfile()`.
  - Changement incompatible : augmenter `BACKUP.FORMAT`, convertir les anciens formats dans `readBackup()`, ajouter une nouvelle sauvegarde de référence dans `tests/fixtures/`. Ne jamais modifier une référence existante.
  - **Méthode préférée de l'utilisateur : import manuel par Claude Code** plutôt que par le bouton. Lire la sauvegarde, l'adapter au format actuel si besoin, montrer un résumé avant/après, puis, avec son accord, écrire `profiles/<slug>` et `settings/famille` avec les outils `db_*` du serveur `claude-artifacts`, avec `updated` = heure actuelle en ms (sinon les tablettes gardent leur version).
  - Avant chaque republication : sauvegarder la base en ligne (`db_list`) dans `sauvegardes/` (ignoré par git : contient les prénoms des enfants).

## Contraintes du cadre claude.ai
- Bloqués dans l'artifact : `window.print`, `alert/confirm/prompt`, téléchargements par `<a download>`. Utiliser la capacité `downloads` (déjà fait pour la fiche).
- `window.claude.use(name)` peut arriver après le chargement : passer par `withClaude()`.
- Polices : Google Fonts (Andika, Bangers, Playwrite FR Trad) seulement.

## Tests
- Mode sombre : un texte posé directement sur le fond de la page utilise `--text`, `--text-2` ou `--sub`, jamais `--navy` (réservé aux cartes blanches). `tests/contraste.test.js` parcourt tous les exercices et toutes les affiches dans les deux modes : y ajouter tout nouvel écran.
- `npm test` doit passer avant chaque livraison. Un seul fichier : `node tests/run.js anglais`. `run.js` sert la page en HTTP local (`APP_URL`) : en `file://`, Chromium perd souvent `localStorage` au rechargement et les tests échouent au hasard. Le mock de `tests/sync.test.js` doit rester fidèle au contrat de la capacité `db` (objets gelés, `fromCache`, document absent). Ajouter un test pour chaque nouveau type ou générateur.

## Mission du jour et acquis
- **Étoiles** : effort, total `p.stars` jamais diminué. **Rang** : recommence à chaque période (`RANKS`, `STEPS` : 0, 50, 150, 300 étoiles de la période). **Acquis** : `p.suivi`. **Période** : programme scolaire, décidée par le parent.
- `p.periodes` = `{période: {e: étoiles, j: jour où elle a été terminée}}`. Une étoile va à la période de sa question (`gain`). Toujours lire avec `perStars(p)`, qui répartit les étoiles sans période selon `history`. Jônin = 300 étoiles **et** tous les calculs de la période maîtrisés ; jamais perdu ensuite (`j`). Un « dan » par période terminée.
- `p.suivi` = `{clé: [boîte, jour dû]}` ; clés `t:mot` (reconnaître), `l:mot` (lire), `e:mot` (écrire), `x2:addition` (calcul de la période 2). Juste du premier coup au jour dû : boîte suivante, retour après 1, 3, 7, 14, 30 jours. Faux : deux boîtes de moins, retour le lendemain. Maîtrisé à partir de la boîte 3 (trois jours différents).
- `startDay()` : 15 questions = 3 erreurs au plus, 6 mots (7 si l'anglais est décoché ; `pickWords` : dus, étape suivante, nouveaux, puis les plus fragiles ; 3 dictées au plus), 2 questions d'anglais (`pickEn`), 1 question sur le temps (`pickTime` : un des deux exercices les moins faits), le reste en calcul (`pickMaths` : un quart de périodes précédentes). Rejouable sans limite.
- Pauses « toucher et écouter » dans une mission (`nextStep`, `recap`) : nouveaux mots avant les mots ; à la première mission du jour, tableau des nombres avant le calcul (et alphabet s'il n'y a pas de nouveau mot) ; après plusieurs erreurs (`SLIPS`), les mots ratés ou les nombres concernés.
- Titre, pour les parents (`title(quoi, niveau)`) : « Mission École », puis « CP · Période 2 · Mission du jour » ou « PS · Période 1 · Exercices libres ». Chaque mission donne son `name` à `runMission`. Au-dessus de chaque question (`stepLine`) : l'étape s'il y en a, le nom de l'exercice, et sa période si elle est plus ancienne.
- Changement de période proposé (`suggestUp`) seulement si **tous** les calculs de la période sont maîtrisés et si le calendrier scolaire a avancé. L'enfant a besoin de temps : ne jamais pousser plus tôt.
- `p.journal` : `{d, k:'periode'|'acquis', v}`. Dates des mots : `MOTS_LE` / `MOTS_DATES` pour la liste de la classe, `conf().motsLe` pour les mots ajoutés par un parent. Nouvelle liste de la classe : ajouter les mots à `MOTS` **et** leur date à `MOTS_DATES`.
- « Mon ninja » (`ROBOT`, `robotSvg`, `renderRobot`) : portrait par enfant dans `p.look = {partie: choix}`, toujours relu par `cleanLook()`. Pièces originales seulement (pas de coiffure, marque, œil ou emblème de la série).
- « Voir mon évolution » (`renderEvolution(période)`) : les périodes, puis le détail de celle choisie (rangs, calculs maîtrisés, bouton pour s'y entraîner). Pièces par rang (`RANK_GEAR`) : bandeau à partir de Genin, grand rouleau, soleil d'or ; une médaille par dan ; une arme par période (`WEAPONS`). Le portrait garde les pièces du meilleur rang (`bestRank`). Ces pièces sont dessinées derrière ou à côté du ninja : ne jamais cacher ni recolorer ce que l'enfant a choisi (vérifié par un test). Chaque étape doit rester visiblement différente.
- « Les autres ninjas » (`renderNinjas`) : gris tant que l'enfant n'a pas répondu à une de leurs questions (`p.ninjas`). `NINJAS[i][3]` = première période ; les personnages plus âgés et plus expérimentés viennent avec les périodes avancées (`ninja()`, `LV`). Nouveau personnage : l'ajouter à `NINJAS`, `LOOKS` **et** `HEADS`, au même rang.
- Garder rangs, périodes et ninjas indépendants d'un niveau précis (boucles sur `LEVELS`).
- Temps de réponse (`clock`) : `p.temps = {type: 10 derniers temps en s}` et `p.suivi[clé][2]`. Montrés dans l'espace parent seulement, jamais à l'enfant ; sans effet sur les acquis.
- À venir : dictée complète (séries de 10 mots, puis phrases), poésie (texte collé par un parent).

## Petite Section (Luca)
- Référence : programme de l'école maternelle (Éduscol, « À aborder avant 4 ans »). Quantités 2, puis 3, puis 4, par objets, points et doigts ; le chiffre accompagne toujours une quantité dite ou dessinée (demande de l'utilisateur) : dans la consigne quand le nombre est donné, sur les cartes seulement après la réponse, pour qu'il ne remplace pas le comptage. Pas de zéro, pas d'écriture de lettres, pas de clavier.
- Types `ps-*` (`cls:'PS'`, `kind` : `n` quantités, `m` prénom, `o` formes, images et jeux, `v` mots de la classe, `e` anglais, `t` temps, `a` avec un adulte), questions `soft` : consigne toujours dite, un seul essai, puis la réponse est montrée et dite (`sol`, `solSay`) et la mission continue seule. Jamais de ton négatif. La consigne dit le geste (« Touche… ») : rien à faire glisser.
- `startPS` : 5 questions (une quantité, un mot de la classe, un mot anglais, une question au choix parmi quantités, jeux, temps et prénom, puis une activité avec un adulte : bouger, chercher, tracer, disque du temps). `PS_LAST` évite de reprendre les exercices de la mission précédente.
- Modes propres : `give` (boîte), `pop` (ballons), `hide` (mémoire), `adult` (validé par un parent, « Une autre fois » sans reproche) ; `drum` : coups joués après la consigne (`sayQ`), le tambour bouge aussi.
- Images : emojis (`PICS`, `CRIES`, `PSOBJ`) pour les quantités, intrus, cris et mémoire ; pour le reste, voir « Images ».
- Données : Pas de `suivi`, `revoir` ni `temps` ; seulement `stats`, étoiles, rangs et ninjas de la période 1.
- Rangs : `PS_STEPS` (0, 10, 40, 100 étoiles) ; Jônin sans calculs à maîtriser. Toujours lire les seuils avec `steps(niveau)`.
- Prénom et lettres viennent du nom du profil (premier mot, en majuscules).
- Écran court et accompagné : `IDEAS` propose une activité sans écran à la fin de chaque mission et dans l'espace parent.

## Images
- **Iconoforge**, https://iconoforge.forge.apps.education.fr/ : 6 079 dessins SVG (31 décembre 2026), tous CC0 (aucune condition ; crédit apprécié), faits avec une IA et relus par l'auteur et des collègues. Plateforme du ministère de l'Éducation nationale. **À consulter d'abord** pour tout nouveau thème.
- Chercher : `catalogue/index.json` (`t.fr` titre, `m.fr` mots-clés, `l` licence, `p` ce qui se règle), puis `catalogue/fiches/<id>.json` (`licence`, `fichiers.svg`). Chercher aussi par synonyme : « chausson » s'y appelle `pantoufles`. Mode d'emploi du site : `llms.txt`.
- Les images sont **copiées** dans l'appli : l'artifact ne peut rien charger d'un autre site. Le site demande de compter les usages (`compter.js`) : non fait, pour ne rien envoyer depuis les tablettes des enfants.
- `images/images.json` = correspondance clé de l'appli → image, avec les retouches ; `images/iconoforge/` = originaux ; `images/maison/` = nos dessins dans le même style. `node outils/images.js` enlève le fond, retouche, cadre en carré, allège et écrit `IMG` dans `<script id="images">` de `index.html` (ne jamais modifier ce bloc à la main ; ne pas le lire en entier, environ 1,3 Mo). `--prendre` télécharge les originaux manquants, `--structure <id>` donne les numéros d'éléments pour `sans` et `garde`. Demande `svgo` (`npm install`).
- **Images composées** (`calques` dans `images.json`) : quand la banque n'a pas le mot seul, on assemble des parties d'originaux et nos dessins. Options décrites en tête de `outils/images.js` : `prends` (numéros d'éléments), `t` (placement), `teinte`, `couleurs`, `trou`, `coupe`, `dessus`, `cadre`.
- **Nos dessins** (`images/maison/`) : même style que le site. Règles : `consignes-dessin.txt` sur Iconoforge. Aplats et dégradés doux, pas de contour sombre, lumière en haut à gauche, palette du site (marine #2D4263, bleu #5E88AF, ciel #A9C6DA, sarcelle #1F6660, sauge #8FAA8C, terre cuite #C2583B, ocre #DDA23A, paille #F0D48A, bois #A87849 / #7E5635, blanc #FAF8F4), les mains tiennent vraiment les objets.
- `art(clé)` montre `IMG[clé]`. Les anciens dessins au trait bleu (`ART`) sont supprimés : toutes les images de mots ont le même style.
- Choix : un seul objet, sans décor, au singulier si le mot l'est (une moufle, pas la paire). Un paysage ou une scène ne convient pas à un enfant de 3 ans : on ne sait pas quelle partie est le mot. Garder un seul style, sinon l'image différente se remarque.
- Correspondances à retenir (clé = image) : chaussure = `chaussures-de-ville`, bermuda = `short`, chausson = `pantoufles`, silex = sept `biface` teintés sur fond noir (demande de l'utilisateur : comme la collection de silex taillés de la fiche de Luca), sagaie = `propulseur-et-sagaie`, auroch = `taureau` sans son anneau, robe brun-noir et ligne claire sur le dos (l'aurochs en est l'ancêtre ; pas d'aurochs dans la banque ; la photo de la fiche montre en fait un bison d'Europe, `bison-d-europe` existe), nuage = `pluie` sans les gouttes, polo = `t-shirt` avec un col ajouté. Chemise de nuit : dessin à nous.
- Manques de la banque et solution retenue :
  - dessins à nous : grotte, fourrures, s'habiller (pull enfilé par la tête, comme sur la fiche), chemise de nuit ; `paroi` (rocher) et `buisson` servent de fond ;
  - tirés d'une scène : feu (`feu-de-camp`), hutte (`campement-paleolithique`), Cro-Magnon (trois personnes de `campement-de-chasseurs-cueilleurs`), peinture rupestre (`grotte-ornee`), empreintes (`peindre-dans-une-grotte`), repasser (`repasser-le-linge`) ;
  - assemblés : chasser (personne + `mammouth-laineux`), pêcher (personne, harpon et `truite-qui-saute`), cueillir (personne + buisson), coudre (`broder` + tissu rouge), j'ai faim et j'ai soif (`portrait-petit-garcon` + `hamburger` ou `verre-eau`) ;
  - retouchés : boutonner (`action-s-habiller` cadré sur les mains), troué (`chaussettes` + orteil), taché, déchiré et froissé (`contraire-propre-sale`) ;
  - le moins réussi : froissé (plis en facettes), à refaire si une meilleure base apparaît.
- Pistes : remplacer les emojis de `PICS`, `CRIES`, `PSOBJ` ; mot ↔ image au CP ; horloges, fractions, jetons et schémas réglables pour les maths ; `coloriage` (version en contours) pour les fiches à imprimer.

## Mots de la classe et anglais
- `THEMES` : mots des fiches de Luca (décembre 2026 : la préhistoire, les vêtements), avec `p` = première période (1 : visibles quelle que soit la période réglée). Nouvelle fiche : un thème dans `THEMES` et ses images (voir « Images ») ; l'affiche « Toucher et écouter » se crée seule. `f` (famille) : mots qui se ressemblent, jamais proposés ensemble (basket / chaussure).
- Ne pas reprendre les images des fiches (éditeur).
- `EN` : mots anglais. `ps: true` = fiche de Luca ; le reste (couleurs, 11 à 20, salutations, autres animaux) est un choix pour le CP, sans liste de la classe : à remplacer ou compléter quand elle arrivera.
- Deux formes : écouter et toucher l'image, ou dire le mot et un parent valide (`tell`, `setupTell`). La réponse est toujours **écrite pour le parent** : tout de suite en Petite Section, après « J'ai répondu » au CP (il sait lire).
- Types `en-*` (`subj:'en'`, CP), faits à partir d'un mot par `ASK` ; dans `p.revoir` comme `{t, w}` ; pas de `suivi`. Missions marquées `s:'en'`. Mission du jour : groupe de la semaine (`EN_WEEKS`, `enWeek`), mots toujours écoutés avant.
- Voix : `say()` accepte une liste, où `{en: '…'}` est lu par une voix anglaise (`enVoices`). Sans voix anglaise sur l'appareil (`noEnglish`), le mot est écrit pour le parent.

- Affiches par thème : mots groupés en noms, verbes, adjectifs (`KINDS`, `group`) ; le bouton lance une séance sur ce seul thème (`startPS(…, theme)`, `ONLY`).
- Ombres (`SHADES`) : seulement des silhouettes faciles à distinguer (la sagaie est trop fine), toutes dans `IMG`. `ps-ombre`, `ps-ombre-inv`, et `ps-paires` (mode `match` : toucher une image, puis son ombre ; un trait de la même couleur que les cadres relie les deux, `linker` : à reprendre pour tout exercice où l'on associe plusieurs éléments). Couleurs : `COLS`, `ps-couleur`, `ps-couleur-dire`.

## Le temps (heure, jours, mois, saisons)
- Demande de l'utilisateur : apprentissages « hors école » pour les deux enfants. Au CP, sujet à part (`subj:'tps'`, types `tps-*`) : étoiles oui, mais ni `suivi`, ni calcul maîtrisé, ni condition de rang. Erreurs dans `p.revoir` avec période et graine, comme les maths (`byWord` distingue français et anglais).
- Programme de mathématiques du cycle 2 (2024, d'après le résumé d'une recherche, texte officiel non relu) : au CP, heures entières seulement, placer les aiguilles, relier une heure à un moment de la journée, sans période imposée ; demi-heures et quarts d'heure au CE1. Donc pas de demi-heure pour l'instant.
- Petite Section : moments de la journée, « et après ? », saisons. Les jours : à écouter ou chanter seulement (affiche), jamais en question ; ni mois ni heure.
- Le temps est montré en rond et tourne toujours dans le sens de l'horloge : `clock12` (petite aiguille orange, grande aiguille marine ; `arc` = heures qui passent, `from` = les aiguilles tournent), `ring` (jours, mois ; couleur des mois = saison), `wheel` (quatre moments, Petite Section), `ps-disque` (mode `timer` : le disque se vide en 15 à 30 s).
- `q.after` remplace le dessin une fois la réponse donnée. Modes `set` (toucher le nombre, puis OK) et `order` (toucher dans l'ordre ; `mixed` = ordre affiché, jamais déjà rangé).
- Contenus : `MOMENTS` (heure de 0 à 23 ; deux réponses proches de moins de 3 h ne sont jamais proposées ensemble), `MONTH_MARK` (fête ou repère de chaque mois ; seules les fêtes à mois fixe, `FIXED`, sont demandées : ni Pâques ni vacances), `CLUES` et `SEASON_PIC`. Mois et saison : ne demander que les mois du milieu, une saison commence vers le 21.
- Pistes : demi-heures, minutes, date du jour, anniversaires, fiche d'horloges à imprimer.

## Français
- Choix Maths / Français / Anglais / Temps dans « Exercices libres » (`S.subject`, par appareil) ; mêmes profils et mêmes étoiles. Types préfixés `fr-` avec `subj:'fr'` ; missions de français marquées `s:'fr'` dans `history`.
- `MOTS` : les 33 mots outils de la classe (photo du 28 décembre 2026). Nouveaux mots de la classe : les ajouter à `MOTS`. Les mots ajoutés par un parent sont dans `conf().mots` (par enfant, synchronisés) ; `allWords()` réunit les deux.
- Dictée (`fr-ecrire`) : volontairement simple pour l'instant (écouter, écrire sur papier, « J'ai fini », le mot s'affiche, un parent valide). Clavier ou écriture à l'écran : plus tard.
- Écriture attachée (police Playwrite FR Trad, classe `.att`) : **réservée** aux cartes de mots (`conf().ecriture` : `script`, `attache`, `mixte`), à l'écran « Toucher et écouter », au corrigé de la dictée et à la fiche d'écriture (`writingSheet`). Jamais pour les consignes, les maths ou les menus.
- « Entraînement complet » (`startMission(null,true)`) : `FULL_EACH` questions de chaque exercice activé, dans l'ordre de `TYPES` ; ne dépend pas de `qcount`.
- « Toucher et écouter » (`POSTERS`, `renderPoster`) : alphabet, nombres, mots. Jamais noté. Invite à toucher 5 cases avant de continuer, sans bloquer. Sert aussi d'échauffement (`after`) à l'entraînement complet et aux séances ciblées.
- « Mots à ne pas confondre » (`FOCUS`, `startFocus`) : 10 questions avec les seules cartes du groupe. `fr-lettre` (p ou q) est un type `focus:true`, absent des missions ordinaires et des cases à cocher.
- Rattrapage : `p.revoir` = `{t, w}` (français) ou `{t, l, n}` (maths : période et graine, la question revient à l'identique tant que son générateur ne change pas). Ajouté si la question n'est pas juste du premier coup, retiré si elle l'est en rattrapage ; 40 au plus ; sans « dessin ». Missions marquées `r:1`, ignorées par la proposition de changer de période.
- Un type de français sur un mot se définit dans `ASK` (`(mot, cartes)`).
- Après une réponse : phrase tirée de `PRAISE`, `RETRY` (peut réessayer) ou `MISSED` (réponse montrée), dite si « Sons et voix » est coché. Suite automatique après `PAUSE` (2 s) et jamais avant la fin de la phrase.
- Consigne de `fr-lettre` : ne doit contenir aucun mot du groupe p/q.
- Texte lu : jamais de point juste après un mot outil (« ma. » est lu « mardi »).
- Voix : `frVoices()` classe les voix de l'appareil ; choix du parent dans `settings.voice` (par appareil).
- Pistes : son ↔ lettre, syllabes, reconstituer un mot, mot ↔ image, compléter une phrase.

## Explications de calcul
- `lineSteps(op,a,b)` (passage par la dizaine, droite graduée) et `colSteps(op,a,b)` (retenue ; soustraction par échange d'une dizaine contre dix unités) renvoient des étapes `{t, h}`.
- Une question avec `calc:[op,a,b]` a le bouton « Explique-moi » : autre exemple avant la réponse, vrai calcul après une erreur.
- Référence de progression : « Devoirs de calcul mental » de la classe (PDF, CM1 à CM120, 24 par période). `manque`, `decomposer`, `trois`, `egal`, `addPair`, `subPair` et `doubles` la suivent. Paolo : autour de CM50 fin décembre 2026.
- Écarts connus avec les textes français (Éduscol) : moitiés en période 5 comme dans le PDF (repères 2019 : période 2 au plus tard) ; colonnes dès la période 2 (repères 2019 : additions posées en période 4 au plus tard, soustractions au CE1).
- `decomposer` : les nombres sont toujours **écrits en chiffres** (demande de l'utilisateur : déplacer des objets est trop facile). Périodes 1 et 2 : une seule décomposition, soit un nombre donné (`blanks`), soit les deux libres (`setupSplit`, toute paire juste sans 0). À partir de la période 3 : trois façons ; 3 + 5 et 5 + 3 comptent pour une seule ; une répétition n'est pas une erreur ; « Je ne trouve plus » : une aide d'abord, puis les réponses. `aid` (`setupAid`) : shurikens à déplacer, fermés au départ, sans jamais afficher les nombres.
- Reconnaître un nombre (`ecouter`, `mot`, `distract`) : quatre choix, dont toujours l'inverse dizaines / unités (43 : 34 ; 30 : 13 ou 23 ; 4 : 40), même au-delà des nombres de la période, puis un nombre facile à confondre (40, 30, 14, 13…) et un plus facile. Demande de l'utilisateur.
- `doubles` : trois formes à parts égales (6 + 6 = …, double de 6 = …, double de … = 12).
- Période 2 : ajouter ou retirer 2 à 9, sans calcul de ±1, résultats surtout jusqu'à 20 (environ 1 calcul sur 15 au-dessus) ; colonnes sans retenue. Retenue dès la période 3, échange en période 5.
