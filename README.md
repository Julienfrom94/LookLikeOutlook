# LookLikeOutlook

Makes Thunderbird look and work like modern Outlook, in light and dark mode.

*[Lire en français](#en-français)*

![Mail window](docs/screenshots/01-mail.png)

| Search | Dark mode and conversations |
|---|---|
| ![Search panel](docs/screenshots/02-search.png) | ![Dark mode](docs/screenshots/03-conversation-dark.png) |

| Calendar | Tasks |
|---|---|
| ![Calendar](docs/screenshots/05-calendar.png) | ![Tasks tab](docs/screenshots/08-tasks.png) |

| New meeting | Scheduling Assistant |
|---|---|
| ![Meeting window](docs/screenshots/06-meeting.png) | ![Scheduling Assistant](docs/screenshots/07-scheduling.png) |

| Compose window | Invitation received |
|---|---|
| ![Compose window](docs/screenshots/04-compose.png) | ![Invitation](docs/screenshots/09-invitation.png) |

| Undo send, at the bottom right |
|---|
| ![Undo send](docs/screenshots/11-undo-send.png) |

## What it changes

**Mail**
- A ribbon with Home, Send / Receive, Folder and View tabs. The small arrow on its right switches between the classic ribbon, the simplified one and tabs only. A message opened in its own window has a ribbon too.
- Sender avatars, a preview line, quick actions when you hover over a message, All / Unread tabs and three densities. The folder pane can have its own density.
- Quick Steps that do several things in one click, and a command to block a sender.
- Conversations, colour categories, follow-up flags with a due date, and importance marks. They use Thunderbird's own tags, stars and settings.
- Search with criteria: `from:`, `to:`, `cc:`, `date:`, `is:unread`… combined with AND, OR and NOT. Click the box to pick dates, people, unread or attachments instead of typing. The "?" next to it lists every criterion.

**Writing**
- Undo send: 10 seconds to change your mind after you click Send. The message waits in a small box at the bottom right.
- Type `@` and a name to add someone to the recipients, and pick your signature from the ribbon.
- A full ribbon, font and paragraph windows, emoji search, and attachments above the text.
- Picture tools: borders, shadows, cropping, rotation and resizing.
- A From / Sent / To / Subject block above the original message when you reply or forward.
- Type `- text` and press Enter to start a bulleted list. Undo, or the small button next to the list, brings the hyphens back.
- Web and email addresses become links as you type. The same small button undoes the link or turns this off.

**Calendar**
- Click an event to see its details, join the video call or answer the invitation. Drag across the grid to create one.
- A meeting window with Scheduling Assistant and Tracking tabs, attendees picked from your address book, and Outlook's availability types: free, tentative, busy, away, working elsewhere.
- Clear cards for the invitations and replies you receive.

The Tasks tab is laid out like the mail: a list grouped by due date, and a pane to edit the selected task. Contacts share the same style. The add-on is available in English, French, German, Italian, Spanish, Russian and Simplified Chinese.

## Install

You need Thunderbird 162 or 163.

1. Download `looklikeoutlook.xpi` from the [latest release](../../releases/latest).
2. In Thunderbird, open **Add-ons and Themes**, click the gear, then **Install Add-on From File…** and choose the file.
3. Accept the permission request, then restart Thunderbird.

Thunderbird warns that the add-on has full access to your computer. Every add-on that changes Thunderbird's own windows needs this. LookLikeOutlook sends no data anywhere: everything it uses is inside the file.

To update, save your open drafts, install the newer file the same way, then restart Thunderbird.

## Settings

A welcome page asks for the main choices after the first installation. Everything can be changed later in **Add-ons and Themes → LookLikeOutlook**, including what affects the messages you send:

- the From / Sent / To / Subject block in replies and forwards;
- leaving out the `-- ` line above the signature;
- starting a bulleted list when a line begins with a hyphen and a space;
- turning web and email addresses into links as you type;
- turning `@name` into a link and adding the person to the recipients;
- the delay before a message leaves (10 seconds at first).

**Colors:** choose **View → Colors** in the ribbon. Light mode has Outlook, Mist and Sand; dark mode has Outlook, Dracula and Nord; and you can change each element yourself. Thunderbird changes as you choose.

On Windows and Linux, press Alt to show a letter on each ribbon button, and the menus (File, Edit, View…) next to the search box. On a Mac, turn the letters on in the same page.

Disabling or removing the add-on gives you Thunderbird's own look and settings back. The tags, flags and tasks you created are kept, and so is the filter that blocks senders.

## Tested on

Thunderbird 162 and the 163 beta, with test accounts. macOS had the most complete testing. On Windows and Linux, an automatic test checks the main windows for every version. German, Italian, Spanish, Russian and Chinese have not been proofread by native speakers.

## Known limits

- It relies on Thunderbird's internal code. After a major Thunderbird update, it may stay off until a new version has been tested.
- Other colour themes have no effect while it is active.
- If Thunderbird crashes within seconds of disabling the add-on, its toolbar layout can stay. Right-click the toolbar and choose **Customize…** to change it.
- The Scheduling Assistant can only show other people's availability if your calendar server shares it.
- On a Mac, contacts from the system address book can be read but not changed in Thunderbird. The add-on offers to copy them, or to open them in Contacts.
- Room directories are not available.

Found a problem? [Open an issue](../../issues) with your Thunderbird version, your system and a screenshot without personal information.

## Build

`./emballer.sh` creates `looklikeoutlook.xpi` from the `extension` folder. The scripts in `outils` download the icons and the emoji names again, and write the translations. `python essais/systeme.py <thunderbird> looklikeoutlook.xpi photos` runs the automatic test in a throwaway profile. Code comments are in French. Step by step: [BUILD.md](BUILD.md).

More: [changelog](CHANGELOG.md), [full documentation](docs/DOCUMENTATION.md), [third-party files](VENDORS.md).

## Licence

The code is under the [Mozilla Public License 2.0](LICENSE). The icons come from [Fluent UI System Icons](https://github.com/microsoft/fluentui-system-icons) 1.1.348 (MIT, Microsoft), and the emoji names from [emojibase-data](https://github.com/milesj/emojibase) 16.0.3 (MIT). Their licences are included in the add-on.

This is an independent project. It is not affiliated with or endorsed by Microsoft or Mozilla. Outlook is a trademark of Microsoft; Thunderbird is a trademark of the Mozilla Foundation.

---

## En français

LookLikeOutlook donne à Thunderbird l'aspect et les outils de l'Outlook actuel, en clair et en sombre.

- **Courrier :** ruban classique ou simplifié, pastilles des expéditeurs, conversations, catégories de couleur, suivi avec échéance, importance, actions rapides, blocage d'un expéditeur.
- **Rédaction :** 10 secondes pour annuler un envoi, `@nom` pour ajouter un destinataire, choix de la signature, ruban complet, fenêtres Police et Paragraphe, emojis, outils d'image, bloc De / Envoyé / À / Objet dans les réponses et les transferts, puces automatiques (`- texte`, puis Entrée), liens automatiques.
- **Agenda :** fiche de l'évènement au clic, création en glissant la souris, fenêtre de réunion avec Assistant Planification et Suivi, disponibilités d'Outlook, cartes claires pour les invitations et les réponses reçues.
- **Langues :** français, anglais, allemand, italien, espagnol, russe et chinois simplifié.

**Installer** (Thunderbird 162 ou 163)

1. Télécharge `looklikeoutlook.xpi` depuis la [dernière version](../../releases/latest).
2. Dans Thunderbird, ouvre **Modules complémentaires et thèmes**, clique sur la roue dentée, puis sur **Installer un module depuis un fichier…** et choisis le fichier.
3. Accepte la demande d'autorisation, puis redémarre Thunderbird.

Thunderbird prévient que l'extension a un accès complet à l'ordinateur : c'est le cas de toutes celles qui modifient ses fenêtres. LookLikeOutlook n'envoie aucune donnée. Pour mettre à jour : enregistre tes brouillons ouverts, installe le nouveau fichier de la même façon, puis redémarre Thunderbird.

Une page d'accueil propose les choix principaux à la première installation. Ce qui touche aux mails envoyés se règle ensuite dans la page de l'extension : le bloc De / Envoyé / À / Objet dans les réponses et les transferts, la ligne `-- ` retirée au-dessus de la signature, les puces et les liens automatiques, les `@nom` et le délai avant l'envoi. La touche Alt montre une lettre sur chaque bouton du ruban, et sous Windows et Linux les menus à côté de la recherche (sur Mac, les lettres s'activent dans la même page). Désactiver l'extension rend à Thunderbird son aspect et ses réglages d'origine.

**Testé** avec Thunderbird 162, la bêta 163 et des comptes d'essai, surtout sur Mac. Sous Windows et Linux, un test automatique vérifie les fenêtres principales à chaque version. L'allemand, l'italien, l'espagnol, le russe et le chinois n'ont pas été relus par des personnes dont c'est la langue.

**Limites :** l'Assistant Planification ne montre la disponibilité des autres que si le serveur d'agenda la partage ; sur Mac, les contacts du carnet d'adresses du système se lisent mais ne se modifient pas dans Thunderbird ; il n'y a pas d'annuaire des salles.

Pour aller plus loin : [documentation complète](docs/DOCUMENTATION.fr.md) et [historique (en anglais)](CHANGELOG.md).
