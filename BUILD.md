# Building LookLikeOutlook from source

Nothing is minified, bundled or compiled. The JavaScript and HTML files in `extension` are written by hand, and the package is that folder, zipped.

Three Python scripts write data files into `extension`. Their results are already in this source, so you only need to run them to check them.

| Script | Writes | Network |
|---|---|---|
| `outils/textes_ruban.py` | part of the texts in `extension/_locales/*/messages.json` | no |
| `outils/icones.py` | `extension/icons/*.svg` and `extension/icones.css`, from `@fluentui/svg-icons` 1.1.348 | yes |
| `outils/emoji.py` | `extension/emoji/*.json`, from `emojibase-data` 16.0.3 | yes |

## Steps

You need macOS or Linux, Python 3 (tested with 3.13, standard library only) and `zip`.

```
python3 outils/textes_ruban.py
python3 outils/icones.py
python3 outils/emoji.py
./emballer.sh
```

This creates `looklikeoutlook.xpi`. Its files are identical to those of the submitted package. The archive itself may differ, because a zip file stores dates.

If Python on macOS reports a certificate error, put `SSL_CERT_FILE=/etc/ssl/cert.pem` before the command.

[VENDORS.md](VENDORS.md) lists the third-party data and what the scripts keep from it.
