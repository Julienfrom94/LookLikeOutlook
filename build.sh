#!/bin/sh
# Runs every build step, in order, and creates looklikeoutlook.xpi. See BUILD.md.
set -e
cd "$(dirname "$0")"
for outil in python3 zip; do
  command -v "$outil" >/dev/null || { echo "Missing program: $outil (see BUILD.md)"; exit 1; }
done
# Python from python.org on macOS has no certificates of its own: use the system's.
if [ "$(uname)" = Darwin ] && [ -z "$SSL_CERT_FILE" ]; then export SSL_CERT_FILE=/etc/ssl/cert.pem; fi
python3 outils/textes_ruban.py
python3 outils/icones.py
python3 outils/emoji.py
./emballer.sh
