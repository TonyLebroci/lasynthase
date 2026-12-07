# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

Static marketing website (in French) for La Synthase, a business offering home-based personal chef,
personal training, and massage therapy services in the Québec City area (and Victoriaville). No
framework, no build step, no package manager — plain HTML/CSS/JS served as static files.
Since 2026-11-05 a small Cloudflare Worker (`src/worker.js`) + D1 database adds a **member area**
(accounts and learning modules) — see « Espace membre » below.

## Repository layout

- `public/` — **everything that is published**. All site files live here.
- `wrangler.jsonc` — Cloudflare Workers deployment config (repo root, not published).
- `src/worker.js` — the member-area Worker (repo root, not published).
- `migrations/` — D1 schema for the member area.
- `CLAUDE.md` / `AGENTS.md` — agent guidance (repo root, not published).

Anything placed inside `public/` becomes publicly reachable. Never put notes, credentials,
or drafts there.

## Development

There is no build/lint/test tooling in this repo. To preview the site locally, serve the
`public/` directory with any static file server, e.g.:

```bash
python3 -m http.server 8765 --directory public
```

Then open `http://localhost:8765/index.html`. Since pages use relative links (`index.html`,
`services.html#chef`, etc.) and no absolute routing, opening the files directly (`file://`) also
works for quick checks, but prefer a local server to match production behavior.

## Espace membre (2026-11-05)

Demande de Tony : un bouton qui mène à une page de connexion / création de compte, un espace
avec des modules d'apprentissage, et un premier module interactif sur la zone 2.

- **PORTE UNIQUE (2026-11-25, demande de Tony) — prime sur les puces plus bas.** « Les seuls comptes qui
  peuvent être créés sont ceux de mes athlètes, qui me paient. » L'espace s'ouvre par **Cloudflare Access**
  (courriel + code, aucun mot de passe), la même application Access que l'app d'entraînement
  (`olympiatoppen-app`, équipe `ancient-mouse-d974`, règle « Tony et Max ») : une seule connexion pour les
  modules et le tableau de bord (`app.lasynthase.ca`). Ajouter un athlète = ajouter son courriel à la règle
  d'Access (Claude, dans le tableau de bord Cloudflare) ; forfait Zero Trust Free, 50 places.
  `src/worker.js` vérifie le jeton signé (`Cf-Access-Jwt-Assertion`, secrets `ACCESS_EQUIPE` et `ACCESS_AUD`,
  même code que `olympiatoppen-app/tableau/acces.ts`) ; sans identité : 403 « Espace réservé » (pages) ou
  401 (API), jamais ouvert par défaut. Le compte D1 est créé à la première visite (nom vide, `mot_de_passe`
  = « acces »). `/api/inscription`, `/api/connexion`, `/api/mot-de-passe/*` → 410 ; mots de passe, Resend et
  « mot de passe oublié » retirés du code (historique git). Effacer son compte : écrire SUPPRIMER (efface la
  progression ; l'accès se retire dans Access). « Mon espace » a une section « Mon entraînement » (liens
  `a[data-app]`, réécrits par le Worker vers `URL_APP`, par défaut `https://app.lasynthase.ca`). Destinations
  Access à couvrir : `tony.lasynthase.ca/espace*`, `/modules`, `/api/moi`, `/api/progression`, `/api/compte`.
  Essai local : `npx wrangler dev --port 8813 --var ACCES_DEV_COURRIEL:<courriel> --var URL_APP:http://127.0.0.1:8812`
  (localhost seulement). Conséquence : une vérification en ligne d'un module demande une vraie connexion
  (code reçu par courriel) ; Claude vérifie en local, Tony confirme en ligne.
- **Module ouvert à tous (2026-11-26, décision de Tony, option C)** : un seul module sert d'échantillon pour
  attirer des athlètes, la zone 2, servi à **`/gratuit/zone-2`** (et sa fiche à `/gratuit/fiches/zone-2.pdf`)
  par le Worker à partir du même fichier que `/modules/zone-2` (aucune copie). Liste fermée `MODULES_GRATUITS`
  dans `src/worker.js` ; hors liste → 404. La page reçoit `data-visiteur="1"` sur `body`, sans `noindex`, avec une
  canonique ; `js/module.js` n'appelle alors aucune API et ne sauvegarde rien ; `.encadre-visiteur` (invitation à
  écrire) s'affiche, `.membre-seulement` se cache. `/modules/` reste entièrement réservé : aucune exception dans
  Access. Dans le plan du site. Ouvrir un autre module = l'ajouter à `MODULES_GRATUITS` (décision de Tony).
  Note : `06 Décisions/Décisions/2026-11-26 — Plateforme d'apprentissage ouverte ou réservée.md`.

- **Serveur** : `src/worker.js`. `wrangler.jsonc` → `run_worker_first: ["/api/*", "/espace*", "/modules/*"]` :
  seules ces adresses passent par le Worker, tout le reste est servi en statique comme avant.
  `/espace*` et `/modules/*` exigent une session ; sinon 302 vers `/connexion.html?retour=…`.
- **Base** : D1 `lasynthase-comptes` (liaison `DB`), schéma dans `migrations/0001_comptes.sql`
  (utilisateurs, sessions, progression, tentatives). Mots de passe en PBKDF2-SHA-256
  100 000 itérations (plafond des Workers) ; la base ne garde que le SHA-256 du jeton de session.
- **Témoins** : `ls_session` (HttpOnly, la vraie session, 30 jours) et `ls_connecte=1` (lisible
  par `main.js`, sans secret : il change « Connexion » en « Mon espace » dans l'en-tête). Ils ne
  sont posés qu'à la connexion : le site reste sans témoin pour les visiteurs, donc toujours sans
  bannière. Décrits dans `confidentialite.html#compte` ; à garder à jour si ça change.
- **Protection** : toute requête qui modifie (POST/PUT/DELETE) doit être en JSON et, si `Origin`
  est présent, de même origine. 8 mauvais mots de passe en 15 min par courriel + IP → 429.
- **Mot de passe oublié** (2026-11-19, demandé par Tony : « il ne faut pas que ça passe par moi ») :
  `POST /api/mot-de-passe/oubli` envoie un lien `/reinitialisation#jeton=…` (jeton dans le fragment,
  jamais envoyé au serveur avec la page ; la page le retire de l'adresse). Valide 30 min, une seule
  fois (`DELETE … RETURNING`), un seul lien actif par compte ; table `reinitialisations`
  (`migrations/0003`), SHA-256 seulement. Même réponse que le compte existe ou non ; envoi après la
  réponse (`ctx.waitUntil`). `POST /api/mot-de-passe/nouveau` change le mot de passe, ferme toutes
  les sessions, en ouvre une neuve. Limites : 3 demandes par courriel et 10 par IP à l'heure.
  Envoi par **Resend** (secret `RESEND_API_KEY`, domaine lasynthase.ca vérifié chez Resend ;
  expéditeur `noreply@lasynthase.ca`, réponse à contact@, modifiable par la variable
  `COURRIEL_EXPEDITEUR`). Sans le secret : 503 en ligne ; en local, le lien s'affiche dans la
  console de `wrangler dev`. Resend est nommé dans `confidentialite.html`.
- **Pages** : `connexion.html` (avec le formulaire « mot de passe oublié »), `reinitialisation.html`, `espace.html`, `modules/<id>.html` ; feuille `css/espace.css` ;
  scripts `js/compte.js` (connexion, espace), `js/module.js` (moteur générique des modules :
  étapes `<section class="etape" data-titre>`, questions `.question[data-bonne]` ou
  `[data-type="nombre"][data-min][data-max]`, sauvegarde `PUT /api/progression/<id>`),
  `js/<id>.js` pour les outils propres à un module. Ces pages ont `noindex` et ne vont **pas**
  dans le sitemap.
- **Ajouter un module** : copier `modules/zone-2.html`, changer `data-module`, écrire les étapes
  et les questions (contenu tiré du coffre, sources citées, rien d'inventé), ajouter sa carte
  dans `espace.html` avec `data-module` et `data-total` = nombre d'étapes + nombre de questions.
  Mettre aussi `data-sujet` sur `#module` (« de la zone 2 », « du seuil ») : il termine le message
  du bilan des questions. Modules en ligne : `zone-2` (module 1), `seuil` (module 2, 2026-11-19), `30-15` (module 3, 2026-11-20), `vo2max` (module 4, 2026-11-22), `sprint` (module 5, 2026-11-25).
- **Modules courts (règle de Tony, 2026-11-23)** : « j'ai horreur des cours trop longs pour rien et de la
  dilution de valeur ». Simples, concis, pertinents : 5 étapes de contenu au plus, une idée par étape,
  les graphiques qui portent le message seulement, 1 outil au plus, 6 questions environ. Couper les
  nuances secondaires, garder la rigueur (sources, établi contre hypothèse). Les modules 3 et 4 ont été
  raccourcis ainsi le 2026-11-23 (générateurs gardés hors du dépôt : la page HTML fait foi).
- **Fiche à garder (2026-11-23)** : chaque module finit par une fiche PDF d'une page, noir et or, que
  le membre télécharge (bloc `.encadre-fiche` à la fin de la dernière étape, lien `fiches/<id>.pdf`).
  Contenu dans `outils/fiches/fiches.py` (dictionnaire `FICHES` : l'essentiel en 3 points, 3 repères
  qui expliquent le concept — pas de résultats d'études en %, demande de Tony —, une figure reprise de la
  page du module, « À retenir » en une phrase, sources courtes ; fiche légère, beaucoup d'air) ; générer avec
  `python3 outils/fiches/fiches.py [<id>]` (Chrome sans interface) → `public/modules/fiches/<id>.pdf`,
  servi derrière la connexion comme les modules. Le script refuse une fiche de plus d'une page. La fiche
  ne dit rien que le module ne dit pas : changer un module = régénérer sa fiche.
- **Modules en note (2026-11-26, demande de Tony : peaufiner un module déjà en ligne)** : chaque module a sa
  copie de travail dans `Modules en note/Module N — <titre>.md` (hors `public/`, jamais servie), produite
  par `python3 outils/module-en-note.py <id>` à partir de la page. **La page HTML reste la seule source
  publiée** ; la note en est le miroir lisible, où Tony écrit (nouvelle section, mot changé, idée en vrac
  marquée « À FAIRE : »). Outils et graphiques n'y figurent que par leur titre, leur consigne et leurs cartes.
  Quand Tony dit **« publie le module <nom> »** : (1) voir ses changements avec `git diff` sur la note (ou
  comparer à `python3 outils/module-en-note.py <id> --stdout`) ; (2) les reporter dans la page, aux règles des
  modules (concis, sources, rien d'inventé ; un « À FAIRE » se rédige et se source, ou se signale) ; mettre à
  jour « Étape N sur M », `data-total` de la carte dans `espace.html`, et la fiche PDF si l'essentiel change ;
  (3) vérifier en local ; (4) régénérer la note (elle redevient le miroir exact), commit page + note ; (5) push
  seulement avec l'accord de Tony. Un nouveau module = générer sa note dès sa mise en ligne.
- **Le bouton de l'en-tête** (`a.btn-compte[data-compte]`, juste avant `.nav-toggle`) est dans
  **toutes** les pages : toute nouvelle page doit le reprendre (chemin `../` dans `articles/`
  et `modules/`, `/` dans `404.html`).
- **Essai local** (le serveur Python ne suffit plus pour l'espace membre) :
  ```bash
  npx wrangler d1 migrations apply lasynthase-comptes --local   # une fois
  npx wrangler dev --port 8787                                   # http://127.0.0.1:8787
  ```
- **Mise en ligne** : la base D1 distante existe depuis le 2026-11-05 (identifiant dans
  `wrangler.jsonc`, tables créées). Toute nouvelle migration : l'appliquer avec
  `npx wrangler d1 migrations apply lasynthase-comptes --remote` **avant** de pousser `main`.

## Candidature au projet pilote en endurance (2026-11-11)

Demande de Tony : une vidéo Facebook renvoie vers un questionnaire ; 5 athlètes retenus pour un
pilote de 4 à 6 mois (Olympiatoppen Open, `04 Projets/olympiatoppen-open/Plan directeur.md`). Le
questionnaire bâtit l'objectif comme un coach (GROW, seuil/cible/rêve, objectifs de processus,
WOOP et plans si-alors, échelles d'importance et de confiance) et affiche à la fin un bilan, la
structure de l'objectif, que la personne soit retenue ou non.

- **Page** `public/objectif.html` (`/objectif` depuis le 2026-12-06, avant `/candidature` ; `noindex`, hors sitemap), `css/candidature.css`,
  `js/candidature.js`. Une étape à la fois ; réponses gardées dans le navigateur (localStorage)
  jusqu'à l'envoi ; un champ vide est signalé, pas bloquant (la complétude sert à la sélection).
  Le bilan est construit dans le navigateur, **toujours par `textContent`** (texte de la personne).
- **Aucun champ de santé** (règle de la section « Privacy note ») ; la page le dit.
- **Serveur** : `POST /api/candidature` (sans compte), table D1 `candidatures`
  (`migrations/0002_candidatures.sql`), une ligne par courriel (un nouvel envoi remplace),
  champ piège `site_web`, 5 envois par heure et par IP, 40 Ko au plus.
- **Version 2 (2026-11-11, demandée par Tony)** : raccourcie à 5 étapes (objectif, point de départ,
  écart, engagement, obstacles et motivation), 15 minutes. « Terminer l'épreuve » ou « un chrono » :
  seuil/cible/rêve seulement pour le chrono ; temps limite et « comment terminer » pour terminer.
  Un seul pourquoi, intrinsèque. Critères du projet : intervals.icu + ceinture cardiaque ou capteur
  de puissance. Le bilan formule l'objectif en **SMART** (phrase + grille S-M-A-R-T). Clé du
  navigateur `ls-candidature-pilote-v2` ; la version est gardée dans la colonne `version`.
  Précisé ensuite par Tony : capacités en **force / ni l'un ni l'autre / faiblesse** (valeurs 5, 3, 1) ;
  les trois habitudes deviennent des **actions de confiance** (pas forcément de l'entraînement :
  douche froide, méditation, journal) ; exemple si-alors pour des athlètes déjà disciplinés (ne pas
  pousser à s'entraîner fatigué) ; **pas de blocs d'entraînement dans le bilan** (Tony ne veut pas
  d'un plan avant de connaître l'athlète) ; citation personnelle possible (« Ma propre citation… »).
- **Version 3 (2026-11-11, révision par quatre experts, go de Tony)** : clé `ls-candidature-pilote-v3`.
  Retirés : importance sur 10 et sa relance, séance longue, durée maximale, musculation (vont à
  l'accueil des retenus), 4 cases d'engagement → une seule (`engagements: ["tous"]`), « dernier
  abandon » (fusionné dans `obstacle`). Ajoutés : `jalon` (6 à 8 semaines) et `soutien` (qui va le
  savoir). Actions de confiance : 2 dans l'entraînement, 1 libre. Leviers : faiblesses de l'étape 2
  en premier. SMART : A = **Ambitieux**, R = **Rétroaction** (jalon + séance étalon). Fiche du matin :
  actions, puis jalon (daté à l'envoi + 8 semaines), puis la cible seulement ; modes `dense` (> 330
  caractères) et `tres-dense` (> 520) pour tenir sur une page. `candidatures.mjs` note encore la v2.
  Détail : `04 Projets/olympiatoppen-open/Révision du questionnaire — 2026-11-11.md`.
- **Garder ou envoyer (2026-11-11, demande de Tony)** : à la dernière étape (« Vos fiches »), la
  personne choisit `mode_fin` : **garder** (aucune requête au serveur, `etat.garde` dans le
  navigateur, seul le prénom est demandé) ou **envoyer** (coordonnées et trois cases, puis
  `POST /api/candidature`). Le questionnaire se présente d'abord comme un outil pour bâtir son
  objectif ; la candidature est une option. Après « garder », le bouton « Poser ma candidature »
  ramène à la dernière étape. Ne jamais faire partir quoi que ce soit en mode garder.
- **Version 4 (2026-11-19, demande de Tony : « rien n'est sauvegardé »)** : les réponses vivent
  dans l'onglet (`sessionStorage`), effacées à sa fermeture ; les anciennes clés `ls-candidature*` du
  `localStorage` sont effacées au chargement. La candidature n'envoie que **prénom, courriel et la
  phrase SMART** (`phraseSmart`) ; plus de nom ni de région. Le serveur refuse un envoi qui contient
  `reponses` et ne garde que `{ objectif }` (version 4, complétude 0). `candidatures.mjs` affiche
  l'objectif des v4, sans note sur 100. Les puces plus bas sur l'envoi des réponses valent pour v1 à v3.
- **Version 5 : candidatures du 21 au 28 novembre 2026 (2026-11-19, Tony)** : 3 places **choisies par
  Tony** le 29 nov. à partir de l'objectif, à **30 $ par mois** (prix du pilote). Un tirage au sort a été
  préparé puis abandonné le même jour (payer pour un prix gagné pose problème devant la Loi sur la
  concurrence) ; le règlement `concours.html` est retiré (il reste dans le commit 13f6dd1). Fenêtre :
  21 nov. 2026, 0 h, au 28 nov., 23 h 59, heure de l'Est (`OUVERTURE_CANDIDATURES`/`FERMETURE_CANDIDATURES`
  dans `src/worker.js`, mêmes dates dans `js/candidature.js`) ; hors fenêtre, l'option d'envoi est fermée
  et le serveur répond 403. L'athlète inscrit lui-même son objectif (`objectif_smart`, prérempli par
  `phraseSmart`). Cases : majeur et au Québec, consentement, critères, candidature (30 $/mois, rien de
  payé ni signé avant un appel) ; facultative `liste_attente` (place libérée, ouverture à tous). Lecture :
  `node outils/candidatures.mjs --selection --nom` ; `--liste-attente`. Essai local d'une date :
  `wrangler dev --var CANDIDATURE_DATE_ESSAI:<ISO>` (jamais en ligne).
- **Version 6 (2026-11-27, Tony) — prime sur la version 5** : plus de période de candidature, plus de prix,
  plus de places ni de liste d'attente. L'option d'envoi devient « Envoyer mes informations à Antoine Corbeil
  pour qu'il me contacte », ouverte en tout temps (fenêtre retirée de `js/candidature.js` et de `src/worker.js`).
  Cases : majeur et au Québec ; confidentialité (« pour qu'il me contacte ») ; prêt à créer un compte
  intervals.icu (plus d'exigence de ceinture ni de capteur) ; rien de payé ni signé avant un appel. Conservation :
  12 mois après le dernier échange sans suite (`confidentialite.html`). Colonne `version` = 6.
  **Fiche du matin (même jour, Tony : « random, pas motivant »)** : les actions de confiance en sont retirées
  (elles restent dans la fiche détaillée) ; à leur place, « Le jour J », la scène décrite par la personne
  (`jour_j`, phrases entières jusqu'à 230 caractères, `court()`). Ordre : objectif, date, jour J, jalon, cible,
  pourquoi, plan, citation. Mesuré : réponses normales et longues sur 1 page ; réponses extrêmes 10,6 po
  (2 pages, contre 11,9 po avant).
  **Fiche du matin = un PDF à lui seul (même jour, Tony)** : bouton « Télécharger ma fiche du matin (PDF) »
  (au-dessus de la fiche, dans `.a-imprimer` avec la consigne frigo / miroir de salle de bain, et en bas).
  `telechargerFicheMatin()` : copie de la fiche dans `.fiche-pdf` (8,5 × 11 po hors écran) avec les règles
  `@media print` reprises par `stylePdf()`, dessin par `js/html2canvas.min.js` (1.4.1, MIT, hébergé ici, chargé
  au clic), puis PDF d'une page écrit par `pdfDepuisJpeg()` ; toujours 1 page Letter (réduite si besoin).
  Rien ne quitte le navigateur. Piège : la règle `img { display: block }` de `style.css` fausse la ligne de base
  de html2canvas (texte trop bas) ; `stylePdf()` la corrige pour son image GIF de mesure. Échec → fenêtre
  d'impression. La fiche détaillée reste par la fenêtre d'impression ; `.systeme` et `.a-imprimer` masqués à
  l'impression.
- **Version 7 (2026-11-29, Tony : post Facebook publié) — prime sur les versions 5 et 6 jusqu'au 5 déc.** :
  projet pilote ouvert au public, **3 athlètes accompagnés gratuitement pendant 3 mois**, candidatures
  jusqu'au **5 décembre 2026, 23 h 59** (heure de l'Est ; `FIN_PILOTE` = 6 déc., 5 h UTC, dans
  `js/candidature.js` et `src/worker.js`). Bandeau en haut, option « Poser ma candidature au projet pilote »,
  case « il s'agit d'une candidature » ; textes de la v6 dans les attributs `data-apres-pilote` : après la
  date, la page revient d'elle-même à la demande de contact (bandeau masqué). Le serveur ne ferme rien :
  `version` = 7 avant la date, 6 après. Sélection : `node outils/candidatures.mjs --selection --nom`
  (versions 5 à 7 reçues avant la date).
  **Tirage (même jour, Tony)** : plus de 3 candidatures → 3 places tirées au sort le **8 décembre 2026**
  (`node outils/candidatures.mjs --tirage --nom` ; l'ordre sert de liste de rechange). Règlement
  `public/concours.html` (`/concours`, noindex) : valeur 450 $ par place (3 × 150 $, prix visé), question
  d'habileté pour les tirés (Code criminel, art. 206), chances et valeur annoncées (Loi sur la concurrence).
  Le tirage abandonné le 2026-11-19 l'était parce que les gagnants payaient : le pilote est gratuit.
- **Adresse `/objectif` (2026-12-06, Tony) — prime sur les mentions de `/candidature` ci-dessus** : « une page que
  je vais envoyer à tous ceux qui me contactent pour être entraîné ». Le questionnaire est `public/objectif.html`
  (`/objectif`), lié nulle part sur le site, `noindex`, hors sitemap : Tony envoie le lien. Ne jamais y ajouter de
  lien depuis une page publique. L'ancienne adresse `/candidature` (et `.html`, post Facebook du 29 nov.) → 302 vers
  `/contact.html` (`ancienneCandidature` dans `src/worker.js`, `/candidature*` dans `run_worker_first`) ; les liens
  restés vers `candidature.html` (règlement, bas des modules) y mènent aussi. Feuilles `css/candidature.css` et
  `js/candidature.js` inchangées. Pas de clé ni d'Access (choix de Tony) : la page est discrète, pas secrète.
- **Page épurée (2026-11-27, Tony)** : en haut, seulement « Mesurer. Analyser. Optimiser. » et la phrase
  des 15 minutes et des 2 fiches motivationnelles. Puis, avant la première question, « Le système en
  bref » (section `.systeme`, hors du formulaire) : six gros points (philosophie, structure, analyse,
  suivi, accès, avantages), dictés par Tony le 2026-11-27 (détail : Plan directeur d'Olympiatoppen Open,
  « Ce que le site promet » ; piliers : `olympiatoppen-open/Les trois piliers.md`) ; ni prix, ni places,
  ni dates ; la séance étalon n'y est pas expliquée.
  Retirés : l'étape d'accueil « Le projet » (le questionnaire commence à l'étape 1) et le paragraphe
  des sources ; reste la mention « non affilié ». L'option de candidature de la dernière étape reste
  (elle se ferme seule après le 28 nov.).
- **Les fiches sont privées** : construites dans le navigateur, jamais envoyées ; la citation
  personnelle reste dans le navigateur (`citationPerso`). Seules les réponses partent avec la
  candidature. La page le dit : ne jamais envoyer les fiches au serveur.
- **Lire les candidatures** : `node outils/candidatures.mjs` (hors critères en dernier, puis
  classement sur 100 : complétude 30, clarté 20, réflexion 20, réalisme 15, motivation 15),
  `--detail <id>`, `--local` (`--persist-to <dossier>` pour une base d'essai). Sortie dans le
  terminal seulement : ne jamais écrire ces réponses dans le coffre ni dans git.
  **Identité masquée par défaut** (2026-11-16, dossier juridique d'Olympiatoppen Open) : ni prénom, ni
  nom, ni région, ni courriel. Claude classe toujours sans `--nom` (ce qu'il lit part chez Anthropic) ;
  `--nom` est pour Tony seulement.
- **Aucune question ne doit inviter à parler de santé** (2026-11-16) : `obstacle`, `ecart` et `preuve`
  le disent dans leur libellé ; `jour_j` ne demande plus « ce que vous ressentez ». Une nouvelle
  question suit la même règle.
- **Effacement** : candidature non retenue effacée au plus tard 6 mois après l'envoi
  (`confidentialite.html#candidature`).
- **Deux fiches** (2026-11-11) : la **fiche du matin** (1 page Letter, à coller sur une vitre :
  objectif, date, seuil/cible/rêve, pourquoi profond, 3 habitudes, un plan si-alors, une citation)
  et la **fiche détaillée** (le bilan complet). Boutons d'impression séparés (`imprimer-matin`,
  `imprimer-detail` sur `body`). La citation est choisie selon les réponses (`choisirCitation`) et
  la personne peut en changer ; **liste `CITATIONS` : attributions vérifiées seulement**. Fiche du
  matin trop chargée → classe `dense` (plus petit) ; ne jamais couper la citation.
- **Fiches en couleur (2026-11-16, demande de Tony)** : les infos clés sautent aux yeux, aux couleurs
  du site seulement (sauge, or, terracotta, crème) : bandeau vert en tête des deux fiches, échéance du
  jalon en terracotta, « Si / alors » en évidence ; fiche détaillée avec une rangée de chiffres clés
  (jour J, cible, jalon, confiance), sections numérotées, cible pleine, jauge de confiance. Styles en
  fin de `css/candidature.css`. `insecable()` empêche « 1 h 45 » de se couper (affichage seulement).
  Vérifié en PDF Letter : fiche du matin sur 1 page, même avec de très longues réponses ; fiche
  détaillée sur 2 pages pour des réponses normales. L'ordre de la fiche du matin ne change pas.
- **Olympiatoppen** : nommé seulement comme inspiration, avec la mention « pas affilié, pas
  approuvé » (au bas de la page). Jamais dans le nom du projet, un logo ou une adresse.
- La structure de l'objectif est le **modèle** de la future app de Tony :
  `04 Projets/olympiatoppen-open/Modèle d'objectif.md`. Changer une question ici = la changer là.

## Deployment

Hosted on **Cloudflare Workers** (static assets), deployed automatically from the `main` branch
via the GitHub integration. There is no build command — `public/` is uploaded as-is.

`wrangler.jsonc` sets `html_handling: "auto-trailing-slash"` (so `/services` also resolves to
`services.html`) and `not_found_handling: "404-page"` (so unknown URLs render `public/404.html`).
Internal links use explicit `.html` extensions throughout; keep it that way for consistency.

DNS and the domain `lasynthase.ca` are managed in the same Cloudflare account. The domain is
registered at GoDaddy for now.

## Images

Every photo is served as a **single `.webp` file in `public/images/`**. The originals live
in **`medias-sources/`** at the repo root — outside `public/`, so they are never served.
Never reference a `.jpg` or `.png` from the site markup.

```html
<img src="images/nom.webp" alt="…" width="1600" height="999" loading="lazy" decoding="async" />
```

Always set `width`/`height` to the real pixel dimensions — it prevents the page from
jumping as images load. Use `loading="lazy"` for anything below the fold. The three hero
slides on the home page are above the fold instead: the visible one carries
`fetchpriority="high"`, the other two `fetchpriority="low"` so they load without competing.

`images/soin.webp` (Le Soin, accueil et services) est une photo **libre de droits d'Unsplash**
(photo 7yeqemd-p90, licence Unsplash), recadrée sur les mains ; original dans
`medias-sources/soin-original-unsplash.jpg`. À remplacer par une photo de Tony en séance dès
qu'il en a une.

To add or replace a photo: drop the original in `medias-sources/`, then run

```bash
python3 outils/convertir-images.py medias-sources/ma-photo.jpg 1400
```

The second argument is the max width (1920 for hero slides, 1600 for large section
images, 900 for carousel portraits). The script prints the `width`/`height` to paste
into the `<img>` tag.

**Why not AVIF.** It was tried and reverted on 2026-08-25. Pillow's AVIF encoder writes
files without the `pixi` box, and Chrome refuses to decode them inside a page — `img.decode()`
never settles and nothing paints, even though the same file renders fine when opened
directly. No conforming AVIF encoder is available in this environment (the ffmpeg build
has no AVIF muxer). If you revisit this, use a real `avifenc`/libavif build, verify the
output has a `pixi` box, and test it **in the page**, not just standalone. AVIF would save
roughly a further 35% over WebP.

## Architecture

- Six hand-authored top-level pages in `public/`, each a full standalone HTML document with
  duplicated header/nav and footer markup: `index.html` (home), `services.html`, `a-propos.html`
  (about), `articles.html` (article listing), `contact.html`, `immersion.html`
  (Immersion Signature). There is no templating — shared markup (header, nav, footer) must be
  edited in all these files when changed, plus `public/404.html` and every page in
  `public/articles/`.
- `public/404.html` — error page, same shell as the other pages but with **root-relative** links
  (`/index.html`, `/css/style.css`), since it can be served from any URL depth. Keep it in sync
  with the header/footer of the other pages.
- `public/articles/` holds one standalone HTML page per article (relative links use `../`).
  `articles/modele.html` is a commented template: to publish, duplicate it, fill it in following
  the numbered comments, then add an `<article class="article-card">` block to the grid in
  `articles.html` (newest first — see the comment block there).
- `medias-sources/` — original full-resolution photos, kept out of `public/` so they are
  never served. `outils/convertir-images.py` turns one into the AVIF/WebP pair.
- `public/css/style.css` — single global stylesheet for all pages. Uses CSS custom properties
  defined in `:root` (`--charcoal`, `--cream`, `--sage`, `--terracotta`, etc.) for the color
  palette, plus `--font-serif` / `--font-sans` for typography. Layout is section-based (`.hero`,
  `.pillars`, `.approach`, `.service-block`, `.contact-layout`, etc.), each styled independently;
  responsive breakpoints at 900px and 720px near the end of the file collapse grids to single
  columns and swap the nav for a hamburger menu.
- `public/js/main.js` — single small script, no build/bundling. Handles: the mobile nav toggle
  (`.open` on `.site-header`), the full-screen hero slideshow on the home page, the photo
  carousel on `a-propos.html`, the **third-party click-to-load** blocks (see below), and the
  **submission confirmation modal** shown when the page loads with `?envoye=1`.
- Services content is anchor-addressable: `services.html` has `id="chef"`, `id="entrainement"`,
  `id="masso"` sections, linked to from other pages via `services.html#chef` etc.

## Publier un article (règle de Tony, 2026-10-09)

Le site vit sur **`tony.lasynthase.ca`** depuis la bascule (`lasynthase.ca` redirige en 301 vers
lui). La canonique d'un nouvel article pointe vers `https://tony.lasynthase.ca/articles/<nom>`.

Incident du 2026-10-09 : l'article fourni en HTML contenait un commentaire d'intégration qui citait
« `<article class="ls-article">` et `</article>` ». Une extraction par expression régulière a pris
cette occurrence-là, et la note, un second `<style>` et un second `<body>` ont été publiés en haut de
la page. Pour que ça n'arrive plus :

1. **Extraire le contenu d'un fichier fourni après avoir retiré tous ses commentaires** (`<!-- … -->`),
   seulement depuis son `<body>`, et **exiger exactement un** bloc `<article>`. Ne jamais prendre
   « tout ce qui est entre deux balises » sur le fichier brut.
2. **Ne rien changer au texte** : comparer le texte visible de la page produite à celui de l'original
   (doit être identique).
3. **`python3 outils/verifier-pages.py`** doit répondre « aucun problème ». Il est lancé
   automatiquement avant chaque commit par `outils/hooks/pre-commit` ; après un nouveau clone,
   l'activer avec `git config core.hooksPath outils/hooks`.
4. **Regarder la page entière**, en commençant par **le haut** (date, titre, premier paragraphe),
   en local puis en ligne après le déploiement, sur ordinateur et à 390 px de large.
5. Carte en tête de `articles.html`, URL dans `sitemap.xml`.

Les styles propres à un article (figures, encadrés) vont dans un `<style>` du `<head>` de la page,
limités à une classe (`.ls-article`), aux couleurs de `:root`. Le site n'a pas de mode sombre : ne
pas en importer.

## Contact wiring

- The contact form in `contact.html` posts to FormSubmit.co (`action="https://formsubmit.co/..."`),
  which relays submissions by email — no backend of our own. `_next` redirects back to
  `https://lasynthase.ca/contact.html?envoye=1`, and `js/main.js` shows a success message when it
  detects that query param. The target inbox must click the confirmation email FormSubmit sends on
  first submission before delivery starts working.
- The booking calendar and the map on `contact.html` are Google embeds. They are **not** in the
  HTML as iframes — see "Third-party embeds" below. The map is centered on `ll=46.86,-71.27&z=11`,
  chosen to show the Québec City service area without pinning an exact address (no storefront —
  services are delivered at clients' homes).
- The confirmation after a submission is a **centred modal**, not an inline note. It is built in
  `js/main.js` (`afficherConfirmation`), closes on the X, the button, Escape or a backdrop click,
  locks body scroll while open, and carries `role="dialog"` / `aria-modal`. It never dismisses
  itself — that is deliberate, so the visitor cannot miss it.
- Contact email/phone/service-area text appear identically in the header, footer, and contact page
  of all files — update all occurrences together if they change.

## Third-party embeds — do not undo this

The Google calendar and map on `contact.html` are **loaded only when the visitor clicks**. In the
HTML they are `<div class="tiers-invite" data-tiers="…" data-tiers-titre="…">` placeholders that
explain what will happen; `js/main.js` builds the `<iframe>` on click and swaps it in. The CSS
lives under `.tiers-invite`.

This is why the site sets **no cookies for visitors** and needs **no consent banner** (the only
cookies are the member-area session cookies, set only when someone logs in — see « Espace membre »). Putting the
`<iframe>` elements back into the HTML would send every visitor's IP to Google on page load and
create a Law 25 consent obligation. Keep the pattern.

Any new third-party embed (chat widget, ad pixel, booking tool) must follow the same pattern
**and** be added to `public/confidentialite.html`.

## Adding a page — checklist

The site has no template engine, so a new page needs four things:

1. Copy the shell (head, header/nav, footer) from an existing page — they are duplicated in every
   file, there is no include.
2. Set a unique `<title>`, `<meta name="description">`, and a
   `<link rel="canonical" href="https://tony.lasynthase.ca/…">` pointing at the extensionless URL.
3. Add the URL to `public/sitemap.xml`.
4. Add the page to the footer nav in **every** file if it belongs there.

`public/robots.txt` only carries the `Sitemap:` line — Cloudflare injects its own managed rules
(AI-crawler blocking, `search=yes`) ahead of the file, so a second `User-agent: *` group here
would just duplicate theirs.

## Privacy note (Loi 25, Québec)

Massage therapy and dietary sensitivities are health information. Keep web forms minimal — name,
email, phone, free-text message — and leave detailed intake to the in-person consultation, which
carries its own separate consent. **Never add a health-related field to the web form.**

`public/confidentialite.html` is the published privacy policy, required by Law 25 and linked from
every footer. It names the third parties that actually touch visitor data — FormSubmit, Google
(calendar and map), Cloudflare, Apple — the retention periods, and the right to access, correct or
withdraw. **If you add, remove or replace any third party, update that page in the same commit.**
The short notice under the form satisfies the separate obligation to inform at the moment of
collection; keep it there.

## Animations (2026-11-05)

Couche d'agrément à la fin de `css/style.css` (« Animations et effets ») et de `js/main.js` :
apparitions au défilement (`.a-reveler`, posées par le script), titres mot par mot, héros de
l'accueil (zoom lent, lettres, parallaxe), bandeau défilant sobre sous le héros. Règles :
rien n'est caché sans JavaScript (`html.anim`), tout s'arrête avec `prefers-reduced-motion`,
et **aucune transformation sur `#triptyquePin` ni ses parents** (casserait l'épinglage GSAP).
Un élément entièrement masqué par `clip-path` n'est jamais vu par IntersectionObserver : le
masque du « rideau » est sur l'`img`, pas sur son cadre.
