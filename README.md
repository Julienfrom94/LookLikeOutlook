# LookLikeOutlook

Makes Thunderbird look and work like the new Outlook, in light and dark mode.

*[Lire en français](#en-français)*

![Mail window](docs/light.png)

| Dark mode | Calendar |
|---|---|
| ![Dark mode](docs/dark.png) | ![Calendar](docs/calendar.png) |

![Compose window](docs/compose.png)

> **Early version.** It has been tested on macOS with Thunderbird 162, in English and French, using test accounts. Windows and Linux have not been tested yet.

## What it changes

- **Mail:** a coloured ribbon, sender avatars, a preview line, quick actions when you hover over a message, All / Unread tabs and three densities.
- **Writing:** a full ribbon, attachments above the text, font and paragraph windows, and emoji search.
- **Pictures:** borders, shadows, cropping, rotation and resizing from the ribbon.
- **Replies:** a From / Sent / To / Subject block above the quoted message, and your text above it.
- **Calendar, tasks and contacts:** the same style as the mail window.

## Install

You need Thunderbird 162 to 165.

1. Download `looklikeoutlook.xpi` from the [latest release](../../releases).
2. In Thunderbird, open **Add-ons and Themes**, click the gear, then **Install Add-on From File…** and choose the file.
3. Accept the permission request, then restart Thunderbird.

Thunderbird warns that the add-on has full access to your computer. Every add-on that changes Thunderbird's own windows needs this. LookLikeOutlook sends no data anywhere: everything it uses is inside the file.

Updates are not automatic: install the newer file the same way.

## Settings

Two settings change the messages you send. You can turn them off in **Add-ons and Themes → LookLikeOutlook**:

- the From / Sent / To / Subject block in replies;
- leaving out the `-- ` line above the signature.

Disabling or removing the add-on gives you Thunderbird's own look and settings back.

## Known limits

- If Thunderbird crashes within seconds of disabling the add-on, its toolbar layout can stay. Right-click the toolbar and choose **Customize…** to change it.
- It relies on Thunderbird's internal code, so a new Thunderbird version can break parts of it.

Found a problem? [Open an issue](../../issues) with your Thunderbird version, your system and a screenshot without personal information.

## Build

`./emballer.sh` creates `looklikeoutlook.xpi` from the `extension` folder. The scripts in `outils` download the icons and the emoji names again. Code comments are in French.

## Licence

The code is under the [Mozilla Public License 2.0](LICENSE). The icons come from [Fluent UI System Icons](https://github.com/microsoft/fluentui-system-icons) 1.1.348 (MIT, Microsoft), and the emoji names from [emojibase-data](https://github.com/milesj/emojibase) 16.0.3 (MIT). Their licences are included in the add-on.

This is an independent project. It is not affiliated with or endorsed by Microsoft or Mozilla. Outlook is a trademark of Microsoft; Thunderbird is a trademark of the Mozilla Foundation.

---

## En français

LookLikeOutlook donne à Thunderbird l'aspect et les outils du nouvel Outlook, en clair et en sombre : ruban, pastilles des expéditeurs, fenêtre de rédaction, agenda et contacts.

**Première version publique.** Elle a été testée sur Mac avec Thunderbird 162, en français et en anglais, avec des comptes d'essai. Elle n'a pas encore été testée sur Windows ni Linux.

**Installer** (Thunderbird 162 à 165)

1. Télécharge `looklikeoutlook.xpi` depuis la [dernière version](../../releases).
2. Dans Thunderbird, ouvre **Modules complémentaires et thèmes**, clique sur la roue dentée, puis sur **Installer un module depuis un fichier…** et choisis le fichier.
3. Accepte la demande d'autorisation, puis redémarre Thunderbird.

Thunderbird prévient que l'extension a un accès complet à l'ordinateur : c'est le cas de toutes celles qui modifient ses fenêtres. LookLikeOutlook n'envoie aucune donnée.

Deux réglages changent les mails envoyés : le bloc De / Envoyé / À / Objet dans les réponses, et la ligne `-- ` retirée au-dessus de la signature. Ils se désactivent dans la page de l'extension. Désactiver l'extension rend à Thunderbird son aspect et ses réglages d'origine.
