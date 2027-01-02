# Catalogue listing for LookLikeOutlook 3.19.0

Texts for [addons.thunderbird.net](https://addons.thunderbird.net), in the order of the submission form. On GitHub, each block has a copy button.

- [Upload](#upload)
- [Describe the add-on](#describe-the-add-on)
- [Notes for reviewers](#notes-for-reviewers)
- [Icon and screenshots](#icon-and-screenshots)
- [French version](#french-version)

## Upload

| Field | Value |
|---|---|
| Where to distribute | On this site |
| File | `looklikeoutlook-3.19.0.xpi` |
| Source code | Yes: `looklikeoutlook-3.19.0-source.zip`. Scripts write the icons, the emoji names and part of the translations |

## Describe the add-on

**Name** (50 characters at most)

```
LookLikeOutlook
```

**Address** (30 characters at most)

```
looklikeoutlook
```

**Summary** (250 characters at most; filled in from the add-on in all seven languages)

```
Makes Thunderbird look and work like modern Outlook: ribbon, conversations, dark mode, compose window, calendar with Scheduling Assistant, and contacts. Independent project, not affiliated with Microsoft.
```

**Description**

```
Used to Outlook? LookLikeOutlook gives Thunderbird a familiar layout: a ribbon, a three-line message list, a full compose window and an Outlook-style calendar, in light and dark mode. Your accounts, messages and folders stay in Thunderbird.

<b>Mail</b>
<ul>
<li>Ribbon with Home, Send / Receive, Folder and View tabs. The small arrow on its right switches between classic, simplified and tabs only.</li>
<li>Sender avatars, a preview line, quick actions when you hover over a message, and All / Unread tabs.</li>
<li>Conversations in the list and in the reading pane, or separate messages.</li>
<li>Folder pane with your favorites at the top, and one shared inbox for all your accounts if you want it.</li>
<li>Colour categories, follow-up flags with a due date, and importance marks. They use Thunderbird's own tags, stars and tasks.</li>
<li>Quick Steps: one click can categorize, flag and move a message. You can also block a sender, with an ordinary Thunderbird filter.</li>
<li>Search with criteria such as from:, to:, cc:, date: or is:unread, combined with AND, OR and NOT. Click the search box to pick dates, people, unread or attachments instead of typing.</li>
</ul>

<b>Writing</b>
<ul>
<li>Undo send: a message waits 10 seconds before it leaves. Choose another delay, or none, in the settings.</li>
<li>Type @ and a name to add someone to the recipients, and pick your signature from the ribbon.</li>
<li>Full formatting ribbon, Font and Paragraph windows with live preview, emoji search, and attachments above the text.</li>
<li>Picture tools: border, shadow, crop, rotate, resize and alt text.</li>
<li>Replies and forwards show the original message under a From / Sent / To / Subject block.</li>
<li>Automatic bullets: type a hyphen, a space and some text, then press Enter.</li>
<li>In dark mode, the White page button shows your message on white while you write. Only the display changes.</li>
</ul>

<b>Calendar</b>
<ul>
<li>Click an event to see its details, join the video call or answer the invitation. Drag across the grid to create one.</li>
<li>Meeting window with Scheduling Assistant and Tracking tabs, and the Free, Tentative, Busy, Away and Working elsewhere statuses.</li>
<li>Invitations and replies you receive appear as a clear card.</li>
</ul>

The Tasks tab is laid out like the mail: a list grouped by due date, and a pane to edit the selected task. Contacts share the same style.

Pick your colors from the View tab: Outlook, Mist or Sand in light mode, Outlook, Dracula or Nord in dark mode, or your own palette. Thunderbird changes as you choose.

<b>What it changes in Thunderbird</b>
<ul>
<li>Messages you send: the From / Sent / To / Subject block in replies and forwards, no "-- " line above your signature, automatic bullets, and @names turned into links. Sending is also delayed by 10 seconds. You can turn off each of these in Add-ons and Themes, LookLikeOutlook.</li>
<li>Display: colours, icons, toolbar, message font, double-click opens a message in a new window, event location shown in the calendar. Thunderbird's other colour themes have no effect while the add-on is active.</li>
</ul>
Turning the add-on off gives you back Thunderbird's own look and settings. The tags, flags and tasks you created are kept, and so are the filter of blocked senders and your saved signatures.

<b>Privacy</b>
LookLikeOutlook collects nothing and sends no data to its author or to any third party. Thunderbird says that it has full access to your computer: every add-on that changes Thunderbird's own windows shows this message.

<b>Good to know</b>
<ul>
<li>For Thunderbird 162 and 163. After a major Thunderbird update, the add-on may stay off until a new version has been tested.</li>
<li>Save your open drafts before you install or update it, then restart Thunderbird.</li>
<li>The Scheduling Assistant shows other people's availability only if your calendar server shares it.</li>
<li>On Windows and Linux, press Alt to show a letter on each ribbon button. On a Mac, turn this on in the settings.</li>
<li>Room directories are not included.</li>
<li>In English, French, German, Italian, Spanish, Russian and Simplified Chinese. The last five have not been proofread by native speakers.</li>
</ul>

LookLikeOutlook is an independent project, not affiliated with or endorsed by Microsoft or Mozilla. Outlook is a trademark of Microsoft.
```

| Field | Value |
|---|---|
| This add-on is experimental | Leave unticked, or tick it to start with reduced visibility |
| Requires payment | No |
| Categories (2 at most) | Appearance and Customization; Calendar |
| Tags | ribbon, outlook, dark mode, calendar, conversations, compose, categories, scheduling |
| Support website | `https://github.com/Julienfrom94/LookLikeOutlook/issues` |
| Homepage | `https://github.com/Julienfrom94/LookLikeOutlook` |
| Licence | Mozilla Public License 2.0 |
| End-user licence agreement | None |

**Privacy policy**

```
LookLikeOutlook does not collect or share personal data, and it contains no statistics, advertising or tracking.

What it reads. To show its windows, the add-on reads messages, contacts, calendars and settings that are already in Thunderbird. It does this on your computer only.

What it saves. In your Thunderbird profile, it saves its own display choices (for example the colors, the ribbon layout, the grouping of conversations and recently used emoji), your last four searches, which you can clear from the search panel, your Quick Steps, the signatures you save, and a follow-up note on the messages you flag. Blocking a sender adds that address to an ordinary Thunderbird message filter. Categories, follow-up dates, events and contacts that you create are saved as ordinary Thunderbird tags, tasks, events and contacts. If these belong to an online account, Thunderbird synchronises them with that account as usual.

What is sent. The add-on itself makes no network connection. Thunderbird sends the messages, invitations and replies that you choose to send. When you open the Scheduling Assistant, Thunderbird asks your own calendar servers whether the attendees are free, which sends them the attendees' addresses and the dates.

Removal. When you remove the add-on, Thunderbird's own look and settings return. Your Quick Steps, your saved signatures (file looklikeoutlook-signatures.json), the filter of blocked senders and a few display choices stay in your profile. You can delete the signatures from the Signature menu before you remove the add-on, and the filter in Message Filters at any time.

Questions: use the support website shown on this page.
```

**Release notes for 3.19.0**

```
First version in the Thunderbird add-ons catalogue, for Thunderbird 162 and 163.

If you installed an earlier version from a file:
- From feedback on Reddit: on Windows and Linux, the menu bar is now in the title bar, next to the search box. Alt shows or hides it.
- Undo send: the compose window disappears as soon as you click Send, and a small box at the bottom right of the main window counts down. Undo brings the message back as it was.
- The Colors panel now keeps the colors you see when you click OK, even if Thunderbird was set to the other mode, light or dark.
- The panel offers Light, Dark or Automatic (like your computer). It is the same setting as in Add-ons and Themes.
- Save your open drafts before you update, then restart Thunderbird.
```

## Notes for reviewers

```
BUILD INSTRUCTIONS
The source archive contains README.md and BUILD.md. On macOS or Linux, with Python 3.9 or later, zip 3.0 and an internet connection:
1. Unzip the source archive and open a terminal in its folder.
2. Run ./build.sh. It creates looklikeoutlook.xpi.
3. Unzip that file and the submitted XPI into two folders, then run diff -r on them: the files are identical.
No Node.js or npm is needed. Tested on macOS 15 and Debian 12.

WHAT IT IS
A restyling of Thunderbird's own windows: main window, message window, compose, event window, calendar and address book. No account, server or payment is needed. Nothing is minified or compiled: the XPI is the "extension" folder of the public repository, zipped. Three small scripts write the icons, the emoji names and part of the translations. In the source archive, ./build.sh runs every step, and BUILD.md gives the requirements and how to compare the result with the XPI. The add-on downloads nothing when it runs. Source: https://github.com/Julienfrom94/LookLikeOutlook

WHY AN EXPERIMENT
Built-in WebExtension APIs cannot restyle these windows, replace the message list row, add a ribbon to them or add tabs to the event window. That is the whole purpose of the add-on, so there is one Experiment ("modernRibbon") started at "startup".
I know the guidelines prefer small Experiments with the logic in the WebExtension. Here almost all the code builds or adjusts elements inside Thunderbird's own documents, so it has to run there. It is split into one file per area (see below). I am ready to restructure parts of it if you tell me which ones matter to you.
The API exposed to the options page has four functions: "lire" (read), "ecrire" (write), limited by the schema to eight named settings (booleans, whole numbers from 0 to 60, and the ribbon layout "classique" or "simplifie"), "accueil", which opens the welcome page, and "couleurs", which opens the Colors panel.

WHERE TO LOOK
- api/outlook.js: startup, shutdown, settings, message list, message header, compose ribbon. Start at "Mise en place" (setup), near the end.
- api/ruban.js: main ribbon. api/conversations.js: conversations. api/signes.js: tags, follow-up, context menus.
- api/requete.js: parser of the search box. api/recherche.js: goes through the message headers, and reads the Gloda index (SELECT only) for message text and attachment names.
- api/dossiers.js: folder pane. api/taches.js: Tasks tab.
- api/images.js, api/police.js, api/paragraphe.js: picture, font and paragraph tools. api/puces.js: automatic bullets.
- api/envoi.js: undo send. api/mentions.js: @name. api/signature.js: signatures. api/rapides.js: Quick Steps. api/bloquer.js: sender blocking. api/touches.js: ribbon keys. api/menus.js: place of the menu bar. api/accueil.js: welcome page.
- api/agenda.js, api/fiche.js, api/evenement.js, api/invitation.js: calendar, event card, event window, invitation card.
- api/palettes.js: colour themes and the user's own palette. api/theme.js: Thunderbird's general colours. api/couleurs.js: Colors panel.
Comments are in French. docs/DOCUMENTATION.md in the repository describes the architecture in English, with the meaning of the French names. I can translate any part you need.

POINTS YOU MAY WANT TO CHECK
- Network: no XMLHttpRequest, WebSocket or remote script. fetch is used once, in api/signature.js, when the user saves selected text as a signature: it reads the pictures of the message being written, to store them as data: URLs. http and https pictures are skipped. Free/busy information comes from Thunderbird's own cal.freeBusyService.
- innerHTML: only read, to detect a change (api/police.js) and to save a signature (api/signature.js). Never assigned. A signature is inserted through nsIParserUtils.parseFragment, which removes scripts and forms. A mention is built with DOM methods, then inserted in the editor with the insertHTML command so that it can be undone. DOMParser: used once, to give a size to an SVG picture that the user inserts (api/images.js); the picture is then turned into a PNG.
- nsIProcess: used once, in habillerContacts (api/outlook.js), on macOS only. When the user clicks "Edit in Contacts" on a card of the system address book, or double-clicks it, /usr/bin/open receives an addressbook:// link with the card's identifier.
- Search: I know the guide prefers browser.messages.query() to an Experiment that uses Gloda. Most criteria (sender, recipients, date, size, tags, flags, folder) are tested on the message headers, because they can be combined with AND, OR, NOT and parentheses, and the results open in Thunderbird's own message list. Gloda is used for one thing only, in lireIndex (api/recherche.js): one SELECT that finds the words typed in message text or attachment names. I can move that lookup to messages.query() if you prefer.
- Undo send: CompleteGenericSendMessage in the compose window is wrapped. It hides the compose window (nsIBaseWindow.visibility), shows a small box in the main window, waits for the chosen delay, then calls Thunderbird's own function, or stops if the user cancels or quits. The window is never closed by the add-on, and it is shown again on cancel, on quit, when Thunderbird opens a dialog for it, and when sending fails. The add-on never sends anything itself.
- Blocked senders: one filter per account, created with Thunderbird's filter API after a confirmation, visible in Message Filters.
- Files: the add-on writes one file, looklikeoutlook-signatures.json, in the profile.
- Welcome page: a dialog in the main window, shown once after the first installation. It makes no network request.
- Colors: the themes are one style sheet, built from the constants in api/palettes.js and loaded as a data: URL. A personal palette is stored as JSON in a preference; on reading, only known names and #rrggbb values are kept. Received messages and the compose area get the theme's background and text colour from a user style sheet, only on screen: nothing is written in the message. Light, Dark and Automatic in the panel write Thunderbird's own preference, ui.systemUsesDarkTheme, as the Add-ons and Themes page does (ecrireMode in api/theme.js). If Thunderbird's Light or Dark theme is active, choosing a mode enables the System theme instead. This happens only when the user picks a mode; Cancel restores both, and the choice stays after removal. The White page button of the compose window (fondBlanc in api/outlook.js) works the same way.
- Icon names: a few are assembled in the code (for example person_add / person_delete in api/evenement.js), so a text search can make a used icon look unused.
- Messages in a conversation are displayed by Thunderbird's own about:message page, so remote content blocking is unchanged.
- Settings: the list is PREFS in api/outlook.js. Those are changed on the default branch only, while the add-on is active, and put back on shutdown. The initial layout of the toolbar, quick filter bar and folder pane header is noted before it is changed, and put back when the add-on is disabled or removed.
- Changes to sent messages: the header block in replies and forwards, the signature separator, automatic bullets and mentions. All four are described in the listing, the first three are also on the welcome page, and all can be turned off on the options page.
- Cleanup: every change to a window has an undo function, run on shutdown in reverse order. The automatic test disables the add-on and checks that no element of it is left.

HOW TO TEST (about 5 minutes, any profile with one mail account)
1. Install: a welcome page opens. Close it, then restart Thunderbird. Select a message: avatars, preview line, ribbon.
2. Use the arrow at the right end of the ribbon to switch between classic and simplified.
3. Right-click a message: Categorize, then Follow up > Tomorrow. A task is created in the calendar (in a new profile, open the calendar once first).
4. Reply to a message: ribbon, header block above the quoted text. The small arrow under "Basic text" opens the Font window; changes show in the message at once and Cancel removes them.
5. Click the search box: a panel opens. Pick "7 days", then Search. The criteria appear above the results. The "?" lists everything you can type.
6. Open the calendar, drag across a few hours: the event window opens. Add two addresses, then open Scheduling Assistant.
7. Click an event in the calendar: its card opens.
8. Open the Tasks tab, type a task in "Add a task" and press Enter. Edit it in the pane on the right.
9. In the ribbon, Quick Steps > New Quick Step: choose a category and a folder, save, then click it with a message selected.
10. Write a message to yourself and click Send: the window disappears and a small box at the bottom right of the main window counts down for 10 seconds. "Undo" brings the message back.
11. In the ribbon, View > Colors: pick Sand, then Dark and Dracula. The window changes at once. Cancel puts everything back; OK keeps what you see.
12. Disable the add-on: Thunderbird's own interface returns.

AUTOMATIC TEST
essais/systeme.py runs 47 checks on macOS and 49 on Windows and Linux, in a throwaway profile, with a small mail server on the local machine. 3.19.0 passes all of them on macOS with Thunderbird 162.0 and 163.0b4, and on Windows and Linux with 162.0.

VALIDATOR MESSAGES
"strict_max_version" is set on purpose: this is an Experiment, so each new Thunderbird version is tested before it is allowed.

THIRD-PARTY FILES
No third-party code. Icons: Fluent UI System Icons 1.1.348, MIT, https://www.npmjs.com/package/@fluentui/svg-icons/v/1.1.348 . Emoji names: emojibase-data 16.0.3, MIT, https://www.npmjs.com/package/emojibase-data/v/16.0.3 . Both are reduced by the scripts in "outils"; VENDORS.md explains how.
```

## Icon and screenshots

These are added on the add-on's own page, after the upload.

**Icon:** [`icon-512.png`](icon-512.png), 512 × 512. It is the add-on's own `icons/logo.svg`, drawn for this project.

**Screenshots:** eleven PNG files of 2400 × 1800, in [`docs/screenshots`](../screenshots), made by `outils/captures.py`. Names, messages and availability are invented. Add them in this order, and paste each description into the caption field.

1. `01-mail.png`

   ```
   Your mail with the layout you know from Outlook. The main actions are in the ribbon at the top, and each message shows its sender, its subject and a line of preview.
   ```

2. `02-search.png`

   ```
   Click the search box to pick people, dates, attachments or unread messages. Your choices appear in the box as criteria, which you can also type yourself: from:sofia since:30d file:yes.
   ```

3. `03-conversation-dark.png`

   ```
   A conversation in dark mode. The newest message is open at the top, and the earlier ones unfold with a click.
   ```

4. `04-compose.png`

   ```
   The compose window and its full ribbon: fonts, colours, lists, tables, pictures and emoji. Attachments stay visible above the text.
   ```

5. `05-calendar.png`

   ```
   The calendar in week view. Click an event to see its time, its attendees and its notes, then join the meeting from the same card.
   ```

6. `06-meeting.png`

   ```
   The meeting window. The dot next to each name shows who accepted, who answered "tentative" and who has not replied yet.
   ```

7. `07-scheduling.png`

   ```
   The Scheduling Assistant shows when everyone is free, if their calendar server shares it. A hatched row means that the server gave no information.
   ```

8. `08-tasks.png`

   ```
   Your tasks, grouped by due date. Select one to change its date, reminder, category or notes in the pane on the right.
   ```

9. `09-invitation.png`

   ```
   An invitation you received, shown as a card with the time, the place and the attendees' answers. It also tells you when you already have something planned.
   ```

10. `10-message.png`

    ```
    A message opened in its own window, with its own ribbon to reply, file, categorize, print or zoom.
    ```

11. `11-undo-send.png`

    ```
    Undo send: after you click Send, a small box counts down at the bottom right. Undo brings the message back as it was.
    ```

## French version

Choose French in the language menu of the form, then paste these texts. The summary is filled in from the add-on.

**Résumé**

```
Donne à Thunderbird l’aspect et les outils de l’Outlook actuel : ruban, conversations, mode sombre, rédaction, agenda avec Assistant Planification et contacts. Projet indépendant, sans lien avec Microsoft.
```

**Description**

```
Vous avez l’habitude d’Outlook ? LookLikeOutlook donne à Thunderbird une disposition familière : un ruban, une liste de messages sur trois lignes, une fenêtre de rédaction complète et un agenda façon Outlook, en clair et en sombre. Vos comptes, vos messages et vos dossiers restent dans Thunderbird.

<b>Courrier</b>
<ul>
<li>Ruban avec les onglets Accueil, Envoi/réception, Dossier et Affichage. La petite flèche à droite permet de choisir le ruban classique, le ruban simplifié ou les onglets seuls.</li>
<li>Pastilles des expéditeurs, ligne d’aperçu, actions rapides au survol d’un message, onglets Tous / Non lus.</li>
<li>Conversations dans la liste et dans le volet de lecture, ou messages séparés.</li>
<li>Volet des dossiers avec vos favoris en haut et, si vous le souhaitez, une boîte de réception commune à tous vos comptes.</li>
<li>Catégories de couleur, suivi avec échéance et importance. Ce sont les étiquettes, les étoiles et les tâches de Thunderbird.</li>
<li>Actions rapides : un clic peut classer un message, le marquer pour suivi et le déplacer. Vous pouvez aussi bloquer un expéditeur, avec un filtre ordinaire de Thunderbird.</li>
<li>Recherche par critères, comme de:, à:, cc:, date: ou est:nonlu, combinés avec ET, OU et SAUF. Un clic dans le champ permet de choisir dates, personnes, non lus ou pièces jointes sans rien taper.</li>
</ul>

<b>Rédaction</b>
<ul>
<li>Annuler l’envoi : un message attend 10 secondes avant de partir. Vous pouvez choisir un autre délai, ou aucun, dans les réglages.</li>
<li>Tapez @ et un nom pour ajouter une personne aux destinataires, et choisissez votre signature dans le ruban.</li>
<li>Ruban de mise en forme complet, fenêtres Police et Paragraphe avec aperçu direct dans le message, recherche d’emojis, pièces jointes au-dessus du texte.</li>
<li>Outils d’image : bordure, ombre, rognage, rotation, taille et texte de remplacement.</li>
<li>Les réponses et les transferts montrent le message d’origine sous un bloc De / Envoyé / À / Objet.</li>
<li>Puces automatiques : tapez un tiret, une espace et du texte, puis appuyez sur Entrée.</li>
<li>En mode sombre, le bouton « Fond blanc » montre votre message sur du blanc pendant que vous écrivez. Seul l’affichage change.</li>
</ul>

<b>Agenda</b>
<ul>
<li>Cliquez sur un évènement pour voir ses détails, rejoindre la visioconférence ou répondre à l’invitation. Glissez la souris sur la grille pour en créer un.</li>
<li>Fenêtre de réunion avec les onglets Assistant Planification et Suivi, et les disponibilités Disponible, Provisoire, Occupé, Absent et Travail ailleurs.</li>
<li>Les invitations et les réponses reçues s’affichent sous forme de carte.</li>
</ul>

L’onglet Tâches est disposé comme le courrier : une liste groupée par échéance, et un volet pour modifier la tâche choisie. Les contacts suivent le même style.

Choisissez vos couleurs dans l’onglet Affichage : Outlook, Brume ou Sable en clair, Outlook, Dracula ou Nord en sombre, ou votre propre palette. Thunderbird change à mesure que vous choisissez.

<b>Ce que l’extension change dans Thunderbird</b>
<ul>
<li>Les messages que vous envoyez : le bloc De / Envoyé / À / Objet dans les réponses et les transferts, la ligne « -- » retirée au-dessus de la signature, les puces automatiques et les @noms transformés en liens. L’envoi est aussi retardé de 10 secondes. Chacun se désactive dans Modules complémentaires et thèmes, LookLikeOutlook.</li>
<li>L’affichage : couleurs, icônes, barre d’outils, police des messages, ouverture dans une nouvelle fenêtre au double-clic, lieu des évènements dans l’agenda. Les autres thèmes de couleur de Thunderbird sont sans effet tant que l’extension est active.</li>
</ul>
Désactiver l’extension rend à Thunderbird son aspect et ses réglages. Les étiquettes, les suivis et les tâches que vous avez créés sont conservés, ainsi que le filtre des expéditeurs bloqués et vos signatures enregistrées.

<b>Vie privée</b>
LookLikeOutlook ne collecte rien et n’envoie aucune donnée à son auteur ni à un tiers. Thunderbird prévient qu’elle a un accès complet à l’ordinateur : toutes les extensions qui modifient ses fenêtres affichent ce message.

<b>Bon à savoir</b>
<ul>
<li>Pour Thunderbird 162 et 163. Après une mise à jour importante de Thunderbird, l’extension peut rester désactivée le temps qu’une nouvelle version soit testée.</li>
<li>Enregistrez vos brouillons ouverts avant de l’installer ou de la mettre à jour, puis redémarrez Thunderbird.</li>
<li>L’Assistant Planification ne montre la disponibilité des autres que si votre serveur d’agenda la partage.</li>
<li>Sous Windows et Linux, la touche Alt affiche une lettre sur chaque bouton du ruban. Sur Mac, cela s’active dans les réglages.</li>
<li>Il n’y a pas d’annuaire des salles.</li>
<li>En français, anglais, allemand, italien, espagnol, russe et chinois simplifié. Les cinq dernières langues n’ont pas été relues par des personnes dont c’est la langue.</li>
</ul>

LookLikeOutlook est un projet indépendant, sans lien avec Microsoft ni Mozilla. Outlook est une marque de Microsoft.
```

**Règles de confidentialité**

```
LookLikeOutlook ne collecte et ne partage aucune donnée personnelle. L’extension ne contient ni statistiques, ni publicité, ni suivi.

Ce qu’elle lit. Pour afficher ses fenêtres, l’extension lit les messages, les contacts, les agendas et les réglages déjà présents dans Thunderbird, uniquement sur votre ordinateur.

Ce qu’elle enregistre. Dans votre profil Thunderbird, elle enregistre ses propres choix d’affichage (par exemple les couleurs, la forme du ruban, le regroupement des conversations et les emojis récents), vos quatre dernières recherches, que vous pouvez effacer depuis le panneau de recherche, vos actions rapides, les signatures que vous enregistrez, et une note de suivi sur les messages que vous marquez. Bloquer un expéditeur ajoute son adresse à un filtre de messages ordinaire de Thunderbird. Les catégories, les échéances, les évènements et les contacts que vous créez sont des étiquettes, des tâches, des évènements et des contacts ordinaires de Thunderbird. S’ils appartiennent à un compte en ligne, Thunderbird les synchronise avec ce compte comme d’habitude.

Ce qui est envoyé. L’extension n’établit elle-même aucune connexion. Thunderbird envoie les messages, les invitations et les réponses que vous décidez d’envoyer. Quand vous ouvrez l’Assistant Planification, Thunderbird demande à vos propres serveurs d’agenda si les participants sont libres, ce qui leur transmet les adresses des participants et les dates.

Suppression. Quand vous supprimez l’extension, Thunderbird retrouve son aspect et ses réglages. Vos actions rapides, vos signatures enregistrées (fichier looklikeoutlook-signatures.json), le filtre des expéditeurs bloqués et quelques choix d’affichage restent dans votre profil. Vous pouvez supprimer les signatures depuis le menu Signature avant de retirer l’extension, et le filtre dans Filtres de messages à tout moment.

Questions : utilisez le site d’assistance indiqué sur cette page.
```

**Notes de version**

```
Première version dans le catalogue de Thunderbird, pour Thunderbird 162 et 163.

Si vous aviez installé une version précédente depuis un fichier :
- D'après des retours sur Reddit : sous Windows et Linux, la barre de menus est maintenant dans la barre de titre, à côté de la recherche. Alt l'affiche ou la cache.
- Annuler l’envoi : la fenêtre de rédaction disparaît dès le clic sur Envoyer, et une petite case en bas à droite de la fenêtre principale fait le décompte. Annuler fait revenir le message tel quel.
- Le panneau Couleurs garde maintenant les couleurs affichées quand vous cliquez sur OK, même si Thunderbird était réglé sur l’autre mode, clair ou sombre.
- Le panneau propose En clair, En sombre ou Automatique (comme l’ordinateur). C’est le même réglage que dans Modules complémentaires et thèmes.
- Enregistrez vos brouillons ouverts avant la mise à jour, puis redémarrez Thunderbird.
```

**Descriptions des captures**

1. `01-mail.png`

   ```
   Votre courrier, avec la disposition que vous connaissez d’Outlook. Les actions principales sont dans le ruban, en haut, et chaque message montre son expéditeur, son objet et une ligne d’aperçu.
   ```

2. `02-search.png`

   ```
   Cliquez dans la recherche pour choisir des personnes, des dates, les pièces jointes ou les non lus. Vos choix s’inscrivent dans le champ sous forme de critères, que vous pouvez aussi taper vous-même.
   ```

3. `03-conversation-dark.png`

   ```
   Une conversation en mode sombre. Le message le plus récent est ouvert en haut, et les précédents se déplient d’un clic.
   ```

4. `04-compose.png`

   ```
   La fenêtre de rédaction et son ruban complet : polices, couleurs, listes, tableaux, images et emojis. Les pièces jointes restent visibles au-dessus du texte.
   ```

5. `05-calendar.png`

   ```
   L’agenda en vue semaine. Cliquez sur un évènement pour voir son horaire, ses participants et ses notes, puis rejoignez la réunion depuis la même fiche.
   ```

6. `06-meeting.png`

   ```
   La fenêtre de réunion. Le rond à côté de chaque nom montre qui a accepté, qui a répondu « provisoire » et qui n’a pas encore répondu.
   ```

7. `07-scheduling.png`

   ```
   L’Assistant Planification montre quand tout le monde est libre, si le serveur d’agenda de chacun le partage. Une ligne hachurée signifie que le serveur n’a donné aucune information.
   ```

8. `08-tasks.png`

   ```
   Vos tâches, groupées par échéance. Choisissez-en une pour modifier sa date, son rappel, sa catégorie ou ses notes dans le volet de droite.
   ```

9. `09-invitation.png`

   ```
   Une invitation reçue, présentée sous forme de carte avec l’horaire, le lieu et les réponses des participants. Elle signale aussi quand vous avez déjà quelque chose de prévu.
   ```

10. `10-message.png`

    ```
    Un message ouvert dans sa propre fenêtre, avec son ruban pour répondre, classer, ajouter une catégorie, imprimer ou zoomer.
    ```

11. `11-undo-send.png`

    ```
    Annuler l’envoi : après le clic sur Envoyer, une petite case fait le décompte en bas à droite. Annuler fait revenir le message tel quel.
    ```
