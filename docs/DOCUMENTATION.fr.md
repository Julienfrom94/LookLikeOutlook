# Documentation de LookLikeOutlook

*[English version](DOCUMENTATION.md)*

État du projet à la version 3.20.0, le 2 janvier 2027. Ce document s'adresse à la personne qui maintient l'extension. Le mode d'emploi court est dans le [README](../README.md), l'historique dans le [CHANGELOG](../CHANGELOG.md), les textes du catalogue dans [catalogue/listing.md](catalogue/listing.md).

1. [Ce que fait l'extension](#1-ce-que-fait-lextension)
2. [Ce qu'elle change dans Thunderbird](#2-ce-quelle-change-dans-thunderbird)
3. [Comment elle est construite](#3-comment-elle-est-construite)
4. [Travailler sur le code](#4-travailler-sur-le-code)
5. [Tester](#5-tester)
6. [Publier une version](#6-publier-une-version)
7. [Limites connues](#7-limites-connues)
8. [Pièges rencontrés](#8-pièges-rencontrés)

## 1. Ce que fait l'extension

### Fenêtre principale

- **Ruban** avec les onglets Accueil, Envoi/réception, Dossier et Affichage. La flèche à droite ouvre le choix : ruban classique, ruban simplifié, onglets uniquement, plein écran. Les groupes se replient un à un quand la fenêtre rétrécit. Les flèches, Début et Fin passent d'un onglet à l'autre.
- **Liste des messages** sur trois lignes : pastille de l'expéditeur, objet, aperçu du texte. Au survol, des boutons permettent d'archiver, de supprimer, de marquer comme lu ou de poser un drapeau.
- **Onglets Tous / Non lus**, branchés sur le filtre rapide de Thunderbird, et bandeau de date au-dessus de la liste.
- **Volet des dossiers** en trois parties : Favoris, Tous les comptes, chaque compte. Affichage > Volet Dossiers montre ou cache chacune, et le bouton « … » d'un titre la masque ; « Tous les comptes » est cachée au départ. Un favori s'ajoute par clic droit et montre son compte en dessous. Dans une boîte commune, chaque message porte le nom et la couleur de son compte.
- **Densité** en trois niveaux, avec le réglage de Thunderbird. Le volet des dossiers peut avoir la sienne (Affichage > Volet Dossiers, ou la page de l'extension) ; sinon il suit le reste.
- **Recherche** par critères, dont les résultats prennent la place de la liste. Voir [Recherche](#recherche).
- **Actions rapides :** une action nommée marque comme lu ou non lu, ajoute une catégorie et un suivi, puis déplace, copie, archive ou supprime. Les trois premières sont des boutons du ruban ; toutes sont dans son menu et au clic droit. Une action dont le dossier a disparu est grisée.
- **Touches du ruban :** Alt seul montre une lettre sur chaque onglet, puis sur chaque bouton, dans la fenêtre principale, celle d'un message et celle de rédaction. Échap remonte d'un niveau. La fenêtre de réunion ne les a pas.
- **Barre de menus** (Windows et Linux) : dans le bandeau du titre, à droite de la recherche, qui rétrécit pour lui faire de la place. Cachée au départ, comme dans Thunderbird ; Alt la montre avec les touches du ruban, Alt ou Échap la cache, F10 y entre. Si elle est toujours affichée et que la fenêtre est trop étroite, elle s'efface et vient par-dessus la recherche quand on l'appelle. `api/menus.js` mesure la place et l'écrit dans l'attribut `ol-menus` ; `outlook.css` fait le reste.
- **Page d'accueil :** montrée une fois après la première installation, jamais après une mise à jour. Elle attend qu'un compte existe.
- **Mode sombre** complet. Il suit le système, ou le thème « Clair » ou « Sombre » choisi dans Thunderbird.
- **Couleurs :** des thèmes prêts (Outlook, Brume et Sable en clair ; Outlook, Dracula et Nord en sombre) ou une palette personnelle de 16 éléments, une pour le clair et une pour le sombre. Ruban, Affichage, Couleurs. Le panneau reste posé sur la fenêtre, qui change aussitôt ; on y choisit aussi le mode : clair, sombre ou automatique (comme l'ordinateur). C'est le réglage de Thunderbird lui-même, celui de Modules complémentaires et thèmes. Annuler et Échap rendent les couleurs et le mode d'avant. Un fond personnel trop foncé (en clair) ou trop clair (en sombre) n'est pas appliqué aux messages eux-mêmes, car beaucoup imposent leur couleur de texte.

### Recherche

Un clic dans le champ du bandeau déplie un panneau :

- **Personnes :** De et À ;
- **Date :** aujourd'hui, hier, 7 jours, 30 jours, cette année, ou deux bornes « Du » et « Au », tapées ou choisies dans un calendrier ;
- **Afficher seulement :** non lus, avec pièce jointe, avec suivi, importance haute, adressés à moi, envoyés par moi ;
- **Où chercher :** tous les dossiers ou celui qui était ouvert, avec ou sans la corbeille et les indésirables ;
- **Recherches récentes :** les quatre dernières, que l'on peut effacer.

Chaque réglage écrit son critère dans le champ, et le panneau se règle sur ce que le champ contient déjà. « Rechercher » ou Entrée lance la recherche. Au clavier, Flèche bas ouvre le panneau et Échap le ferme. Dès que l'on tape dans le champ, il laisse la place aux suggestions.

Tout peut aussi se taper directement, puis Entrée. Sans critère, un mot est cherché partout : objet, texte, noms, adresses, pièces jointes.

| Critère | Cherche |
|---|---|
| `de:` `à:` `cc:` `cci:` | Dans ce champ seulement, nom ou adresse. Le nom du carnet d'adresses compte aussi |
| `avec:` | Dans les quatre champs à la fois |
| `de:moi`, `à:moi` | Une de ses propres adresses |
| `objet:` `corps:` `pj:facture` | Objet, texte du message, nom d'une pièce jointe |
| `est:` | `nonlu`, `lu`, `suivi`, `répondu`, `transféré`, `important` |
| `pj:oui`, `pj:non` | Avec ou sans pièce jointe |
| `étiquette:` `priorité:` | Étiquette portant ce nom ; `haute`, `normale`, `basse` |
| `date:` `depuis:` `après:` `avant:` | `hier`, `semaine dernière`, `lundi`, `7j`, `2026`, `décembre 2026`, `31/12`, `01/12..15/12` |
| `taille:` | `>5Mo`, `<100ko` |
| `dans:` `compte:` | Un dossier et ses sous-dossiers ; un compte |
| `dans:partout` | Ajoute la corbeille et les indésirables, laissés de côté sinon |
| `cci:*` | Tout message où ce champ est rempli |

- **Combiner :** une espace veut dire ET. `OU`, `SAUF` et les parenthèses complètent : `de:(julien OU marie) SAUF est:lu`. Un tiret collé au mot exclut aussi : `-contrat`. Ces mots s'écrivent en majuscules ; en minuscules, ils ne comptent qu'à côté d'un critère.
- **Comparer :** un critère trouve le texte n'importe où dans le nom ou l'adresse, sans tenir compte des accents ni des majuscules. Entre guillemets, il faut le mot entier ou l'expression exacte.
- **Langues :** les mots des sept langues sont acceptés partout. Seuls les opérateurs d'une lettre (`E`, `O`, `Y`, `И`) sont réservés à leur langue.
- **Résultats :** la recherche est écrite en clair au-dessus, avec une croix pour retirer chaque critère. Ce qui n'a pas de sens apparaît en « Non compris » et n'est pas pris en compte.
- **Aide :** le bouton « ? » à droite du champ montre des exemples ; un clic en ajoute un à la recherche.
- **Ailleurs :** « Messages du même expéditeur » (clic droit) et les contacts suggérés par le champ passent par la même recherche.

### Conversations

- Trois regroupements : par conversation, messages séparés, par critère de tri. Le choix est le même dans le menu de l'extension et dans les paramètres de Thunderbird, dans les deux sens.
- Une conversation repliée est présentée par son message le plus récent.
- Le volet de lecture empile les messages : le plus récent en haut, le plus récent en bas, ou chaque message séparément. Les réponses envoyées y figurent quand l'index de Thunderbird les connaît.

### Catégories, suivi, importance

- **Catégories :** ce sont les étiquettes de Thunderbird, montrées par un carré de couleur. Elles servent aussi aux réunions.
- **Suivi :** c'est l'étoile de Thunderbird, présentée en drapeau. Une échéance crée une tâche dans l'agenda, avec un lien vers le message. Un clic sur le drapeau termine la tâche.
- **Importance :** un point d'exclamation ou une flèche dans la liste, et une phrase dans le message.
- **Clic droit** dans l'ordre d'Outlook. Les commandes de Thunderbird sont déplacées, pas supprimées ; celles qui n'ont pas d'équivalent dans Outlook sont dans « Autres actions ».

### Message ouvert

- Boutons Répondre, Répondre à tous et Transférer sous le message.
- Ruban dans la fenêtre d'un message seul : supprimer, répondre, déplacer, classer, suivre, imprimer, zoomer.
- **Bloquer l'expéditeur** (clic droit, ou Règles dans le ruban) demande confirmation, crée un seul filtre par compte et déplace les messages choisis vers Indésirables, ou vers la corbeille si le compte n'a pas ce dossier. Sur un message d'un expéditeur bloqué, la commande devient « Débloquer ».
- « Répondre par une réunion » invite l'expéditeur et les destinataires et rappelle le message dans la description.

### Rédaction

- Ruban complet, bouton Envoyer à gauche de l'expéditeur, pièces jointes au-dessus du texte, croix dans chaque destinataire.
- **Annuler l'envoi :** la fenêtre de rédaction disparaît et une petite case, en bas à droite de la fenêtre principale, compte 10 secondes. « Annuler » ou Échap ramène le message tel quel ; la flèche d'envoi n'attend pas. Plusieurs envois s'empilent. La fenêtre est cachée, pas fermée : elle revient si l'envoi échoue, si Thunderbird pose une question ou si on le quitte. Si la fenêtre principale est fermée ou réduite, ou si la rédaction est en plein écran, elle reste ouverte et la case s'affiche dans son coin. Rien ne part avant la fin du délai. « Envoyer plus tard » n'est pas retardé.
- **Mentions :** `@` et le début d'un nom proposent des contacts. Entrée ou Tab insère un lien `mailto:` et ajoute la personne dans À, sauf si elle est déjà destinataire. Un `@` à l'intérieur d'une adresse ne fait rien.
- **Signature :** le bouton liste les signatures des comptes et celles enregistrées, « Sans signature » et l'enregistrement du texte choisi. Le remplacement est une seule étape d'annulation.
- Fenêtres **Police** (police, style, taille, couleurs, soulignement, effets, espacement) et **Paragraphe** (alignement, retraits, espacement, interligne), ouvertes par la petite flèche en bas de leur groupe. Chaque réglage se voit aussitôt dans le message. OK, ou un clic en dehors de la fenêtre, le garde en une seule étape d'annulation ; Annuler ou Échap remet tout comme avant.
- Palettes de couleurs, tableau choisi dans une grille, lien, et recherche parmi les emojis dans la langue de l'interface.
- **Images :** bordure, ombre, rognage, rotation, taille, texte de remplacement. Les effets sont dessinés dans l'image, parce que beaucoup de messageries ignorent ces effets en CSS.
- **Réponses et transferts :** bloc De / Envoyé / À / Cc / Objet au-dessus du message d'origine, et curseur au-dessus. Cela ne concerne que les messages en HTML.
- **Puces automatiques :** une ligne qui commence par un tiret et une espace devient une liste à puces quand on appuie sur Entrée. Annuler rend le tiret. Un petit bouton à côté de la première puce permet de rendre les tirets, ou de désactiver la fonction pour toujours ; il est posé sur la fenêtre, jamais dans le message. Sous une ligne qui a gardé son tiret, les tirets restent. Le texte cité, les listes existantes et les messages en texte brut ne sont pas touchés.
- **Liens automatiques :** une adresse de site (`https://`, `http://`, `ftp://` ou `www.`) ou de courriel devient un lien quand une espace ou Entrée la suit. La ponctuation autour reste dehors. Une seule annulation retire le lien, et l'adresse reste alors du texte. Le même petit bouton que pour les puces annule le lien ou désactive la fonction. Thunderbird fait de toute façon ces liens à l'envoi (`MessageSend`, `kURLs`) : désactiver la fonction ne change que ce qu'on voit en écrivant.
- **Fond blanc :** en sombre, un bouton en haut de la rédaction montre le message sur du blanc, pour cette fenêtre seulement. C'est une feuille de style posée sur l'éditeur (`fondBlanc`, `api/outlook.js`) : rien n'est écrit dans le message.

### Agenda

- Un clic sur un évènement ouvre sa **fiche** : horaire, lieu, lien de visioconférence, participants, réponse à l'invitation. Un double-clic ouvre la fenêtre complète.
- Glisser la souris sur la grille ouvre aussitôt la création.
- **Fenêtre de réunion** à quatre onglets : Réunion, Assistant Planification, Suivi, Format du texte. Les participants se choisissent dans le carnet d'adresses, avec les rôles obligatoire, facultatif ou salle.
- **Assistant Planification :** grille des disponibilités, sélection automatique d'un créneau, zoom. Une ligne hachurée veut dire que le serveur n'a rien répondu.
- **Afficher comme :** Disponible, Provisoire, Occupé, Absent, Travail ailleurs.
- **Périodicité** dans une fenêtre remise en forme, avec une phrase différente pour une occurrence et pour une série.
- **Invitations, réponses et annulations reçues :** une carte avec la date, les participants, l'ancien horaire barré en cas de changement et les conflits.

### Contacts et tâches

- Contacts : initiales colorées et fiche dans le même style. Un contact d'un carnet en lecture seule (celui du Mac, par exemple) propose « Modifier dans Contacts » ou « Copier dans Thunderbird et modifier ».
- **Tâches :** disposées comme le courrier. À gauche les filtres, au milieu la liste groupée par échéance, à droite la tâche choisie.
  - Ajouter : écrire dans le champ en haut de la liste, puis Entrée. Échéance, catégorie, importance et agenda se choisissent juste en dessous. Le bouton bleu mène au même champ.
  - Dans le filtre « Aujourd'hui », une nouvelle tâche est prévue pour le jour même. Si le filtre ou la recherche cachait la tâche ajoutée, la liste passe à « À faire ».
  - Modifier : tout se change dans le volet de droite et s'enregistre aussitôt. Pour une tâche périodique, le changement vaut pour l'occurrence choisie ; la ligne Périodicité ouvre la série.
  - Trier : par échéance, importance, catégorie, titre ou date de création. Un clic sur le titre d'un groupe le replie ; « Terminées » l'est au départ.
  - Filtrer : « Aujourd'hui » et « 7 prochains jours » montrent ce qui commence ou se termine d'ici là. « En retard » tient compte de l'heure : une tâche prévue ce soir n'y est pas encore.
  - Au clavier : flèches pour se déplacer, Espace pour cocher, Entrée pour ouvrir, Suppr pour supprimer.
  - Un double-clic, ou Entrée, ouvre la fenêtre complète, qui garde la disposition de Thunderbird.
  - Cocher une tâche née d'un suivi termine aussi le suivi sur le message.
  - Dans une fenêtre étroite, le détail prend la place de la liste ; une croix y ramène.
  - Le petit calendrier, sans effet ici, est masqué dans cet onglet. Le volet « Aujourd'hui » s'y replie une seule fois ; on peut le rouvrir.

### Langues

Français, anglais, allemand, italien, espagnol, russe et chinois simplifié. Ailleurs, l'extension s'affiche en anglais. Les cinq dernières traductions n'ont pas été relues par des personnes dont c'est la langue.

## 2. Ce qu'elle change dans Thunderbird

### Réglages changés tant qu'elle est active

Liste `PREFS` dans `api/outlook.js`. Seule la valeur **par défaut** est changée : un choix personnel différent reste prioritaire, et rien n'est écrit dans le profil.

| Réglage | Valeur | Effet |
|---|---|---|
| `mail.openMessageBehavior` | 0 | Un double-clic ouvre une nouvelle fenêtre |
| `mail.identity.default.suppress_signature_separator` | true | Pas de ligne « -- » au-dessus de la signature |
| `mail.fixed_width_messages` | false | Messages en texte brut dans la police normale |
| `font.name.sans-serif.x-western` et `.x-unicode` | Segoe UI, Helvetica Neue ou sans-serif | Police des messages qui n'en imposent pas, selon le système |
| `calendar.view.showLocation` | true | Lieu sous le titre des évènements |
| `calendar.view-minimonth.showWeekNumber` | false | Petit calendrier sans numéros de semaine |
| `widget.macos.native-context-menus` | false | Menus du clic droit dessinés par Thunderbird sur Mac, avec icônes et couleurs |
| `browser.display.background_color.dark` | #292929 | Fond de la rédaction en mode sombre ; un autre thème y met le sien |

### Disposition posée la première fois

Fonction `premiersFavoris()` (depuis la 3.11.0, une seule fois) : ajoute la partie Favoris au volet, sauf si la personne y a mis d'autres affichages de Thunderbird. Notée et remise en place comme le reste.

Fonction `premiereFois()` : style des boutons, filtre rapide replié, barre d'outils composée, en-tête des dossiers masqué. La barre d'outils n'est pas touchée si la personne l'avait déjà composée. La valeur d'avant est notée dans `extensions.modernribbon.reglagesAvant`. À la désactivation, seuls les réglages que la personne n'a pas modifiés depuis reviennent en arrière.

### Réglages propres à l'extension

Préfixe `extensions.modernribbon.`, hérité d'un ancien nom et gardé pour ne pas perdre les choix déjà faits.

| Nom | Contenu | À la suppression |
|---|---|---|
| `reponseEnTete` | Bloc De / Envoyé / À / Objet (case dans la page de l'extension) | Reste |
| `sansTirets` | Ligne « -- » retirée (case dans la page de l'extension) | Reste |
| `pucesAuto` | Puces automatiques (case dans la page de l'extension) | Reste |
| `densiteDossiers` | Densité du volet des dossiers : 0 compact, 1 confortable, 2 spacieux ; absent : comme le reste | Effacé |
| `liensAuto` | Liens automatiques (case dans la page de l'extension) | Reste |
| `mentions`, `delaiEnvoi`, `touches` | Mentions, délai avant l'envoi en secondes (0 : aucun), touches du ruban. Tous dans la page de l'extension | Reste |
| `actionsRapides` | Actions rapides | Reste |
| `themeClair`, `themeSombre`, `paletteClair`, `paletteSombre` | Thème de couleur en clair et en sombre ; palette personnelle : thème de départ et couleurs changées | Reste |
| `aideCouleurs` | L'aide du panneau Couleurs a été vue | Reste |
| `conversations`, `conversationLecture` | Regroupement, ordre dans le volet de lecture | Reste |
| `planningZoom` | Zoom de l'Assistant Planification | Reste |
| `recherches` | Les quatre dernières recherches, montrées sous le champ | Effacé |
| `tachesTri`, `tachesPliees` | Tri de l'onglet Tâches, groupes repliés | Reste |
| `ruban`, `rubanOnglets`, `rubanReduit`, `rubanReunion` | Forme des rubans | Effacé |
| `emojiRecents` | Derniers emojis choisis | Effacé |
| `accueil` | La page d'accueil reste-t-elle à montrer ? | Effacé |
| `reglagesAvant`, `choixPerso`, `agendaAllege`, `tachesAllege`, `agendaVolets` | Notes servant à tout remettre en place | Effacé |

### Messages envoyés

Cinq changements, actifs au départ, avec une case chacun dans la page de l'extension : le bloc d'en-tête des réponses et des transferts, la ligne « -- » retirée, les puces automatiques, les liens automatiques et les mentions. L'envoi est aussi retardé de 10 secondes, ce qui se règle au même endroit.

### Données créées par la personne

Étiquettes, étoiles, tâches, évènements et contacts sont ceux de Thunderbird : ils restent après la suppression de l'extension. Le filtre des expéditeurs bloqués reste aussi : il se voit dans Filtres de messages et se reconnaît à sa description, `LookLikeOutlook: blocked senders`. Les signatures enregistrées sont dans `looklikeoutlook-signatures.json`, dans le profil, et restent de même. S'y ajoutent une note de suivi sur les messages marqués, et le champ `x-looklikeoutlook-source` sur un contact copié depuis un carnet en lecture seule, pour ne pas le copier deux fois.

### Réseau et programmes extérieurs

- L'extension n'ouvre aucune connexion et ne charge aucun code extérieur.
- L'Assistant Planification utilise le service de disponibilité de Thunderbird, qui interroge les serveurs d'agenda de la personne.
- Sur Mac, « Modifier dans Contacts » lance `/usr/bin/open` avec l'adresse `addressbook://` du contact. C'est le seul programme lancé.

## 3. Comment elle est construite

### Pourquoi une « Experiment »

Les API ordinaires des extensions ne permettent pas de remodeler les fenêtres de Thunderbird. L'extension contient donc une *Experiment API*, du code qui s'exécute avec les droits de Thunderbird. Cela a trois conséquences :

- Thunderbird affiche l'avertissement « accès complet » à l'installation.
- Le catalogue fait relire l'extension par une personne.
- Le code dépend de l'intérieur de Thunderbird. `strict_max_version` doit être fixé, et relevé après essai à chaque version majeure.

### Démarrage

1. Thunderbird charge `api/outlook.js` au démarrage et appelle `onStartup()`.
2. L'adresse `resource://modern-ribbon/` est reliée au dossier de l'extension, puis les autres fichiers de `api/` sont chargés dans l'objet `charge`.
3. Les couleurs, les réglages et la disposition initiale sont posés.
4. Chaque fenêtre, ouverte ou à venir, passe par `traiter()`. Cette fonction ajoute les cinq feuilles de style, puis appelle la fonction prévue pour cette page dans `HABILLAGES`.

| Page de Thunderbird | Fonction |
|---|---|
| `about:3pane` (dossiers et liste) | `habillerListe` |
| `about:message` (message affiché) | `habillerMessage` |
| `messenger.xhtml` (fenêtre principale) | `habillerFenetre` |
| `messageWindow.xhtml` (message seul) | `creerRuban` |
| `messengercompose.xhtml` (rédaction) | `habillerRedaction` |
| `calendar-item-iframe.xhtml` (évènement ou tâche) | `habillerEvenement` |
| `calendar-event-dialog-recurrence.xhtml` (périodicité) | `creerPeriodicite` |
| `about:addressbook` (contacts) | `habillerContacts` |

### Arrêt

Chaque changement ajoute dans une liste `annuler` la fonction qui le défait. À l'arrêt, `defaire()` les exécute de la dernière à la première, et une erreur n'empêche pas les suivantes. Une mise à jour garde la disposition ; une désactivation ou une suppression la remet comme avant.

Les méthodes de Thunderbird sont remplacées par `envelopper(objet, nom, avant => function…)`, qui garde l'original et sait le remettre.

### Fichiers

| Fichier | Rôle |
|---|---|
| `manifest.json` | Identité, versions acceptées, déclaration de l'Experiment |
| `api/schema.json` | Les trois fonctions offertes à la page de réglages : `lire`, `ecrire` et `accueil` |
| `api/outlook.js` | Démarrage, arrêt, réglages, liste, message, rédaction, contacts |
| `api/ruban.js` | Ruban de la fenêtre principale et de la fenêtre d'un message |
| `api/conversations.js` | Regroupement et pile de messages dans le volet de lecture |
| `api/dossiers.js` | Volet des dossiers : Favoris, Tous les comptes, chaque compte |
| `api/requete.js` | Langue du champ de recherche : lit et réécrit « de:julien à:marie ». Ne dépend pas de Thunderbird |
| `api/recherche.js` | Parcours des dossiers, résultats, critères en clair, aide « ? » |
| `api/signes.js` | Catégories, suivi, importance, menus du clic droit |
| `api/envoi.js` | Annuler l'envoi |
| `api/rapides.js` | Actions rapides, et la base des fenêtres propres à l'extension |
| `api/bloquer.js` | Blocage d'un expéditeur par un filtre |
| `api/mentions.js` | `@nom` dans un message |
| `api/signature.js` | Choix et enregistrement d'une signature |
| `api/touches.js` | Touches du ruban |
| `api/menus.js` | Place de la barre de menus (Windows et Linux) |
| `api/accueil.js` | Page d'accueil |
| `api/images.js` | Outils d'image |
| `api/police.js`, `api/paragraphe.js` | Fenêtres Police et Paragraphe |
| `api/puces.js` | Puces automatiques ; le petit bouton et son menu, partagés avec les liens |
| `api/liens.js` | Liens automatiques |
| `api/agenda.js` | Vues de l'agenda, disponibilités, création en glissant |
| `api/fiche.js` | Fiche d'un évènement |
| `api/taches.js` | Onglet Tâches : liste, ajout, volet de détail. La liste de Thunderbird reste dessous, invisible : elle charge, filtre et porte la sélection |
| `api/evenement.js` | Fenêtre de réunion et périodicité |
| `api/invitation.js` | Carte des invitations et des réponses |
| `api/palettes.js` | Thèmes de couleur, palette personnelle, calculs sur les couleurs. Une seule feuille de style contient tous les thèmes ; un attribut sur chaque fenêtre (`ol-clair`, `ol-sombre`) choisit le bon, donc changer de thème ne recharge rien |
| `api/theme.js` | Couleurs générales de Thunderbird, tirées de la palette ; lecture et changement du mode de Thunderbird (`ui.systemUsesDarkTheme`) |
| `api/couleurs.js` | Panneau Couleurs |
| `outlook.css` | Style général, courrier, rédaction |
| `agenda.css`, `agenda-contacts.css` | Agenda, fenêtre de réunion, contacts |
| `taches.css` | Onglet Tâches |
| `ajouts.css` | Annuler l'envoi, fenêtres, page d'accueil, mentions, touches du ruban, rappels |
| `icones.css` | Icônes, **fabriqué par** `outils/icones.py` |
| `icons/`, `emoji/` | Données extérieures, voir [VENDORS.md](../VENDORS.md) |
| `options/` | Page de réglages |
| `_locales/` | Textes, 655 par langue |

Les classes et identifiants ajoutés aux pages commencent par `ol-`. Le contrôle « désactivation sans trace » s'appuie sur ce préfixe.

## 4. Travailler sur le code

**Fabriquer le paquet :** `./emballer.sh` crée `looklikeoutlook.xpi`. Il n'y a pas d'autre étape : le paquet est le dossier `extension` compressé.

**Installer :** Modules complémentaires et thèmes, roue dentée, « Installer un module depuis un fichier… », puis redémarrer Thunderbird. Utiliser un profil d'essai.

**Ajouter un texte :** l'ajouter dans les sept fichiers de `_locales` et l'appeler avec `t("cle")`. Les textes du ruban sont dans `outils/textes_ruban.py`. Thunderbird garde les textes en mémoire : sans nouveau numéro dans `manifest.json`, il montre les anciens.

**Ajouter une langue :** créer le dossier dans `_locales`, ajouter le code dans `LANGUES` (`api/outlook.js`), puis ajouter la langue dans `outils/emoji.py` et le lancer. Pour la recherche, compléter `CHAMPS`, `ETATS`, `OPERATEURS` et `MOTS` dans `api/requete.js` ; `node essais/requete.js` vérifie que l'aide ne montre que des mots compris.

**Ajouter une icône :** la citer dans `outils/icones.py`, ou directement dans `api/ruban.js` ou `api/taches.js`, puis lancer `outils/icones.py`. Il faut une connexion. Certains noms d'icônes sont composés dans le code : une simple recherche ne suffit pas pour juger qu'une icône est inutile.

**Habiller une autre fenêtre :** ajouter son adresse dans `HABILLAGES`, avec une fonction `(win, annuler)`. Tout changement doit ajouter son annulation dans `annuler`.

## 5. Tester

### Essai automatique

```
python3 essais/systeme.py <thunderbird> looklikeoutlook.xpi photos
```

Il crée un profil jetable hors ligne, avec des messages et des agendas inventés, et un petit serveur d'envoi sur l'ordinateur lui-même, qui montre ce qui est vraiment parti. `SANS_ECRAN=1` cache la fenêtre. Un quatrième argument fixe l'échelle de l'affichage, par exemple `1.5`. `PORT=…` permet d'en lancer deux à la fois. Il fait 46 contrôles :

1. installation ;
2. boîte de réception, aucun texte rogné ;
3. boutons de fenêtre dégagés ;
4. conversation ;
5. recherche : critères combinés, croix, critère non compris ;
6. sortie de la recherche et aide ;
7. panneau de recherche : De, période, case, bouton, recherche récente ;
8. ruban de rédaction sans chevauchement, à quatre largeurs ;
9. bloc De / Envoyé / À ;
10. puces automatiques ;
11. bouton des puces automatiques et son menu ;
12. fenêtre Police ;
13. aperçu direct de cette fenêtre : visible aussitôt, retiré par Annuler, gardé par OK en une seule étape d'annulation ;
14. clic droit : étiquette, suivi, importance ;
15. message dans sa fenêtre : pas d'onglet inutile ;
16. création en glissant dans l'agenda ;
17. participants ;
18. Assistant Planification ;
19. périodicité ;
20. fiche d'un évènement ;
21. série qui garde ses données ;
22. tâches : ajouter et modifier ;
23. tâches : filtre, clic droit, cocher ;
24. volet des dossiers : favoris, tous les comptes, ordre, masquage ;
25. regroupement accordé au réglage de Thunderbird ;
26. page d'accueil à la première installation (fait en premier) ;
27. mention : panneau, lien, destinataire ;
28. signature : enregistrer, choisir, annuler, retirer ;
29. annuler l'envoi : rien n'arrive au serveur ;
30. envoi après le délai ;
31. message sans objet ;
32. touches du ruban, sans que la barre de menus s'ouvre ;
33. action rapide : non lu, catégorie, suivi, déplacement ;
34. bloquer puis débloquer un expéditeur ;
35. fenêtre des rappels ;
36. couleurs : thèmes en direct, puis Annuler ;
37. couleurs : palette personnelle ;
38. couleurs : aide de la première fois ;
39. page de l'extension : onglets, ruban, densité ;
40. page de l'extension : Couleurs s'ouvre sur le courrier ;
41. fond blanc en rédaction, en mode sombre, message inchangé ;
42. désactivation sans trace, puis réactivation ;
43. aucune erreur de l'extension dans la console ;
44. couleurs : même mode que Thunderbird ;
45. envoi raté : la fenêtre de rédaction revient ;
46. quitter pendant l'attente : le message revient, rien ne part ;
47. barre de menus dans le bandeau, Fichier et Aide à portée de clic, rien de décalé (sur Mac : rien ne bouge) ;
48. Windows et Linux : menus montrés et cachés par Alt, gardés par un clic le temps du menu ;
49. Windows et Linux : fenêtre étroite, F10, et noms de menus longs ;
50. liens automatiques : espace, Entrée, ponctuation, dans une puce ;
51. bouton des liens automatiques, son menu, annuler et rétablir ;
52. volet des dossiers : sa propre densité, depuis le ruban.

La langue du champ de recherche a son propre essai, sans Thunderbird : `node essais/requete.js`. Les couleurs aussi : `node essais/contraste.js` vérifie que chaque texte de chaque thème a un contraste d'au moins 4,5, et que les couleurs Outlook de `palettes.js` sont celles d'`outlook.css`.

Sur GitHub, Actions > « Windows and Linux » > « Run workflow » lance le même essai sur `main`, sous Windows, sous Windows à 150 % et sous Linux. Au terminal : `gh workflow run essais.yml`. Les photos sont jointes au résultat.

### Résultats

| Système | Thunderbird | Version de l'extension | Résultat |
|---|---|---|---|
| macOS | 162.0 | 3.20.0 | 49 sur 49 |
| macOS | 163.0b4 (bêta) | 3.20.0 | 49 sur 49 |
| Windows, Windows à 150 %, Linux | 162.0 | 3.20.0 | 51 sur 51 |
| macOS | 162.0 | 3.19.0 | 47 sur 47 |
| macOS | 163.0b4 (bêta) | 3.19.0 | 47 sur 47 |
| Windows, Windows à 150 %, Linux | 162.0 | 3.19.0 | 49 sur 49 |
| macOS | 162.0 | 3.18.1 | 47 sur 47 |
| macOS | 163.0b4 (bêta) | 3.18.1 | 47 sur 47 |
| Windows, Windows à 150 %, Linux | 162.0 | 3.18.1 | 47 sur 47 |
| macOS | 162.0 | 3.18.0 | 46 sur 46 |
| macOS | 163.0b4 (bêta) | 3.18.0 | 46 sur 46 |
| Windows, Windows à 150 %, Linux | 162.0 | 3.18.0 | 46 sur 46 |
| macOS | 162.0 | 3.17.2 | 44 sur 44 |
| macOS | 163.0b4 (bêta) | 3.17.2 | 44 sur 44 |
| Windows, Windows à 150 %, Linux | 162.0 | 3.17.2 | 44 sur 44 |
| macOS | 162.0 | 3.17.1 | 43 sur 43 |
| macOS | 163.0b4 (bêta) | 3.17.1 | 43 sur 43 |
| Windows, Windows à 150 %, Linux | 162.0 | 3.17.1 | 43 sur 43 |
| macOS | 162.0 | 3.17.0 | 39 sur 39 |
| macOS | 162.0 | 3.16.1 | 37 sur 37 |
| macOS | 162.0 | 3.16.0 | 37 sur 37 |
| macOS | 163.0b4 (bêta) | 3.16.0 | 37 sur 37 |
| Windows, Windows à 150 %, Linux | 162.0 | 3.16.0 | 37 sur 37 |
| macOS | 162.0 | 3.15.2 | 27 sur 27 |
| macOS | 163.0b4 (bêta) | 3.15.2 | 27 sur 27 |
| Windows, Windows à 150 %, Linux | 162.0 | 3.15.2 | 27 sur 27 |
| macOS | 162.0 | 3.15.1 | 26 sur 26 |
| macOS | 163.0b4 (bêta) | 3.15.1 | 26 sur 26 |
| Windows, Windows à 150 %, Linux | 162.0 | 3.15.1 | 26 sur 26 |
| macOS | 162.0 | 3.15.0 | 26 sur 26 |
| macOS | 163.0b4 (bêta) | 3.15.0 | 26 sur 26 |
| macOS | 162.0 | 3.14.1 | 25 sur 25 |
| macOS | 162.0 | 3.14.0 | 25 sur 25 |
| macOS | 163.0b4 (bêta) | 3.14.0 | 25 sur 25 |
| macOS | 162.0 | 3.13.0 | 23 sur 23 |
| macOS | 163.0 (bêta) | 3.13.0 | 23 sur 23 |
| macOS | 162.0 | 3.12.1 | 21 sur 21 |
| macOS | 162.0 | 3.12.0 | 21 sur 21 |
| macOS | 163.0b4 (bêta) | 3.12.0 | 21 sur 21 |
| macOS | 162.0 | 3.11.0 | 20 sur 20, Thunderbird en anglais |
| macOS | 162.0 | 3.10.1 | 19 sur 19 |
| macOS | 162.0 | 3.9.1 | 17 sur 17 |
| macOS | 163.0b4 (bêta) | 3.9.1 | 17 sur 17 |
| Windows, Windows à 150 %, Linux | 162.0 | 3.9.1 | Réussi |

D'autres essais ont été faits à la main ou par des scripts ponctuels, avec des comptes inventés et un serveur de courrier local :

- largeur des textes dans les sept langues ;
- invitations, réponses, changements d'horaire et annulations ;
- rédaction et réunion ouvertes pendant une désactivation ;
- dossiers, sélection multiple, zoom ;
- contacts en lecture seule ;
- onglet Tâches : tous les champs du détail, tâches périodiques, annulation, clavier, tris, filtres, plusieurs agendas dont un en lecture seule, fenêtre étroite, mode sombre, 461 tâches à la fois ;
- accord avec les réglages natifs de l'agenda ;
- recherche : 35 requêtes sur des messages inventés, suppression, filtre et regroupement dans les résultats, recherches lancées coup sur coup, boîte de 30 000 messages ;
- panneau de recherche : chaque commande, calendrier, date mal écrite, clavier, souris, mode sombre, ouverture depuis l'agenda, et les sept langues avec les traductions officielles de Thunderbird.

### Ce qui n'a pas été vérifié

- de vrais comptes et de vrais envois vers l'extérieur ;
- de vrais serveurs de disponibilité (Exchange, CalDAV) ;
- les lecteurs d'écran ;
- la recherche dans une vraie boîte, et sur un compte Gmail, où elle doit écarter les doublons de « Tous les messages » ;
- l'ouverture réelle de l'application Contacts du Mac ;
- le déplacement d'un évènement à la souris dans la vue Mois ;
- le glisser d'une tâche vers l'agenda ;
- sous Windows et Linux, tout ce que l'essai automatique ne couvre pas ;
- Cmd+K ou Ctrl+K après le dernier ajustement de style de la 3.9.0 ;
- la relecture des traductions par des personnes dont c'est la langue.

## 6. Publier une version

1. Augmenter `version` dans `manifest.json` et compléter `CHANGELOG.md`.
2. Essayer sur la version actuelle de Thunderbird et sur la prochaine bêta, puis ajuster `strict_max_version`.
3. Vérifier que cette version figure dans la [liste du catalogue](https://addons.thunderbird.net/en-US/thunderbird/pages/appversions/). Le catalogue refuse un paquet dont la version maximale lui est inconnue.
4. Enregistrer et pousser sur `main`.
5. Lancer l'essai « Windows and Linux » sur GitHub, attendre les trois résultats, regarder les photos.
6. Créer la version GitHub `vX.Y.Z` avec le fichier `looklikeoutlook.xpi`.
7. Si l'aspect a changé, refaire les captures : `python3 outils/captures.py <Thunderbird en anglais> looklikeoutlook.xpi docs/screenshots`. Les noms et les messages sont inventés.
8. Envoyer le même fichier au catalogue, avec les notes de version et les notes aux relecteurs.

**À chaque version majeure de Thunderbird**, environ une fois par mois, l'extension est désactivée tant que `strict_max_version` n'a pas été relevé. Le mieux est d'essayer la bêta dès sa sortie.

## 7. Limites connues

- Recherche : le texte des messages et le nom des pièces jointes viennent de l'index de Thunderbird. Il ne couvre ni la corbeille, ni les indésirables, ni les messages dont le texte n'a pas été téléchargé, et il ne trouve que des débuts de mots. Les autres critères lisent les messages eux-mêmes et n'ont pas ces limites.
- Recherche : un dossier IMAP jamais ouvert n'a pas encore de messages connus de Thunderbird.
- Une nouvelle version de Thunderbird peut casser une partie de l'extension.
- Si Thunderbird se ferme brutalement juste après la désactivation, la disposition de la barre peut rester. « Personnaliser… » permet de la changer.
- Les autres thèmes de couleur de Thunderbird sont sans effet tant que l'extension est active. La couleur d'accentuation de Thunderbird et l'affichage sur deux lignes ne s'appliquent pas non plus.
- Avec l'option du bloc d'en-tête, la réponse s'écrit toujours au-dessus, même si Thunderbird est réglé autrement.
- L'Assistant Planification dépend de ce que le serveur d'agenda partage.
- Sur Mac, les contacts du système se lisent mais ne se modifient pas dans Thunderbird.
- Volet de lecture en bas sur un petit écran : la liste devient courte.
- L'envoi ne s'annule que pendant le décompte : ensuite, le message est parti.
- Un expéditeur bloqué est reconnu à son adresse. Avec un compte IMAP, le filtre agit quand Thunderbird est ouvert.
- Une conversation dépliée dans la liste va du plus ancien au plus récent.
- Gardent l'aspect de Thunderbird : la fenêtre d'une tâche, le choix d'un agenda, la création d'une liste de contacts.
- Le filtre « En cours » de Thunderbird cache les tâches périodiques qui n'ont pas encore commencé. « À faire » les montre.
- Absent : annuaire des salles.

## 8. Pièges rencontrés

- **Noms partagés.** Les fichiers de `api/` sont chargés dans le même objet : deux `const` du même nom dans deux fichiers empêchent l'extension de démarrer.
- **Recherche.** L'index de Thunderbird range À, Cc et Cci dans une seule colonne : `recherche.js` lit donc les en-têtes de chaque dossier, par tranches de 16 ms pour ne pas bloquer la fenêtre. 30 000 messages demandent moins d'une seconde.
- **Volet des dossiers.** Les trois parties sont des affichages de Thunderbird (`favorite`, `smart`, `all`). Sous les boîtes communes, Thunderbird répète les comptes : `dossiers.js` l'évite quand « Chaque compte » est affiché, et refait la liste quand il ne l'est plus. Un favori posé sur un dossier jamais ouvert n'apparaît pas tout de suite, même sans l'extension.
- **Onglet Tâches.** La liste de Thunderbird reste sous la nôtre, invisible. Ne jamais la mettre en `display: none` : elle cesserait de se charger.
- **Détail d'une tâche (corrigé en 3.14.1).** Enregistrer une note redessine la liste et le détail. Pendant un clic, le clic était perdu ; sous un panneau ouvert, il se fermait. Le dessin attend donc le relâchement de la souris et la fermeture du panneau (`detailOccupe()`, `reprendre()`).
- **Note pas encore enregistrée (corrigé en 3.14.1).** Une note s'enregistre deux secondes après la dernière frappe, ou en quittant le champ. `ouvrirFenetre()` l'enregistre avant d'ouvrir la fenêtre complète, qui sinon partirait de l'ancienne version.
- **Filtres des tâches.** Thunderbird compte en retard une tâche du jour même et range dans « Aujourd'hui » toute tâche sans date de début. `convient()` corrige les deux après son filtre.
- **Beaucoup de tâches d'un coup.** Une synchronisation les apporte une à une. `bientot()` espace les dessins de la liste selon le temps que prend chacun, et un groupe montre 200 lignes à la fois.
- **Essais et Thunderbird ouvert.** Sur Mac, ouvrir une application déjà lancée la ramène devant. Un essai sans écran empêchait donc d'ouvrir son propre Thunderbird : rien ne s'affichait. `essais/systeme.py` lance depuis une copie temporaire de l'application.
- **Panneau de recherche.** Le champ est la seule source : une commande modifie le texte, puis le panneau se repeint d'après lui. La case où l'on écrit n'est pas repeinte, sinon le curseur sauterait.
- **Couleur des panneaux et des menus (corrigé en 3.15.1).** Thunderbird règle `--panel-background-color` avec une règle plus précise qu'une simple classe. Il faut `!important`, posé une seule fois dans `outlook.css`. Une photo de la fenêtre ne montre pas les panneaux : mesurer la couleur de leur partie `content`.
- **Touches d'accès (corrigé en 3.15.2).** Sous Windows et Linux, une touche d'accès absente du libellé s'ajoute à la suite : « To do (M) ». Pour renommer un libellé de Thunderbird, passer par `renommerLibelle()`, qui retire la touche au besoin. Sur Mac, rien ne se voit ; l'essai cherche ces touches.
- **Minuteurs au démarrage.** Un `setTimeout` qui repose nos ajouts doit être annulé à la désactivation, sinon ils reviennent juste après.
- **Brouillon perdu (corrigé en 3.9.0).** Ajouter ou retirer une feuille de style reconstruit l'éditeur d'une rédaction ouverte, qui oublie que le message a changé. Thunderbird le fermait alors sans rien demander. `retenirMail()` note le changement avant chaque ajout et chaque retrait.
- **Réglage personnel égal au nôtre.** Thunderbird n'enregistre pas un choix identique à la valeur par défaut. Comme l'extension change cette valeur, le choix de la personne disparaîtrait. `choixPerso` le garde.
- **Fenêtre à moitié habillée.** Si une étape échoue dans une fenêtre, tout y est défait, plutôt que de laisser un mélange.
- **Réunion « Provisoire ».** `STATUS:TENTATIVE` change ce que voient les invités. Pour une réunion, l'extension écrit `X-MICROSOFT-CDO-BUSYSTATUS`, qui ne concerne que son propre agenda.
- **Enregistrer envoie.** Enregistrer une réunion avec des participants leur envoie un message. Le petit bouton Enregistrer et Ctrl+S le demandent d'abord.
- **Menus sur Mac.** Les menus natifs n'affichent ni les icônes ni les couleurs, d'où `widget.macos.native-context-menus`.
- **Agenda d'un profil neuf.** Thunderbird le laisse désactivé jusqu'à la première utilisation. Une échéance de suivi n'y crée donc pas de tâche avant.
- **Thèmes.** Un thème installé ensuite recouvre les couleurs : `theme.js` écoute ce changement et remet les siennes.
- **Identités.** Dans Thunderbird 162, une identité n'a pas de propriété pour le « -- » au-dessus de la signature, et les dossiers n'ont plus `compareSortKeys`. Lire le réglage `mail.identity.<clé>.suppress_signature_separator`, et trier avec `FolderUtils.compareFolders`.
- **Essais et questions de Thunderbird.** Une boîte de confirmation suspend le script d'essai en cours : la réponse part d'une minuterie indépendante de la fenêtre, et la suite se vérifie dans un autre script.
- **Feuilles de style.** Ne pas imbriquer les règles : le contrôle du catalogue donne un avertissement pour chacune. Une règle dans `@media` ne pose pas de problème.
