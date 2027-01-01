"use strict";
/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

for (const e of document.querySelectorAll("[data-texte]")) {
  e.textContent = browser.i18n.getMessage(e.dataset.texte);
}
document.documentElement.lang = browser.i18n.getUILanguage();
browser.modernRibbon.lire().then(valeurs => {
  for (const x of document.querySelectorAll("input")) {
    x.checked = valeurs[x.name];
    x.addEventListener("change", () => browser.modernRibbon.ecrire(x.name, x.checked));
  }
  const delai = document.querySelector("select");
  for (const n of new Set([0, 5, 10, 20, 30, valeurs.delai].sort((a, b) => a - b))) {
    delai.add(new Option(n ? browser.i18n.getMessage("optSeconds", String(n)) : browser.i18n.getMessage("optUndoNone"), n));
  }
  delai.value = valeurs.delai;
  delai.addEventListener("change", () => browser.modernRibbon.ecrire("delai", Number(delai.value)));
});
document.getElementById("accueil").addEventListener("click", () => browser.modernRibbon.accueil());
document.getElementById("couleurs").addEventListener("click", () => browser.modernRibbon.couleurs());
