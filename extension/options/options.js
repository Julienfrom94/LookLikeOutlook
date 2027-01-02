"use strict";
/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

for (const e of document.querySelectorAll("[data-texte]")) {
  e.textContent = browser.i18n.getMessage(e.dataset.texte);
}
document.documentElement.lang = browser.i18n.getUILanguage();
browser.modernRibbon.lire().then(valeurs => {
  for (const x of document.querySelectorAll("input[type=checkbox]")) {
    x.checked = valeurs[x.name];
    x.addEventListener("change", () => browser.modernRibbon.ecrire(x.name, x.checked));
  }
  for (const x of document.querySelectorAll("input[type=radio]")) {
    x.checked = x.value == String(valeurs[x.name]);
    x.addEventListener("change", () => browser.modernRibbon.ecrire(x.name, x.name.startsWith("densite") ? Number(x.value) : x.value));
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

// Onglets : un clic, ou les flèches, Début et Fin au clavier.
const onglets = [...document.querySelectorAll("[role=tab]")];
const montrer = choisi => {
  for (const o of onglets) {
    o.setAttribute("aria-selected", String(o == choisi));
    o.tabIndex = o == choisi ? 0 : -1;
    document.getElementById(o.getAttribute("aria-controls")).hidden = o != choisi;
  }
};
for (const [i, o] of onglets.entries()) {
  o.addEventListener("click", () => montrer(o));
  o.addEventListener("keydown", event => {
    const vers = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: onglets.length - 1 }[event.key];
    if (vers !== undefined) {
      event.preventDefault();
      const suivant = onglets[(vers + onglets.length) % onglets.length];
      montrer(suivant);
      suivant.focus();
    }
  });
}
