# Third-party files

No third-party code is included. The add-on contains two sets of third-party data.

| What | Where | Source | Licence |
|---|---|---|---|
| Fluent UI System Icons 1.1.348 | `extension/icons/*.svg` | [npm package](https://www.npmjs.com/package/@fluentui/svg-icons/v/1.1.348), [project](https://github.com/microsoft/fluentui-system-icons) | MIT, `extension/icons/LICENCE-fluent-microsoft.txt` |
| emojibase-data 16.0.3 | `extension/emoji/*.json` | [npm package](https://www.npmjs.com/package/emojibase-data/v/16.0.3), [project](https://github.com/milesj/emojibase) | MIT, `extension/emoji/LICENCE-emojibase.txt` |

Neither set is a byte-for-byte copy:

- **Icons.** `outils/icones.py` downloads each icon, keeps only its paths and sets the colour so that it follows light and dark mode. Files ending in `_duo.svg` use two colours: they are Fluent icons split into two parts, or drawings made for this project. `carre_16.svg`, `categories_16.svg`, `drapeau_16_duo.svg` and `logo.svg` were drawn for this project.
- **Emoji.** `outils/emoji.py` keeps the character, name, keywords and group of each emoji, in seven languages. Emoji newer than version 15.1 are left out because some systems cannot draw them.

**Colors.** The Dracula and Nord themes in `extension/api/palettes.js` follow the palettes of [Dracula](https://draculatheme.com) and [Nord](https://www.nordtheme.com), with some values adjusted for contrast. No file from these projects is included.
