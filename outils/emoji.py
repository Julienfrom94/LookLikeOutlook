#!/usr/bin/env python3
"""Télécharge les noms d'emojis (emojibase-data, licence MIT, d'après Unicode CLDR) et écrit extension/emoji/<langue>.json :
[[emoji, nom, mots-clés, groupe], …]. Les plus récents (après la version 15.1) sont écartés : tous les systèmes ne les dessinent pas."""
import json, urllib.request
from pathlib import Path
V="16.0.3"; D=Path(__file__).resolve().parent.parent/"extension"/"emoji"; D.mkdir(exist_ok=True)
lire=lambda c: urllib.request.urlopen(f"https://cdn.jsdelivr.net/npm/emojibase-data@{V}/{c}",timeout=30).read().decode()
for l in ("en","fr","it","de","es","ru","zh"):
    r=[]
    for e in sorted(json.loads(lire(f"{l}/data.json")),key=lambda e:e.get("order",9**9)):
        if e.get("group") in (None,2) or e["version"]>15.1: continue
        r.append([e["emoji"],e["label"]," ".join(e.get("tags",[])),e["group"]])
    (D/f"{l}.json").write_text(json.dumps(r,ensure_ascii=False,separators=(",",":"))); print(l,len(r),[sum(x[3]==g for x in r) for g in range(10)])
try: (D/"LICENCE-emojibase.txt").write_text(lire("LICENSE"))
except Exception as e: print("licence",e)
