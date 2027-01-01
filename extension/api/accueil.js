/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Page d'accueil, montrée une fois après la première installation : le ruban, la densité, et surtout ce que
 * l'extension change aux messages envoyés. On peut la revoir depuis la page de réglages. */

/* global MailServices, Services */

var PREF_ACCUEIL = "extensions.modernribbon.accueil"; // « voir », puis « vu »

/** « reglages » : lire() et ecrire(nom, valeur), les mêmes que pour la page de réglages. */
function ouvrirAccueil(win, t, reglages) {
  const { d, creer } = ouvrirDialogue(win, "ol-accueil", t("welTitle"));
  const valeurs = reglages.lire();
  const bloc = (titre, ...contenu) => {
    const f = creer("fieldset", "ol-d-bloc");
    f.append(creer("legend", "", titre), ...contenu);
    return f;
  };
  const choix = (groupe, actuelle, options, agir) => {
    const rangee = creer("div", "ol-d-choix");
    for (const [valeur, texte, dessin] of options) {
      const l = creer("label", "ol-d-carte");
      const r = creer("input");
      r.type = "radio";
      r.name = `ol-accueil-${groupe}`;
      r.checked = valeur == actuelle;
      r.addEventListener("change", () => agir(valeur));
      const image = creer("span", `ol-d-dessin ${dessin}`);
      image.append(...Array.from({ length: 6 }, () => creer("i")));
      const nom = creer("span", "ol-d-nom");
      nom.append(r, texte);
      l.append(image, nom);
      rangee.append(l);
    }
    return rangee;
  };
  const case_ = (nom, texte) => {
    const l = creer("label", "ol-d-case");
    const x = creer("input");
    x.type = "checkbox";
    x.checked = valeurs[nom];
    x.addEventListener("change", () => reglages.ecrire(nom, x.checked));
    l.append(x, creer("span", "", texte));
    return l;
  };
  const delai = creer("select");
  for (const n of new Set([...DELAIS, valeurs.delai].sort((a, b) => a - b))) {
    const o = creer("option", "", n ? t("optSeconds", String(n)) : t("optUndoNone"));
    o.value = n;
    delai.append(o);
  }
  delai.value = valeurs.delai;
  delai.addEventListener("change", () => reglages.ecrire("delai", Number(delai.value)));
  const ligneDelai = creer("label", "ol-d-champ");
  ligneDelai.append(creer("span", "", t("optUndo")), delai);

  const bas = creer("div", "ol-d-bas");
  const ok = creer("button", "ol-d-ok", t("welStart"));
  ok.addEventListener("click", () => d.close());
  bas.append(ok);
  d.append(
    creer("p", "ol-d-note", t("welIntro")),
    bloc(t("welRibbon"), choix("ruban", Services.prefs.getStringPref(PREF_RUBAN, "classique"), [["classique", t("ribbonClassic"), "ol-d-classique"], ["simplifie", t("ribbonSimplified"), "ol-d-simplifie"]], v => Services.prefs.setStringPref(PREF_RUBAN, v))),
    bloc(t("density"), choix("densite", Services.prefs.getIntPref("mail.uidensity", 1), [[2, t("roomy"), "ol-d-spacieux"], [1, t("cozy"), "ol-d-confortable"], [0, t("compact"), "ol-d-compact"]], v => Services.prefs.setIntPref("mail.uidensity", v))),
    bloc(t("welSend"), case_("citation", t("optHeader")), case_("sansTirets", t("optDashes")), case_("puces", t("optBullets")), ligneDelai),
    creer("p", "ol-d-note", t("welLater")),
    bas
  );
  d.addEventListener("close", () => Services.prefs.setStringPref(PREF_ACCUEIL, "vu"));
  d.showModal();
  ok.focus({ preventScroll: true }); // petit écran : commencer par le titre
  d.scrollTop = 0;
}

/** Au démarrage. Sans compte configuré, Thunderbird montre déjà son propre accueil : le nôtre attend la fois suivante. */
function proposerAccueil(win, t, reglages, annuler) {
  const minuteur = win.setTimeout(() => {
    const courrier = MailServices.accounts.accounts.some(c => c.incomingServer && c.incomingServer.type != "none");
    if (courrier && Services.prefs.getStringPref(PREF_ACCUEIL, "") == "voir" && !win.document.querySelector("dialog[open]")) {
      ouvrirAccueil(win, t, reglages);
    }
  }, 1500);
  annuler.push(() => win.clearTimeout(minuteur), () => ["ol-accueil", "ol-couleurs", "ol-couleurs-voile", "ol-rapide", "ol-rapides"].forEach(id => win.document.getElementById(id)?.remove()));
}
