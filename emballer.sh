#!/bin/sh
# Fabrique looklikeoutlook.xpi à partir du dossier extension/
cd "$(dirname "$0")/extension" && rm -f ../looklikeoutlook.xpi && zip -qrX ../looklikeoutlook.xpi . -x '.*' '*/.*' && echo "looklikeoutlook.xpi prêt"
