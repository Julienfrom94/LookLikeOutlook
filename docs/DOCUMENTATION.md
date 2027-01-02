# LookLikeOutlook documentation

*[Version française](DOCUMENTATION.fr.md)*

State of the project at version 3.20.0, January 2, 2027. This document is for whoever maintains or reviews the add-on. The short user guide is in the [README](../README.md), the history in the [CHANGELOG](../CHANGELOG.md), and the catalogue texts in [catalogue/listing.md](catalogue/listing.md).

1. [What the add-on does](#1-what-the-add-on-does)
2. [What it changes in Thunderbird](#2-what-it-changes-in-thunderbird)
3. [How it is built](#3-how-it-is-built)
4. [Working on the code](#4-working-on-the-code)
5. [Testing](#5-testing)
6. [Publishing a version](#6-publishing-a-version)
7. [Known limits](#7-known-limits)
8. [Lessons learned](#8-lessons-learned)

File names, function names and code comments are in French. Names used below are explained where they appear.

## 1. What the add-on does

### Main window

- **Ribbon** with Home, Send / Receive, Folder and View tabs. The arrow on the right opens the choices: classic ribbon, simplified ribbon, tabs only, full screen. Groups collapse one by one as the window gets narrower. The arrow keys, Home and End move between tabs.
- **Message list** on three lines: sender avatar, subject, text preview. On hover, buttons archive, delete, mark as read or flag the message.
- **All / Unread tabs**, connected to Thunderbird's quick filter, and a date band above the list.
- **Folder pane** in three parts: Favorites, All accounts, each account. View > Folder pane shows or hides each one, and the "…" button of a title hides it; All accounts is hidden at first. Right-click a folder to add it to Favorites; its account is shown underneath. In a shared inbox, each message carries the name and colour of its account.
- **Density** in three levels, using Thunderbird's own setting. The folder pane can have its own (View > Folder pane, or the add-on's page); otherwise it follows the rest.
- **Search** with criteria, whose results take the place of the list. See [Search](#search).
- **Quick Steps:** a named action marks as read or unread, adds a category and a follow-up, then moves, copies, archives or deletes. The first three are direct buttons of the ribbon; all are in its menu and in the right-click menu. An action whose folder is gone is greyed out.
- **Ribbon keys:** Alt alone shows a letter on each tab, then on each button, in the main window, the message window and the compose window. Esc goes back one level. The meeting window does not have them.
- **Menu bar** (Windows and Linux): in the title band, to the right of the search box, which gets shorter to make room. Hidden by default, as in Thunderbird; Alt shows it with the ribbon keys, Alt or Esc hides it, F10 moves into it. If it is always shown and the window is too narrow, it fades out and comes over the search box when called. `api/menus.js` measures the room and writes the result in the `ol-menus` attribute; `outlook.css` does the rest.
- **Welcome page:** shown once after the first installation, never after an update. It waits until an account exists.
- **Dark mode** everywhere. It follows the system, or the "Light" or "Dark" theme chosen in Thunderbird.
- **Colours:** ready-made themes (Outlook, Mist and Sand in light mode; Outlook, Dracula and Nord in dark mode) or a personal palette of 16 elements, one for light and one for dark. Ribbon, View, Colors. The panel stays on top of the window, which changes at once; it also sets the mode: light, dark or automatic (like the computer). This is Thunderbird's own setting, the one in Add-ons and Themes. Cancel and Esc restore the previous colours and mode. A personal background that is too dark (in light mode) or too light (in dark mode) is not applied to the messages themselves, since many impose their own text colour.

### Search

A click in the box of the top band unfolds a panel:

- **People:** From and To;
- **Date:** today, yesterday, 7 days, 30 days, this year, or two limits "From" and "To", typed or picked in a calendar;
- **Show only:** unread, with attachment, flagged, high importance, sent to me, sent by me;
- **Where to look:** all folders or the one that was open, with or without trash and junk;
- **Recent searches:** the last four, which can be cleared.

Each setting writes its criterion in the box, and the panel follows what the box already contains. "Search" or Enter starts the search. From the keyboard, Down Arrow opens the panel and Escape closes it. As soon as you type in the box, it makes way for the suggestions.

Everything can also be typed directly, then Enter. Without a criterion, a word is looked for everywhere: subject, text, names, addresses, attachments.

| Criterion | Looks for |
|---|---|
| `from:` `to:` `cc:` `bcc:` | In that field only, name or address. The name in the address book counts too |
| `with:` | In all four fields at once |
| `from:me`, `to:me` | One of your own addresses |
| `subject:` `body:` `file:invoice` | Subject, message text, name of an attachment |
| `is:` | `unread`, `read`, `flagged`, `replied`, `forwarded`, `important` |
| `file:yes`, `file:no` | With or without an attachment |
| `tag:` `priority:` | Tag with this name; `high`, `normal`, `low` |
| `date:` `since:` `after:` `before:` | `yesterday`, `last week`, `monday`, `7d`, `2026`, `december 2026`, `12/31`, `12/01..12/15` |
| `size:` | `>5MB`, `<100KB` |
| `in:` `account:` | A folder and its subfolders; an account |
| `in:everywhere` | Adds trash and junk, which are left out otherwise |
| `bcc:*` | Any message where this field is filled in |

- **Combine:** a space means AND. `OR`, `NOT` and parentheses do the rest: `from:(julia OR mark) NOT is:read`. A hyphen stuck to the word also excludes it: `-contract`. These words are typed in capitals; in lower case they only count next to a criterion.
- **Compare:** a criterion finds the text anywhere in the name or address, whatever the accents and capitals. In quotation marks, it must be the whole word or the exact phrase.
- **Languages:** the words of the seven languages are accepted everywhere. Only the one-letter operators (`E`, `O`, `Y`, `И`) are kept to their own language.
- **Results:** the search is written out above them, with a cross to remove each criterion. What makes no sense is shown as "Not understood" and is not taken into account.
- **Help:** the "?" button to the right of the box shows examples; a click adds one to the search.
- **Elsewhere:** "Messages from the same sender" (right-click) and the contacts suggested by the box use the same search.

### Conversations

- Three groupings: by conversation, separate messages, by sort criterion. The add-on's menu and Thunderbird's settings always show the same choice, whichever was changed.
- A collapsed conversation is represented by its most recent message.
- The reading pane stacks the messages: newest on top, newest on bottom, or each message separately. Sent replies are included when Thunderbird's index knows them.

### Categories, follow-up, importance

- **Categories** are Thunderbird's tags, shown as a coloured square. Meetings use them too.
- **Follow-up** is Thunderbird's star, shown as a flag. A due date creates a task in the calendar, with a link to the message. Clicking the flag completes the task.
- **Importance** shows as an exclamation mark or an arrow in the list, and as a sentence in the message.
- **The right-click menu** follows Outlook's order. Thunderbird's commands are moved, not removed; those without an Outlook equivalent are under "Other actions".

### Open message

- Reply, Reply all and Forward buttons below the message.
- A ribbon in the window of a single message: delete, reply, move, categorize, follow up, print, zoom.
- **Block sender** (right-click, or Rules in the ribbon) asks for confirmation, creates one filter per account, and moves the selected messages to Junk, or to Trash if the account has no Junk folder. On a message from a blocked sender, the command becomes "Unblock sender".
- "Reply with meeting" invites the sender and the recipients, and quotes the message in the description.

### Writing

- Full ribbon, Send button to the left of the sender, attachments above the text, a cross in each recipient.
- **Undo send:** the compose window disappears and a small box at the bottom right of the main window counts down 10 seconds. "Undo" or Esc brings the message back as it was; the send arrow skips the wait. Several messages stack up. The window is hidden, not closed: it comes back if sending fails, if Thunderbird asks a question or if you quit. If the main window is closed or minimized, or if the compose window is in full screen, it stays open and shows the box in its corner. Nothing leaves before the end of the delay. "Send Later" is not delayed.
- **Mentions:** `@` and the start of a name propose contacts. Enter or Tab inserts a `mailto:` link and adds the person to To, unless already a recipient. An `@` inside an address does nothing.
- **Signature:** the button lists the signatures of the accounts and the saved ones, "No signature", and "Save selection as signature". Replacing a signature is a single undo step.
- **Font** window (font, style, size, colours, underline, effects, spacing) and **Paragraph** window (alignment, indentation, spacing, line spacing), opened with the small arrow at the bottom of their group. Each change shows in the message at once. OK, or a click outside the window, keeps it as a single undo step; Cancel or Esc puts everything back.
- Colour palettes, table chosen on a grid, link, and emoji search in the interface language.
- **Pictures:** border, shadow, crop, rotate, size, alt text. The effects are drawn into the picture, because many mail programs ignore these effects in CSS.
- **Replies and forwards:** a From / Sent / To / Cc / Subject block above the original message, with the cursor above it. This applies to HTML messages only.
- **Automatic bullets:** a line that begins with a hyphen and a space becomes a bulleted list when Enter is pressed. Undo brings the hyphen back. A small button next to the first bullet can turn the list back into hyphens, or turn the feature off for good; it is drawn over the window, never in the message. Under a line that kept its hyphen, hyphens stay. Quoted text, existing lists and plain text messages are left alone.
- **Automatic links:** a web address (`https://`, `http://`, `ftp://` or `www.`) or an email address becomes a link when a space or Enter follows. The punctuation around it is left out. One undo removes the link and the address then stays as text. The same small button as for bullets undoes the link or turns the feature off. Thunderbird makes these links anyway when the message is sent (`MessageSend`, `kURLs`): turning the feature off only changes what is seen while writing.
- **White page:** in dark mode, a button at the top of the compose window shows the message on white, for that window only. It is a style sheet on the editor (`fondBlanc`, `api/outlook.js`): nothing is written in the message.

### Calendar

- Clicking an event opens its **card**: time, place, video call link, attendees, answer to the invitation. Double-clicking opens the full window.
- Dragging across the grid opens the creation window at once.
- **Meeting window** with four tabs: Meeting, Scheduling Assistant, Tracking, Format Text. Attendees are picked from the address book as required, optional or room.
- **Scheduling Assistant:** availability grid, automatic choice of a free time, zoom. A hatched row means that the server gave no answer.
- **Show as:** Free, Tentative, Busy, Away, Working elsewhere.
- **Recurrence** in a restyled window, with a different sentence for one occurrence and for a series.
- **Invitations, replies and cancellations received:** a card with the date, the attendees, the old time struck through when it changed, and conflicts.

### Contacts and tasks

- Contacts: coloured initials and a card in the same style. A contact from a read-only address book, such as the Mac's, offers "Edit in Contacts" or "Copy to Thunderbird and edit".
- **Tasks** are laid out like the mail: filters on the left, a list grouped by due date in the middle, the selected task on the right.
  - Add: type in the field at the top of the list, then press Enter. Due date, category, importance and calendar are chosen just below. The blue button goes to the same field.
  - In the "Today" filter, a new task is due the same day. If the filter or the search would hide the added task, the list switches to "To do".
  - Edit: everything can be changed in the right pane and is saved at once. For a recurring task, a change applies to the selected occurrence; the Recurrence line opens the series.
  - Sort by due date, importance, category, title or creation date. Clicking a group's title folds it; "Completed" is folded at first.
  - Filter: "Today" and "Next 7 days" show what starts or is due by then. "Overdue" takes the time into account: a task due this evening is not there yet.
  - Keyboard: arrows to move, Space to tick, Enter to open, Delete to delete.
  - A double-click, or Enter, opens the full window, which keeps Thunderbird's layout.
  - Completing a task created by a follow-up also completes the follow-up on the message.
  - In a narrow window, the details take the place of the list; a cross goes back to it.
  - The small calendar, which has no effect here, is hidden in this tab. The Today Pane folds itself there once only; it can be opened again.

### Languages

English, French, German, Italian, Spanish, Russian and Simplified Chinese. In any other language, the add-on is shown in English. The last five translations have not been proofread by native speakers.

## 2. What it changes in Thunderbird

### Settings changed while it is active

The list is `PREFS` in `api/outlook.js`. Only the **default** value changes: a different personal choice keeps priority, and nothing is written to the profile.

| Setting | Value | Effect |
|---|---|---|
| `mail.openMessageBehavior` | 0 | Double-click opens a new window |
| `mail.identity.default.suppress_signature_separator` | true | No "-- " line above the signature |
| `mail.fixed_width_messages` | false | Plain text messages in the normal font |
| `font.name.sans-serif.x-western` and `.x-unicode` | Segoe UI, Helvetica Neue or sans-serif | Font of messages that do not set one, depending on the system |
| `calendar.view.showLocation` | true | Location below the title of events |
| `calendar.view-minimonth.showWeekNumber` | false | Small calendar without week numbers |
| `widget.macos.native-context-menus` | false | On a Mac, context menus drawn by Thunderbird, with icons and colours |
| `browser.display.background_color.dark` | #292929 | Background of the compose area in dark mode; another theme puts its own |

### Layout set the first time

`premiersFavoris()` (since 3.11.0, once only) adds the Favorites part to the folder pane, unless the person has put other Thunderbird views there. It is recorded and undone like the rest.

Function `premiereFois()` ("first time"): button style, quick filter bar collapsed, toolbar filled in, folder pane header hidden. The toolbar is left alone if the person had already customised it. The previous values are noted in `extensions.modernribbon.reglagesAvant`. When the add-on is turned off, only what the person has not changed since goes back.

### The add-on's own settings

They start with `extensions.modernribbon.`, an older name kept so that existing choices are not lost.

| Name | Content | On removal |
|---|---|---|
| `reponseEnTete` | From / Sent / To / Subject block (tick box on the add-on's page) | Kept |
| `sansTirets` | "-- " line left out (tick box on the add-on's page) | Kept |
| `pucesAuto` | Automatic bullets (tick box on the add-on's page) | Kept |
| `densiteDossiers` | Density of the folder pane: 0 compact, 1 cozy, 2 roomy; absent: same as the rest | Cleared |
| `liensAuto` | Automatic links (tick box on the add-on's page) | Kept |
| `mentions`, `delaiEnvoi`, `touches` | Mentions, delay before sending in seconds (0: none), ribbon keys. All on the add-on's page | Kept |
| `actionsRapides` | Quick Steps | Kept |
| `themeClair`, `themeSombre`, `paletteClair`, `paletteSombre` | Colour theme for light and for dark; personal palette: starting theme and changed colours | Kept |
| `aideCouleurs` | Whether the tip of the Colors panel was seen | Kept |
| `conversations`, `conversationLecture` | Grouping, order in the reading pane | Kept |
| `planningZoom` | Zoom of the Scheduling Assistant | Kept |
| `recherches` | The last four searches, shown under the box | Cleared |
| `tachesTri`, `tachesPliees` | Sort order of the Tasks tab, folded groups | Kept |
| `ruban`, `rubanOnglets`, `rubanReduit`, `rubanReunion` | Ribbon layouts | Cleared |
| `emojiRecents` | Recently used emoji | Cleared |
| `accueil` | Whether the welcome page is still to be shown | Cleared |
| `reglagesAvant`, `choixPerso`, `agendaAllege`, `tachesAllege`, `agendaVolets` | Notes used to put everything back | Cleared |

### Messages sent

Five changes, on at first, each with a tick box on the add-on's page: the header block of replies and forwards, the "-- " line left out, automatic bullets, automatic links, and mentions. Sending is also delayed by 10 seconds, which can be changed there.

### Data created by the person

Tags, stars, tasks, events and contacts are Thunderbird's own, so they stay after the add-on is removed. So does the filter of blocked senders, visible in Message Filters and recognised by its description, `LookLikeOutlook: blocked senders`. Saved signatures are in `looklikeoutlook-signatures.json`, in the profile, and stay too. The add-on also leaves a follow-up note on flagged messages, and the field `x-looklikeoutlook-source` on a contact copied from a read-only address book, so that it is not copied twice.

### Network and external programs

- The add-on opens no connection and loads no external code.
- The Scheduling Assistant uses Thunderbird's free/busy service, which asks the person's own calendar servers.
- On a Mac, "Edit in Contacts" starts `/usr/bin/open` with the `addressbook://` link of the contact. It is the only program started.

## 3. How it is built

### Why an Experiment

The ordinary add-on APIs cannot reshape Thunderbird's windows. The add-on therefore contains an *Experiment API*, code that runs with Thunderbird's own rights. This has three consequences:

- Thunderbird shows the "full access" warning at installation.
- The catalogue has a person review the add-on.
- The code depends on Thunderbird's internals. `strict_max_version` must be set, and raised after testing at each major version.

### Startup

1. Thunderbird loads `api/outlook.js` at startup and calls `onStartup()`.
2. The address `resource://modern-ribbon/` is connected to the add-on's folder, then the other files in `api/` are loaded into the object `charge` ("loaded").
3. The colours, settings and initial layout are applied.
4. Every window, already open or not, goes through `traiter()` ("process"). It adds the five style sheets, then calls the function listed for that page in `HABILLAGES` ("dressings").

| Thunderbird page | Function |
|---|---|
| `about:3pane` (folders and list) | `habillerListe` |
| `about:message` (message shown) | `habillerMessage` |
| `messenger.xhtml` (main window) | `habillerFenetre` |
| `messageWindow.xhtml` (single message) | `creerRuban` |
| `messengercompose.xhtml` (compose) | `habillerRedaction` |
| `calendar-item-iframe.xhtml` (event or task) | `habillerEvenement` |
| `calendar-event-dialog-recurrence.xhtml` (recurrence) | `creerPeriodicite` |
| `about:addressbook` (contacts) | `habillerContacts` |

### Shutdown

Every change adds the function that undoes it to a list named `annuler` ("undo"). On shutdown, `defaire()` runs them from last to first, and an error does not stop the next ones. An update keeps the layout; turning off or removing the add-on puts it back as it was.

Thunderbird's methods are replaced with `envelopper(object, name, original => function…)` ("wrap"), which keeps the original and can restore it.

### Files

| File | Role |
|---|---|
| `manifest.json` | Identity, accepted versions, declaration of the Experiment |
| `api/schema.json` | The three functions offered to the options page: `lire` (read), `ecrire` (write) and `accueil` (welcome page) |
| `api/outlook.js` | Startup, shutdown, settings, list, message, compose, contacts |
| `api/ruban.js` | Ribbon of the main window and of the message window |
| `api/conversations.js` | Grouping, and the stack of messages in the reading pane |
| `api/dossiers.js` | Folder pane: Favorites, All accounts, each account |
| `api/requete.js` | Language of the search box: reads and rewrites `from:julia to:mark`. Does not depend on Thunderbird |
| `api/recherche.js` | Goes through the folders, results, criteria in plain words, "?" help |
| `api/signes.js` | Categories, follow-up, importance, right-click menus |
| `api/envoi.js` | Undo send |
| `api/rapides.js` | Quick Steps, and the base of the add-on's own dialogs |
| `api/bloquer.js` | Blocking a sender with a filter |
| `api/mentions.js` | `@name` in a message |
| `api/signature.js` | Choosing and saving a signature |
| `api/touches.js` | Ribbon keys |
| `api/menus.js` | Place of the menu bar (Windows and Linux) |
| `api/accueil.js` | Welcome page |
| `api/images.js` | Picture tools |
| `api/police.js`, `api/paragraphe.js` | Font and Paragraph windows |
| `api/puces.js` | Automatic bullets; the small button and its menu, shared with links |
| `api/liens.js` | Automatic links |
| `api/agenda.js` | Calendar views, availability, creation by dragging |
| `api/fiche.js` | Event card |
| `api/taches.js` | Tasks tab: list, quick add, details pane. Thunderbird's own list stays underneath, invisible: it loads, filters and holds the selection |
| `api/evenement.js` | Meeting window and recurrence |
| `api/invitation.js` | Card for invitations and replies |
| `api/palettes.js` | Colour themes, personal palette, colour calculations. One style sheet holds every theme; an attribute on each window (`ol-clair`, `ol-sombre`) selects it, so changing theme reloads nothing |
| `api/theme.js` | General colours of Thunderbird, drawn from the palette; reads and changes Thunderbird's own mode (`ui.systemUsesDarkTheme`) |
| `api/couleurs.js` | Colors panel |
| `outlook.css` | General style, mail, compose |
| `agenda.css`, `agenda-contacts.css` | Calendar, meeting window, contacts |
| `taches.css` | Tasks tab |
| `ajouts.css` | Undo send, dialogs, welcome page, mentions, ribbon keys, reminders |
| `icones.css` | Icons, **generated by** `outils/icones.py` |
| `icons/`, `emoji/` | Third-party data, see [VENDORS.md](../VENDORS.md) |
| `options/` | Options page |
| `_locales/` | Texts, 655 per language |

The classes and identifiers added to the pages start with `ol-`. The "disabling leaves no trace" check relies on this prefix.

## 4. Working on the code

**Build the package:** `./emballer.sh` creates `looklikeoutlook.xpi`. There is no other step: the package is the `extension` folder, zipped.

**Install it:** Add-ons and Themes, gear, "Install Add-on From File…", then restart Thunderbird. Use a test profile.

**Add a text:** add it to the seven files in `_locales` and call it with `t("key")`. The texts of the ribbon are in `outils/textes_ruban.py`. Thunderbird keeps texts in memory: without a new number in `manifest.json`, it shows the old ones.

**Add a language:** create its folder in `_locales`, add its code to `LANGUES` (`api/outlook.js`), then add it to `outils/emoji.py` and run that script. For search, complete `CHAMPS`, `ETATS`, `OPERATEURS` and `MOTS` in `api/requete.js`; `node essais/requete.js` checks that the help only shows words that are understood.

**Add an icon:** name it in `outils/icones.py`, or directly in `api/ruban.js` or `api/taches.js`, then run `outils/icones.py`. This needs a connection. Some icon names are assembled in the code, so a text search is not enough to decide that an icon is unused.

**Restyle another window:** add its address to `HABILLAGES`, with a function `(win, annuler)`. Every change must add its undo function to `annuler`.

## 5. Testing

### Automatic test

```
python3 essais/systeme.py <thunderbird> looklikeoutlook.xpi photos
```

It creates a throwaway offline profile with invented messages and calendars, and a small mail server on the computer itself, which shows what was really sent. `SANS_ECRAN=1` hides the window. A fourth argument sets the display scale, for example `1.5`. `PORT=…` lets two of them run at once. It makes 46 checks:

1. installation;
2. inbox, no text cut off;
3. window buttons not covered;
4. conversation;
5. search: combined criteria, cross, criterion not understood;
6. leaving the search, and help;
7. search panel: From, period, checkbox, button, recent search;
8. compose ribbon without overlap, at four widths;
9. From / Sent / To block;
10. automatic bullets;
11. button of the automatic bullets, and its menu;
12. Font window;
13. live preview in that window: shown at once, removed by Cancel, kept by OK in one undo step;
14. right-click: tag, follow-up, importance;
15. message in its own window: no needless tab;
16. creation by dragging in the calendar;
17. attendees;
18. Scheduling Assistant;
19. recurrence;
20. event card;
21. a series keeps its data;
22. tasks: add and edit;
23. tasks: filter, right-click, tick;
24. folder pane: favorites, all accounts, order, hiding;
25. grouping in step with Thunderbird's setting;
26. welcome page after the first installation (done first);
27. mention: panel, link, recipient;
28. signature: save, choose, undo, remove;
29. undo send: nothing reaches the server;
30. sending after the delay;
31. message without a subject;
32. ribbon keys, with the menu bar staying closed;
33. Quick Step: unread, category, follow-up, move;
34. block, then unblock a sender;
35. reminders window;
36. colours: themes applied live, then Cancel;
37. colours: personal palette;
38. colours: first-time tip;
39. add-on's page: tabs, ribbon, density;
40. add-on's page: Colors opens over the mail;
41. white page while writing in dark mode, message unchanged;
42. disabling leaves no trace, then enabling again;
43. no error from the add-on in the console;
44. colours: same mode as Thunderbird;
45. failed send: the compose window comes back;
46. quitting during the countdown: the message comes back, nothing leaves;
47. menu bar in the title band, File and Help within reach, nothing pushed down (on a Mac: nothing moves);
48. Windows and Linux: menus shown and hidden by Alt, kept by a click while a menu is open;
49. Windows and Linux: narrow window, F10, and long menu names;
50. automatic links: space, Enter, punctuation, in a bullet;
51. button of the automatic links, its menu, undo and redo;
52. folder pane: its own density, from the ribbon.

The language of the search box has its own test, without Thunderbird: `node essais/requete.js`. So do the colours: `node essais/contraste.js` checks that every text of every theme has a contrast of at least 4.5, and that the Outlook colours of `palettes.js` match `outlook.css`.

On GitHub, Actions > "Windows and Linux" > "Run workflow" runs the same test on `main`, on Windows, on Windows at 150% and on Linux. From a terminal: `gh workflow run essais.yml`. The screenshots are attached to the result.

### Results

| System | Thunderbird | Add-on version | Result |
|---|---|---|---|
| macOS | 162.0 | 3.20.0 | 49 of 49 |
| macOS | 163.0b4 (beta) | 3.20.0 | 49 of 49 |
| Windows, Windows at 150%, Linux | 162.0 | 3.20.0 | 51 of 51 |
| macOS | 162.0 | 3.19.0 | 47 of 47 |
| macOS | 163.0b4 (beta) | 3.19.0 | 47 of 47 |
| Windows, Windows at 150%, Linux | 162.0 | 3.19.0 | 49 of 49 |
| macOS | 162.0 | 3.18.1 | 47 of 47 |
| macOS | 163.0b4 (beta) | 3.18.1 | 47 of 47 |
| Windows, Windows at 150%, Linux | 162.0 | 3.18.1 | 47 of 47 |
| macOS | 162.0 | 3.18.0 | 46 of 46 |
| macOS | 163.0b4 (beta) | 3.18.0 | 46 of 46 |
| Windows, Windows at 150%, Linux | 162.0 | 3.18.0 | 46 of 46 |
| macOS | 162.0 | 3.17.2 | 44 of 44 |
| macOS | 163.0b4 (beta) | 3.17.2 | 44 of 44 |
| Windows, Windows at 150%, Linux | 162.0 | 3.17.2 | 44 of 44 |
| macOS | 162.0 | 3.17.1 | 43 of 43 |
| macOS | 163.0b4 (beta) | 3.17.1 | 43 of 43 |
| Windows, Windows at 150%, Linux | 162.0 | 3.17.1 | 43 of 43 |
| macOS | 162.0 | 3.17.0 | 39 of 39 |
| macOS | 162.0 | 3.16.1 | 37 of 37 |
| macOS | 162.0 | 3.16.0 | 37 of 37 |
| macOS | 163.0b4 (beta) | 3.16.0 | 37 of 37 |
| Windows, Windows at 150%, Linux | 162.0 | 3.16.0 | 37 of 37 |
| macOS | 162.0 | 3.15.2 | 27 of 27 |
| macOS | 163.0b4 (beta) | 3.15.2 | 27 of 27 |
| Windows, Windows at 150%, Linux | 162.0 | 3.15.2 | 27 of 27 |
| macOS | 162.0 | 3.15.1 | 26 of 26 |
| macOS | 163.0b4 (beta) | 3.15.1 | 26 of 26 |
| Windows, Windows at 150%, Linux | 162.0 | 3.15.1 | 26 of 26 |
| macOS | 162.0 | 3.15.0 | 26 of 26 |
| macOS | 163.0b4 (beta) | 3.15.0 | 26 of 26 |
| macOS | 162.0 | 3.14.1 | 25 of 25 |
| macOS | 162.0 | 3.14.0 | 25 of 25 |
| macOS | 163.0b4 (beta) | 3.14.0 | 25 of 25 |
| macOS | 162.0 | 3.13.0 | 23 of 23 |
| macOS | 163.0 (beta) | 3.13.0 | 23 of 23 |
| macOS | 162.0 | 3.12.1 | 21 of 21 |
| macOS | 162.0 | 3.12.0 | 21 of 21 |
| macOS | 163.0b4 (beta) | 3.12.0 | 21 of 21 |
| macOS | 162.0 | 3.11.0 | 20 of 20, Thunderbird in English |
| macOS | 162.0 | 3.10.1 | 19 of 19 |
| macOS | 162.0 | 3.9.1 | 17 of 17 |
| macOS | 163.0b4 (beta) | 3.9.1 | 17 of 17 |
| Windows, Windows at 150%, Linux | 162.0 | 3.9.1 | Passed |

Other tests were made by hand or with one-off scripts, using invented accounts and a local mail server:

- text width in the seven languages;
- invitations, replies, time changes and cancellations;
- compose and meeting windows open while the add-on is turned off;
- folders, multiple selection, zoom;
- read-only contacts;
- Tasks tab: every field of the details, recurring tasks, undo, keyboard, sorting, filters, several calendars including a read-only one, narrow window, dark mode, 461 tasks at once;
- agreement with Thunderbird's own calendar settings;
- search: 35 queries on invented messages, deleting, filtering and grouping within the results, searches started in quick succession, a mailbox of 30,000 messages;
- search panel: every control, calendar, mistyped date, keyboard, mouse, dark mode, opening from the calendar, and the seven languages with Thunderbird's official translations.

### Not verified

- real accounts and real messages sent outside;
- real free/busy servers (Exchange, CalDAV);
- screen readers;
- search in a real mailbox, and in a Gmail account, where it should leave out the duplicates from "All Mail";
- the actual opening of the Mac's Contacts application;
- moving an event with the mouse in Month view;
- dragging a task to the calendar;
- on Windows and Linux, anything the automatic test does not cover;
- Cmd+K or Ctrl+K after the last style adjustment of 3.9.0;
- proofreading of the translations by native speakers.

## 6. Publishing a version

1. Raise `version` in `manifest.json` and complete `CHANGELOG.md`.
2. Test on the current version of Thunderbird and on the next beta, then adjust `strict_max_version`.
3. Check that this version is in the [catalogue's list](https://addons.thunderbird.net/en-US/thunderbird/pages/appversions/). The catalogue refuses a package whose maximum version it does not know.
4. Commit and push to `main`.
5. Run the "Windows and Linux" test on GitHub, wait for the three results, look at the screenshots.
6. Create the GitHub release `vX.Y.Z` with the file `looklikeoutlook.xpi`.
7. If the look has changed, redo the screenshots: `python3 outils/captures.py <Thunderbird in English> looklikeoutlook.xpi docs/screenshots`. Names and messages are invented.
8. Send the same file to the catalogue, with the release notes and the notes for reviewers.

**At each major version of Thunderbird**, about once a month, the add-on stays off until `strict_max_version` has been raised. It is best to test each beta as soon as it is out.

## 7. Known limits

- Search: message text and attachment names come from Thunderbird's index. It covers neither trash, nor junk, nor messages whose text was not downloaded, and it only finds beginnings of words. The other criteria read the messages themselves and do not have these limits.
- Search: Thunderbird does not know the messages of an IMAP folder that was never opened.
- A new version of Thunderbird can break part of the add-on.
- If Thunderbird crashes just after the add-on is turned off, the toolbar layout can stay. "Customize…" changes it.
- Other Thunderbird colour themes have no effect while the add-on is active. Thunderbird's accent colour and two-line list do not apply either.
- With the header block option on, replies are always written above the original message, whatever Thunderbird's setting.
- The Scheduling Assistant depends on what the calendar server shares.
- On a Mac, system contacts can be read but not changed in Thunderbird.
- With the reading pane at the bottom of a small screen, the list becomes short.
- Undo send works only during the countdown: afterwards, the message is gone.
- A blocked sender is recognised by address. With an IMAP account, the filter runs when Thunderbird is open.
- A conversation expanded in the list goes from oldest to newest.
- These keep Thunderbird's look: the window of a task, the choice of a calendar, the creation of a contact list.
- Thunderbird's "Current" filter hides recurring tasks that have not started yet. "To do" shows them.
- Not available: room directory.

## 8. Lessons learned

- **Shared names.** The files in `api/` are loaded into the same object: two `const` with the same name in two files stop the add-on from starting.
- **Search.** Thunderbird's index keeps To, Cc and Bcc in a single column, so `recherche.js` reads the headers of every folder, in slices of 16 ms so as not to block the window. 30,000 messages take less than a second.
- **Folder pane.** The three parts are Thunderbird views (`favorite`, `smart`, `all`). Under the shared folders, Thunderbird repeats the accounts: `dossiers.js` prevents it while "Each account" is shown, and rebuilds the list when it no longer is. A favorite set on a folder that was never opened does not show up at once, even without the add-on.
- **Tasks tab.** Thunderbird's list stays under ours, invisible. Never set it to `display: none`: it would stop loading.
- **Details of a task (fixed in 3.14.1).** Saving a note redraws the list and the details. During a click, the click was lost; under an open panel, the panel closed. The redraw therefore waits until the mouse button is released and the panel is closed (`detailOccupe()`, `reprendre()`).
- **Note not saved yet (fixed in 3.14.1).** A note is saved two seconds after the last key, or when leaving the field. `ouvrirFenetre()` saves it before opening the full window, which would otherwise start from the old version.
- **Task filters.** Thunderbird counts a task due the same day as overdue, and puts every task without a start date in "Today". `convient()` corrects both after its filter.
- **Many tasks at once.** A synchronisation brings them one by one. `bientot()` spaces out the redraws of the list according to how long each takes, and a group shows 200 lines at a time.
- **Tests and an open Thunderbird.** On a Mac, opening an application that is already running brings it to the front. A test without a window therefore kept people from opening their own Thunderbird: nothing showed up. `essais/systeme.py` starts from a temporary copy of the application.
- **Search panel.** The box is the only source: a control changes the text, then the panel is repainted from it. The field being typed in is not repainted, otherwise the cursor would jump.
- **Colour of panels and menus (fixed in 3.15.1).** Thunderbird sets `--panel-background-color` with a rule more specific than a single class. It needs `!important`, set once in `outlook.css`. A screenshot of the window does not show panels: measure the colour of their `content` part.
- **Access keys (fixed in 3.15.2).** On Windows and Linux, an access key that is missing from a label is added after it: "To do (M)". To rename one of Thunderbird's labels, use `renommerLibelle()`, which removes the key when needed. On a Mac nothing shows; the test looks for these keys.
- **Timers at startup.** A `setTimeout` that puts our additions back must be cancelled when the add-on is disabled, otherwise they come back right after.
- **Lost draft (fixed in 3.9.0).** Adding or removing a style sheet rebuilds the editor of an open compose window, which then forgets that the message was changed. Thunderbird closed it without asking. `retenirMail()` notes the change before each addition and removal.
- **Personal setting equal to ours.** Thunderbird does not save a choice identical to the default value. Since the add-on changes that value, the person's choice would disappear. `choixPerso` keeps it.
- **Half-styled window.** If a step fails in a window, everything is undone there rather than leaving a mixture.
- **"Tentative" meeting.** `STATUS:TENTATIVE` changes what attendees see. For a meeting, the add-on writes `X-MICROSOFT-CDO-BUSYSTATUS`, which only concerns the person's own calendar.
- **Saving sends.** Saving a meeting with attendees sends them a message. The small Save button and Ctrl+S ask first.
- **Menus on a Mac.** Native menus show neither icons nor colours, hence `widget.macos.native-context-menus`.
- **Calendar of a new profile.** Thunderbird keeps it disabled until first use, so a follow-up date creates no task before that.
- **Themes.** A theme installed later covers the colours: `theme.js` watches for this and puts its own back.
- **Identities.** In Thunderbird 162, an identity has no property for the "-- " above the signature, and folders no longer have `compareSortKeys`. Read `mail.identity.<key>.suppress_signature_separator`, and sort with `FolderUtils.compareFolders`.
- **Tests and Thunderbird's questions.** A confirmation box suspends the test script that is running: the answer comes from a timer that does not depend on the window, and the rest is checked in another script.
- **Style sheets.** Do not nest rules: the catalogue's checker gives one warning for each. A rule inside `@media` is fine.
