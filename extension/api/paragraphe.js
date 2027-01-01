/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Réglages du paragraphe : alignement, retraits, espacement, interligne.
 * Le panneau montre les réglages des paragraphes sélectionnés ; un champ vide veut dire
 * qu'ils diffèrent. Seuls les champs modifiés sont appliqués, en une étape annulable.
 * Ils se voient aussitôt dans le message, avant même de valider. */

/** Tous les textes d'un élément. */
function* noeudsTexte(racine) {
  const marche = racine.ownerDocument.createTreeWalker(racine, 4);
  while (marche.nextNode()) {
    yield marche.currentNode;
  }
}

/** Textes, images et retours à la ligne vraiment pris dans la sélection. */
function* noeudsChoisis(editeur) {
  const sel = editeur.selection;
  for (let i = 0; i < sel.rangeCount; i++) {
    const r = sel.getRangeAt(i);
    const racine = r.commonAncestorContainer;
    if (r.collapsed) {
      continue;
    }
    const marche = editeur.document.createTreeWalker(racine, 5 /* éléments et textes */);
    for (let n = racine.nodeType == 3 ? racine : marche.nextNode(); n; n = marche.nextNode()) {
      const texte = n.nodeType == 3;
      if (!(texte ? n.data.trim() : /^(BR|IMG)$/.test(n.tagName)) || !r.intersectsNode(n)) {
        continue;
      }
      if ((n == r.endContainer && r.endOffset == 0) || (texte && n == r.startContainer && r.startOffset == n.length)) {
        continue; // la sélection s'arrête juste au bord
      }
      yield n;
    }
  }
}

/** Champs partagés par les fenêtres « Police » et « Paragraphe ». */
function champsPanneau(doc, t, html) {
  const champs = {};
  const nombre = (cle, { min = 0, max, pas, suffixe }) => {
    const l = html("label", "ol-p-champ", "");
    const x = html("input", "ol-champ");
    Object.assign(x, { type: "number", min, max, step: pas });
    l.append(html("span", "ol-p-nom", t(cle)), x, html("span", "ol-p-unite", suffixe));
    champs[cle] = x;
    return l;
  };
  const liste = (cle, choix) => {
    const l = html("div", "ol-p-champ");
    const m = doc.createXULElement("menulist");
    const p = doc.createXULElement("menupopup");
    m.className = "ol-p-liste";
    m.setAttribute("aria-label", t(cle));
    for (const [valeur, texte] of choix) {
      const i = doc.createXULElement("menuitem");
      i.setAttribute("value", valeur);
      i.setAttribute("label", texte);
      p.append(i);
    }
    m.append(p);
    l.append(html("span", "ol-p-nom", t(cle)), m);
    champs[cle] = m;
    return l;
  };
  const groupe = (cle, ...contenu) => {
    const g = html("div", "ol-p-groupe");
    g.append(...contenu);
    return [html("div", "ol-palette-titre", t(cle)), g];
  };
  /** Le pas ne sert qu'aux flèches : 1,27 cm tapé à la main est accepté. */
  const lisible = x => !x.validity.badInput && !x.validity.rangeOverflow && !x.validity.rangeUnderflow;
  return { champs, nombre, liste, groupe, lisible };
}

/**
 * L'aperçu dans le message : chaque réglage se voit tout de suite sur le texte choisi.
 * C'est un brouillon écrit directement dans la page, sans passer par l'éditeur : il s'efface
 * sans laisser de trace dans les annulations. Ce qui est gardé à la fermeture est ensuite
 * appliqué pour de bon, en une seule étape annulable. Seuls « Annuler » et Échap renoncent.
 */
function creerEssai(win, p, { voulu, appliquer }) {
  const DELAI_FRAPPE = 250; // « 18 » ne passe pas par « 1 »
  let actif = false;
  let minuteur = 0;
  let frappe = false;
  let echap = false;
  let enregistre = false; // un brouillon est parti avec l'aperçu dedans
  let traces = [];
  let avant = null;
  const ailleurs = n => {
    const [parent, suivant] = [n.parentNode, n.nextSibling];
    return () => (parent ? parent.insertBefore(n, suivant) : n.remove());
  };
  /** Les mêmes gestes que l'éditeur, chacun avec son retour en arrière. */
  const crayon = {
    insertNode(n, parent, rang) {
      traces.push(ailleurs(n));
      parent.insertBefore(n, parent.childNodes[rang] ?? null);
    },
    deleteNode(n) {
      traces.push(ailleurs(n));
      n.remove();
    },
    setAttribute(x, nom, valeur) {
      const ancien = x.getAttribute(nom);
      traces.push(() => (ancien === null ? x.removeAttribute(nom) : x.setAttribute(nom, ancien)));
      x.setAttribute(nom, valeur);
    },
    removeAttribute(x, nom) {
      const ancien = x.getAttribute(nom);
      traces.push(() => x.setAttribute(nom, ancien));
      x.removeAttribute(nom);
    },
  };
  const selection = () => win.GetCurrentEditor().selection;
  const page = () => win.GetCurrentEditor().document.scrollingElement;
  const retirer = () => {
    win.clearTimeout(minuteur);
    minuteur = 0;
    if (!avant) {
      return;
    }
    traces.reverse().forEach(defaire => defaire());
    traces = [];
    const sel = selection();
    sel.removeAllRanges();
    for (const [a, i, b, j] of avant.plages) {
      const r = a.ownerDocument.createRange();
      r.setStart(a, i);
      r.setEnd(b, j);
      sel.addRange(r);
    }
    page().scrollTop = avant.haut;
    avant = null;
    if (enregistre) {
      win.gContentChanged = true; // le prochain enregistrement remettra le brouillon d'accord
      enregistre = false;
    }
  };
  const montrer = () => {
    const haut = page().scrollTop;
    retirer();
    const v = voulu();
    if (Object.keys(v).length) {
      const sel = selection();
      const plages = Array.from({ length: sel.rangeCount }, (_, k) => sel.getRangeAt(k)).map(r => [r.startContainer, r.startOffset, r.endContainer, r.endOffset]);
      avant = { plages, haut };
      appliquer(v, crayon);
    }
    page().scrollTop = haut;
  };
  const noter = () => (enregistre = !!avant);

  p.addEventListener("input", event => (frappe = /^(text|number)$/.test(event.target.type)), true);
  /** La touche ferme la fenêtre avant d'arriver jusqu'à elle : il faut la voir passer de plus haut. */
  const touche = event => {
    if (event.key == "Escape") {
      echap = true;
      win.setTimeout(() => (echap = false));
    }
  };
  const essai = {
    commencer() {
      actif = true;
      echap = enregistre = false;
      win.addEventListener("compose-send-message", noter);
      win.addEventListener("keydown", touche, true);
    },
    /** Un réglage vient de changer. */
    prevoir() {
      if (actif) {
        win.clearTimeout(minuteur);
        minuteur = win.setTimeout(montrer, frappe ? DELAI_FRAPPE : 0);
      }
      frappe = false;
    },
    /** Le message redevient ce qu'il était ; ce qui suit ne regarde plus l'aperçu. */
    finir() {
      actif = false;
      retirer();
      win.removeEventListener("compose-send-message", noter);
      win.removeEventListener("keydown", touche, true);
    },
  };
  p.addEventListener("popuphiding", event => {
    if (event.target == p && actif) {
      const v = echap ? {} : voulu();
      essai.finir();
      if (Object.keys(v).length) {
        appliquer(v);
      }
    }
  });
  return essai;
}

function creerParagraphe(win, t, { palette, html }) {
  const doc = win.document;
  const editeur = () => win.GetCurrentEditor();
  const PX_PT = 0.75;
  const pouces = /-(US|LR|MM)\b/.test(Services.locale.regionalPrefsLocales[0] ?? "");
  const [unite, PAR_UNITE, PAS] = pouces ? ["in", 72, 0.1] : ["cm", 72 / 2.54, 0.25]; // points par unité
  const arrondi = (x, n = 2) => Number(x.toFixed(n)) || 0;

  // ---- Les paragraphes touchés par la sélection
  const vue = () => editeur().document.defaultView;
  const nu = x => /^(BODY|TD|TH|BLOCKQUOTE)$/.test(x.tagName); // texte posé là sans paragraphe à lui
  const blocDe = n => {
    let x = n.nodeType == 1 ? n : n.parentElement;
    while (x.tagName != "BODY" && /^(inline|contents|none)/.test(vue().getComputedStyle(x).display)) {
      x = x.parentElement;
    }
    return x;
  };
  const blocs = () => {
    const trouves = new Set([...noeudsChoisis(editeur())].map(blocDe));
    if (!trouves.size) {
      const r = editeur().selection.getRangeAt(0);
      const c = r.startContainer;
      const n = c.nodeType == 1 ? c.childNodes[r.startOffset] ?? c.lastChild ?? c : c;
      trouves.add(blocDe(c.tagName == "BODY" ? n : c));
    }
    return [...trouves];
  };

  // ---- Lire
  const lire = x => {
    const c = vue().getComputedStyle(x);
    const pt = nom => (nu(x) ? 0 : (parseFloat(c[nom]) || 0) * PX_PT);
    const alinea = pt("textIndent");
    const rtl = c.direction == "rtl";
    const sens = rtl ? ["right", "left"] : ["left", "right"];
    const creux = Math.min(0, alinea); // un retrait suspendu mord sur la marge du côté où commence la ligne
    const aligne = c.textAlign.replace("-moz-", "").replace("start", sens[0]).replace("end", sens[1]);
    const v = {
      align: aligne,
      rtl,
      avant: arrondi((pt("marginLeft") + (rtl ? 0 : creux)) / PAR_UNITE),
      apres: arrondi((pt("marginRight") + (rtl ? creux : 0)) / PAR_UNITE),
      special: alinea > 0 ? "first" : alinea < 0 ? "hanging" : "none",
      de: arrondi(Math.abs(alinea) / PAR_UNITE),
      dessus: arrondi(pt("marginTop"), 1),
      dessous: arrondi(pt("marginBottom"), 1),
      ligne: "single",
      valeur: 0,
    };
    if (/(pt|px)$/.test(x.style.lineHeight)) {
      v.ligne = "exact";
      v.valeur = arrondi(parseFloat(c.lineHeight) * PX_PT, 1);
    } else if (c.lineHeight != "normal") {
      const fois = arrondi(parseFloat(c.lineHeight) / parseFloat(c.fontSize));
      v.ligne = { 1.15: "1.15", 1.5: "1.5", 2: "2" }[fois] ?? "multiple";
      v.valeur = v.ligne == "multiple" ? fois : 0;
    }
    return v;
  };

  // ---- Écrire
  const PROPRES = ["text-align", "margin", "text-indent", "line-height"];
  const styler = (e, x, changer, alignement) => {
    const s = x.cloneNode(false);
    changer(s.style);
    const css = s.getAttribute("style");
    if (css) {
      e.setAttribute(x, "style", css);
    } else if (x.hasAttribute("style")) {
      e.removeAttribute(x, "style");
    }
    if (alignement && x.hasAttribute("align")) {
      e.removeAttribute(x, "align");
    }
  };
  const enUneFois = agir => {
    const e = editeur();
    doc.getElementById("messageEditor").focus();
    e.beginTransaction();
    try {
      agir(e);
    } finally {
      e.endTransaction();
    }
    doc.commandDispatcher.updateCommands("style"); // le bouton d'alignement du ruban suit
    win.gContentChanged = true;
  };
  /** Met en paragraphes le seul texte qui n'en a pas ; titres, listes et citations voisins restent ce qu'ils sont. */
  const habillerTexteNu = e => {
    const sel = editeur().selection;
    const { startContainer: a, startOffset: i, endContainer: b, endOffset: j } = sel.getRangeAt(0);
    const pris = [...noeudsChoisis(editeur())];
    const tous = pris.length ? pris : [a.nodeType == 1 ? a.childNodes[i] ?? a.lastChild : a].filter(Boolean);
    const voisin = (n, sens) => {
      const v = n[sens];
      return v && (v.nodeType != 1 || /^(inline|contents|none)/.test(vue().getComputedStyle(v).display)) ? v : null;
    };
    const rang = n => [...n.parentNode.childNodes].indexOf(n);
    const copies = new Map();
    const copier = x => {
      const y = x.cloneNode(false);
      copies.set(x, y);
      x.firstChild && y.append(...[...x.childNodes].map(copier));
      return y;
    };
    const dernier = new Map(); // retour à la ligne enlevé → ce qui termine maintenant sa ligne
    for (const n of tous) {
      const bloc = n.isConnected && blocDe(n);
      if (bloc && nu(bloc) && n != bloc) {
        // Toute la ligne, d'un retour à l'autre ; une ligne vide n'a que son retour.
        let debut = n;
        while (debut.parentElement != bloc) {
          debut = debut.parentElement;
        }
        const ligne = [debut];
        for (let v; (v = voisin(ligne[0], "previousSibling")) && v.nodeName != "BR"; ) {
          ligne.unshift(v);
        }
        for (let v; ligne.at(-1).nodeName != "BR" && (v = voisin(ligne.at(-1), "nextSibling")); ) {
          ligne.push(v);
        }
        const retour = ligne.length > 1 && ligne.at(-1).nodeName == "BR" ? ligne.pop() : null; // le paragraphe en tient lieu
        // Une copie, posée d'un bloc : vidé puis rempli, le paragraphe serait supprimé par l'éditeur, ou vide une fois « refait ».
        const neuf = bloc.ownerDocument.createElement("p");
        neuf.append(...ligne.map(copier));
        e.insertNode(neuf, bloc, rang(ligne[0]));
        [...ligne, retour].forEach(x => x && e.deleteNode(x));
        retour && dernier.set(retour, neuf.lastChild);
      }
    }
    if (!tous.length) {
      return [];
    }
    // Les bornes posées sur le corps du message ne veulent plus rien dire : il a de nouveaux enfants.
    const place = n => copies.get(n) ?? dernier.get(n) ?? n;
    const borne = (n, apres) => {
      const x = place(n);
      return [x.parentNode, rang(x) + (apres || dernier.has(n) ? 1 : 0)];
    };
    const debut = a.nodeType == 3 ? [place(a), i] : borne(tous[0], false);
    const fin = b.nodeType == 3 ? [place(b), j] : borne(tous.at(-1), pris.length);
    sel.setBaseAndExtent(...debut, ...fin);
    return [...new Set(tous.map(n => blocDe(place(n))))];
  };
  /** Ces réglages passent d'une puce à ses sous-puces : on garde à celles-ci ce qu'elles avaient. */
  const protegerSousListes = (e, x, voulu) => {
    const herites = [["align", "text-align"], ["special", "text-indent"], ["de", "text-indent"], ["ligne", "line-height"], ["valeur", "line-height"]].filter(([c]) => c in voulu).map(([, p]) => p);
    if (herites.length && x.tagName == "LI") {
      for (const l of [...x.children].filter(q => /^[UO]L$/.test(q.tagName))) {
        const c = vue().getComputedStyle(l);
        const avant = herites.map(p => [p, p == "text-align" ? lire(l).align : p == "line-height" ? l.style.lineHeight || x.style.lineHeight || "normal" : c.getPropertyValue(p)]);
        styler(e, l, s => avant.forEach(([p, v]) => s.setProperty(p, v)));
      }
    }
  };
  /** Pour de bon, ou seulement pour voir avec le crayon de l'aperçu. */
  const appliquer = (voulu, crayon) => {
    const agir = e => {
      let liste = blocs();
      const habilles = new Set(liste.filter(x => !nu(x)));
      if (habilles.size < liste.length) {
        liste = habillerTexteNu(e).filter(x => !nu(x));
      }
      for (const [x, v] of liste.map(q => [q, lire(q)])) {
        protegerSousListes(e, x, voulu);
        const neuf = !habilles.has(x);
        if (neuf) {
          v.dessus = v.dessous = 0; // le texte nu n'avait pas d'espace autour de lui
        }
        const f = { ...v, ...voulu };
        const touche = (...cles) => cles.some(c => c in voulu);
        styler(
          e,
          x,
          s => {
            const pt = n => (n ? `${arrondi(n)}pt` : "0");
            if (touche("align")) {
              s.textAlign = f.align;
            }
            const de = f.special == "none" ? 0 : f.de * PAR_UNITE;
            const creux = f.special == "hanging" ? de : 0;
            if (touche("avant") || (touche("special", "de") && !v.rtl)) {
              s.marginLeft = pt(f.avant * PAR_UNITE + (v.rtl ? 0 : creux));
            }
            if (touche("apres") || (touche("special", "de") && v.rtl)) {
              s.marginRight = pt(f.apres * PAR_UNITE + (v.rtl ? creux : 0));
            }
            if (touche("special", "de")) {
              s.textIndent = de ? pt(f.special == "hanging" ? -de : de) : "";
            }
            if (neuf || touche("dessus")) {
              s.marginTop = pt(f.dessus);
            }
            if (neuf || touche("dessous")) {
              s.marginBottom = pt(f.dessous);
            }
            if (touche("ligne", "valeur")) {
              s.lineHeight = { single: "normal", exact: pt(f.valeur), multiple: `${Math.round(f.valeur * 100)}%` }[f.ligne] ?? `${Math.round(f.ligne * 100)}%`;
            }
          },
          touche("align")
        );
      }
    };
    crayon ? agir(crayon) : enUneFois(agir);
  };
  const effacer = () =>
    enUneFois(e => {
      for (const x of blocs().filter(b => !nu(b))) {
        styler(e, x, s => PROPRES.forEach(p => s.removeProperty(p)), true);
      }
    });

  // ---- Le panneau
  const { champs, nombre, liste, groupe, lisible } = champsPanneau(doc, t, html);

  const alignements = html("div", "ol-p-aligne");
  alignements.setAttribute("role", "radiogroup");
  alignements.setAttribute("aria-label", t("paraAlign"));
  for (const a of ["left", "center", "right", "justify"]) {
    const b = html("button", `ol-p-${a}`);
    b.dataset.valeur = a;
    b.title = t(`paraAlign_${a}`);
    b.setAttribute("role", "radio");
    b.setAttribute("aria-label", b.title);
    alignements.append(b);
  }
  const apercu = html("div", "ol-p-apercu");
  apercu.setAttribute("aria-hidden", "true");
  const repete = (cle, n) => `${t(cle)} `.repeat(n).trim();
  const exemple = html("p", "ol-p-exemple", repete("sampleText", 14));
  apercu.append(html("p", "", repete("paraPrevious", 7)), exemple, html("p", "", repete("paraNext", 14)));

  const retrait = { max: 20, pas: PAS, suffixe: unite };
  const espace = { max: 200, pas: 6, suffixe: "pt" };
  const ok = html("button", "ol-valider", t("ok"));
  const non = html("button", "ol-secondaire", t("cancel"));
  const defaut = html("button", "ol-secondaire ol-p-defaut", t("paraReset"));
  const bas = html("div", "ol-palette-bas");
  bas.append(ok, non, defaut);
  const p = palette(
    "ol-palette-paragraphe",
    html("div", "ol-palette-titre", t("paraAlign")), alignements,
    ...groupe("paraIndent",
      nombre("paraLeft", retrait), nombre("paraRight", retrait),
      liste("paraSpecial", ["none", "first", "hanging"].map(x => [x, t(`paraSpecial_${x}`)])), nombre("paraBy", retrait)),
    ...groupe("paraSpacing",
      nombre("paraBefore", espace), nombre("paraAfter", espace),
      liste("paraLine", ["single", "1.15", "1.5", "2", "multiple", "exact"].map(x => [x, t(`paraLine_${x.replace(".", "_")}`)])), nombre("paraAt", { max: 200, pas: 1, suffixe: "" })),
    html("div", "ol-palette-titre", t("preview")), apercu, bas
  );
  p.removeAttribute("noautofocus");

  const NOMS = { avant: "paraLeft", apres: "paraRight", special: "paraSpecial", de: "paraBy", dessus: "paraBefore", dessous: "paraAfter", ligne: "paraLine", valeur: "paraAt" };
  let depart = {};
  const choisi = () => alignements.querySelector("[aria-checked='true']")?.dataset.valeur ?? "";
  const aligner = a => {
    for (const b of alignements.children) {
      b.setAttribute("aria-checked", b.dataset.valeur == a);
      b.tabIndex = b.dataset.valeur == a || (!a && b == alignements.firstChild) ? 0 : -1;
    }
  };
  /** Ce que montre le panneau : "" pour un champ vide ou illisible. */
  const saisie = () => {
    const v = { align: choisi() };
    for (const [nom, cle] of Object.entries(NOMS)) {
      const x = champs[cle];
      v[nom] = x.localName == "menulist" ? x.value : x.value === "" || !lisible(x) ? "" : Number(x.value);
    }
    return v;
  };
  const maj = () => {
    const v = saisie();
    const seul = v.special == "none";
    for (const x of Object.values(champs)) {
      if (x.localName == "input") {
        x.toggleAttribute("ol-faux", !lisible(x) && x.value != x.olDepart); // une valeur déjà dans le message n'est pas une faute
      }
    }
    champs.paraBy.disabled = seul;
    champs.paraAt.disabled = !/^(multiple|exact)$/.test(v.ligne);
    champs.paraAt.nextSibling.textContent = v.ligne == "exact" ? "pt" : v.ligne == "multiple" ? "×" : "";
    const moitie = n => `${(Number(n) || 0) * 0.5}pt`;
    const de = seul ? 0 : v.de * PAR_UNITE;
    Object.assign(exemple.style, {
      textAlign: v.align || "left",
      marginLeft: moitie(v.avant * PAR_UNITE + (v.special == "hanging" ? de : 0)),
      marginRight: moitie(v.apres * PAR_UNITE),
      textIndent: moitie(v.special == "hanging" ? -de : de),
      marginTop: moitie(v.dessus),
      marginBottom: moitie(v.dessous),
      lineHeight: v.ligne == "exact" ? moitie(v.valeur) : v.ligne == "multiple" ? v.valeur || "normal" : v.ligne == "single" || !v.ligne ? "normal" : v.ligne,
    });
    essai.prevoir();
  };
  const remplir = () => {
    const vus = blocs().map(lire);
    const commun = cle => (vus.every(v => v[cle] === vus[0][cle]) ? vus[0][cle] : "");
    aligner(commun("align"));
    for (const [nom, cle] of Object.entries(NOMS)) {
      const x = champs[cle];
      const v = commun(nom);
      if (x.localName == "menulist") {
        x.selectedItem = [...x.menupopup.children].find(i => i.value == v) ?? null;
      } else {
        x.value = (nom == "de" && commun("special") == "none") || (nom == "valeur" && !/^(multiple|exact)$/.test(commun("ligne"))) ? "" : v;
        x.olDepart = x.value;
      }
    }
    depart = saisie();
    maj();
  };
  /** Ce qui a changé depuis l'ouverture ; un champ vide ou illisible ne compte pas. */
  const voulu = () => {
    const v = saisie();
    const change = Object.fromEntries(Object.entries(v).filter(([nom, x]) => x !== depart[nom] && x !== ""));
    if ("ligne" in change && /^(multiple|exact)$/.test(v.ligne)) {
      change.valeur = Number(v.valeur) || (v.ligne == "exact" ? 12 : 1);
    }
    if (change.valeur === 0) {
      delete change.valeur; // un interligne nul rendrait le texte illisible
    }
    return change;
  };
  const essai = creerEssai(win, p, { voulu, appliquer });
  const fermer = () => {
    p.hidePopup();
    doc.getElementById("messageEditor").focus();
  };
  const valider = () => {
    const mauvais = Object.values(champs).find(x => x.localName == "input" && !x.disabled && x.hasAttribute("ol-faux"));
    mauvais ? mauvais.focus() : fermer(); // la fermeture applique
  };

  alignements.addEventListener("click", event => {
    const a = event.target.dataset.valeur;
    if (a) {
      aligner(a);
      maj();
    }
  });
  alignements.addEventListener("keydown", event => {
    const sens = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (sens) {
      event.preventDefault();
      const tous = [...alignements.children];
      const b = tous[(tous.indexOf(event.target) + sens + tous.length) % tous.length];
      aligner(b.dataset.valeur);
      b.focus();
      maj();
    }
  });
  p.addEventListener("input", maj);
  champs.paraSpecial.addEventListener("command", () => {
    if (champs.paraSpecial.value != "none" && !Number(champs.paraBy.value)) {
      champs.paraBy.value = pouces ? 0.5 : 1.25;
    }
    maj();
  });
  champs.paraLine.addEventListener("command", () => {
    const l = champs.paraLine.value;
    champs.paraAt.value = l == "multiple" ? 3 : l == "exact" ? 12 : "";
    maj();
  });
  p.addEventListener("keydown", event => {
    if (event.key == "Enter" && event.target.localName == "input") {
      event.preventDefault();
      valider();
    }
  });
  p.addEventListener("popupshown", event => event.target == p && champs.paraLeft.focus());
  ok.addEventListener("click", valider);
  non.addEventListener("click", () => {
    essai.finir();
    fermer();
  });
  defaut.addEventListener("click", () => {
    essai.finir();
    p.hidePopup();
    effacer();
  });

  return {
    ouvrir: b => {
      remplir();
      p.openPopup(b, "after_start");
      essai.commencer();
    },
  };
}
