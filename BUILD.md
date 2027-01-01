# Building LookLikeOutlook from source

Nothing is minified, bundled or compiled. The JavaScript and HTML files in `extension` are written by hand, and the package is that folder, zipped.

Three Python scripts write data files into `extension`. Their results are already in this source, so you only need to run them to check them.

| Script | Writes | Network |
|---|---|---|
| `outils/textes_ruban.py` | part of the texts in `extension/_locales/*/messages.json` | no |
| `outils/icones.py` | `extension/icons/*.svg` and `extension/icones.css`, from `@fluentui/svg-icons` 1.1.348 | yes |
| `outils/emoji.py` | `extension/emoji/*.json`, from `emojibase-data` 16.0.3 | yes |

## Requirements

| What | Version | Installation |
|---|---|---|
| System | macOS or Linux. Tested on macOS 15 and Debian 12 | |
| Python | 3.9 or later. Tested with 3.9, 3.11 and 3.13 | macOS: [python.org](https://www.python.org/downloads/). Debian or Ubuntu: `sudo apt install python3` |
| zip | 3.0 | Included in macOS. Debian or Ubuntu: `sudo apt install zip` |
| Internet connection | | To download the icons and the emoji names from cdn.jsdelivr.net |

No Node.js, npm or Python package is needed: the scripts only use Python's standard library. The versions of the two downloaded sets are fixed in the scripts.

## Build

```
./build.sh
```

It runs the three scripts, then `emballer.sh`, which zips the `extension` folder into `looklikeoutlook.xpi`.

## Compare with the submitted package

```
mkdir built submitted
unzip -q looklikeoutlook.xpi -d built
unzip -q <submitted file>.xpi -d submitted
diff -r built submitted
```

`diff` prints nothing: the files are identical. The two archives themselves may differ, because a zip file stores dates.

[VENDORS.md](VENDORS.md) lists the third-party data and what the scripts keep from it.
