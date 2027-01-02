/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Puces automatiques : « - texte » puis Entrée fait de la ligne une puce, et de la suivante aussi.
 * Thunderbird va d'abord à la ligne ; la mise en puces est une étape à part, pour qu'une seule
 * annulation rende le tiret, comme dans Outlook.
 * Un petit bouton apparaît alors à côté de la première puce : rendre les tirets cette fois-ci, ou
 * ne plus jamais faire de puces. Il est posé sur la fenêtre, jamais dans le message. */

var PREF_PUCES = "extensions.modernribbon.pucesAuto"; // false : le tiret reste un tiret

const LIGNE_A_TIRET = /^[\s\u200b]*-[ \t\u00a0]+[^\s\u200b]/;

/** Le tiret qui commence la ligne du curseur, s'il est suivi d'une espace puis de texte. */
function tiretDeLigne(editeur) {
  const sel = editeur.selection;
  if (!sel.isCollapsed || !sel.rangeCount) {
    return null;
  }
  const { startContainer: c, startOffset: i } = sel.getRangeAt(0);
  const vue = editeur.document.defaultView;
  const blocDe = n => {
    let x = n.nodeType == 1 ? n : n.parentElement;
    while (x.tagName != "BODY" && /^(inline|contents)/.test(vue.getComputedStyle(x).display)) {
      x = x.parentElement;
    }
    return x;
  };
  const bloc = blocDe(c);
  if (bloc.closest("li, dl, pre, blockquote[type=cite], .moz-signature, .moz-cite-prefix")) {
    return null;
  }
  // On remonte du curseur jusqu'au début de la ligne.
  const marche = editeur.document.createTreeWalker(bloc, 5 /* éléments et textes */);
  let n;
  if (c.nodeType == 3) {
    n = marche.currentNode = c;
  } else if (i < c.childNodes.length) {
    marche.currentNode = c.childNodes[i];
    n = marche.previousNode();
  } else {
    n = c;
    while (n.lastChild) {
      n = n.lastChild;
    }
    marche.currentNode = n;
  }
  const remonter = () => {
    let ligne = "";
    let premier = null;
    for (; n && n != bloc && n.nodeName != "BR" && blocDe(n) == bloc; n = marche.previousNode()) {
      if (n.nodeName == "IMG") {
        ligne = "\ufffc" + ligne;
      } else if (n.nodeType == 3) {
        const texte = n == c ? n.data.slice(0, i) : n.data;
        ligne = texte + ligne;
        premier = /[^\s\u200b]/.test(texte) ? n : premier;
      }
    }
    return { ligne, premier };
  };
  const { ligne, premier } = remonter();
  if (!LIGNE_A_TIRET.test(ligne)) {
    return null;
  }
  // La ligne du dessus a gardé son tiret : la personne tient à ses tirets, on continue comme elle.
  let dessus = "";
  if (n?.nodeName == "BR") {
    n = marche.previousNode();
    dessus = remonter().ligne;
  } else if (!n || n == bloc) {
    dessus = /^(P|DIV)$/.test(bloc.previousElementSibling?.tagName) ? bloc.previousElementSibling.textContent : "";
  }
  if (LIGNE_A_TIRET.test(dessus)) {
    return null;
  }
  const ou = premier.data.indexOf("-");
  return /^-[ \t\u00a0]/.test(premier.data.slice(ou)) ? { noeud: premier, ou } : null;
}

/** Remet une liste en lignes à tirets, en une étape annulable. Renvoie les textes qui portent un tiret. */
function rendreTirets(editeur, liste, enParagraphes) {
  const page = editeur.document;
  const sel = editeur.selection;
  const curseur = [sel.focusNode, sel.focusOffset];
  let arrivee = null;
  const tirets = [];
  const lignes = [];
  for (const li of liste.querySelectorAll("li")) {
    const ligne = page.createElement("p");
    for (const { name, value } of li.attributes) {
      name != "value" && ligne.setAttribute(name, value);
    }
    const copies = new Map();
    const copier = x => {
      const y = x.cloneNode(false);
      copies.set(x, y);
      x.childNodes.forEach(z => y.appendChild(copier(z)));
      return y;
    };
    ligne.append(...[...li.childNodes].filter(x => !/^[UO]L$/.test(x.nodeName)).map(copier));
    copies.set(li, ligne);
    if (copies.has(curseur[0])) {
      arrivee = [copies.get(curseur[0]), Math.min(curseur[1], (copies.get(curseur[0]).data ?? copies.get(curseur[0]).childNodes).length)];
    }
    const textes = page.createTreeWalker(ligne, 4);
    while (textes.nextNode() && !/[^\s\u200b]/.test(textes.currentNode.data)) {}
    const texte = textes.currentNode;
    if (texte.nodeType == 3 && /[^\s\u200b]/.test(texte.data)) {
      let rang = 0; // une sous-puce garde son décalage
      for (let x = li.parentElement; x != liste; x = x.parentElement) {
        rang += /^[UO]L$/.test(x.tagName);
      }
      const debut = "\u00a0".repeat(4 * rang) + "- ";
      texte.data = debut + texte.data.trimStart();
      tirets.push(texte);
      if (arrivee?.[0] == texte) {
        arrivee[1] = Math.min(arrivee[1] + debut.length, texte.length);
      }
    }
    if (!ligne.firstChild) {
      ligne.append(page.createElement("br"));
    }
    lignes.push(ligne);
  }
  const nus = lignes.flatMap((x, k) => [...(k ? [page.createElement("br")] : []), ...[...x.childNodes].filter(y => y.nodeName != "BR" || lignes.length == k + 1)]);
  enParagraphes || nus.forEach(x => x.remove());
  const parent = liste.parentNode;
  let ou = [...parent.childNodes].indexOf(liste);
  editeur.beginTransaction();
  try {
    for (const x of enParagraphes ? lignes : nus) {
      editeur.insertNode(x, parent, ou++);
    }
    editeur.deleteNode(liste);
    const [n, i] = arrivee?.[0].isConnected ? arrivee : [parent, ou];
    sel.collapse(n, i);
  } finally {
    editeur.endTransaction();
  }
  return tirets;
}

/**
 * Le petit bouton à côté de ce qui vient d'être mis en forme tout seul, et son menu : puces ici, liens dans liens.js.
 * « choix » : [texte, action(cible)] ; « ou(cible, k, cote) » : sa place dans le cadre du message, en pixels de la fenêtre.
 */
function creerBoutonAuto(win, t, { nom, titre, choix, ou }) {
  const doc = win.document;
  const zone = doc.getElementById("messageArea");
  const cadre = doc.getElementById("messageEditor");
  const page = win.GetCurrentEditor().document;
  const b = doc.createElementNS("http://www.w3.org/1999/xhtml", "button");
  b.type = "button";
  b.id = `ol-${nom}-bouton`;
  b.className = "ol-auto-bouton";
  b.hidden = true;
  b.title = t(titre);
  b.setAttribute("aria-label", b.title);
  b.setAttribute("aria-haspopup", "menu");
  const menu = doc.createXULElement("menupopup");
  menu.id = `ol-${nom}-menu`;
  menu.setAttribute("ol-menu", "");
  let cible = null;
  const cacher = () => {
    cible = null;
    b.hidden = true;
  };
  for (const [cle, agir] of choix) {
    const m = doc.createXULElement("menuitem");
    m.setAttribute("label", t(cle));
    m.addEventListener("command", () => {
      const x = cible;
      cacher();
      cadre.focus();
      agir(x);
    });
    menu.append(m);
  }
  const placer = () => {
    if (!cible) {
      return;
    }
    if (!cible.isConnected) {
      cacher();
      return;
    }
    // Un mail agrandi (Ctrl +) a ses propres pixels.
    const k = page.defaultView.devicePixelRatio / win.devicePixelRatio;
    const c = cadre.getBoundingClientRect();
    const z = zone.getBoundingClientRect();
    const cote = 22;
    const [gauche, y] = ou(cible, k, cote);
    const x = Math.max(2, Math.min(gauche, c.width - cote - 2));
    b.hidden = y < 0 || y + cote > c.height;
    b.style.left = `${Math.round(c.left - z.left + x)}px`;
    b.style.top = `${Math.round(c.top - z.top + y)}px`;
  };
  b.addEventListener("mousedown", event => event.preventDefault()); // le curseur reste dans le message
  b.addEventListener("click", () => menu.openPopup(b, "after_start"));
  zone.append(b);
  doc.getElementById("mainPopupSet").append(menu);
  const mesure = new win.ResizeObserver(placer);
  mesure.observe(cadre);
  page.addEventListener("scroll", placer, true);
  page.defaultView.addEventListener("resize", placer);
  return {
    montrer: x => {
      cible = x;
      placer();
    },
    placer,
    cacher,
    cible: () => cible,
    enlever: () => {
      mesure.disconnect();
      page.removeEventListener("scroll", placer, true);
      page.defaultView?.removeEventListener("resize", placer);
      menu.remove();
      b.remove();
    },
  };
}

/** À appeler quand le corps du mail est prêt ; renvoie de quoi tout débrancher. */
function brancherPuces(win, t) {
  const page = win.GetCurrentEditor().document;
  const gardes = new WeakSet(); // tirets que la personne a voulu garder
  let tiret = null;
  let dernier = null;
  let enParagraphes = true;
  const rendre = li => {
    if (li?.isConnected) {
      rendreTirets(win.GetCurrentEditor(), li.parentElement, enParagraphes).forEach(x => gardes.add(x));
      win.gContentChanged = true;
      win.document.commandDispatcher.updateCommands("style");
    }
  };
  const bouton = creerBoutonAuto(win, t, {
    nom: "puces",
    titre: "bulletsMenu",
    choix: [
      ["bulletsUndo", rendre],
      ["bulletsNever", li => {
        Services.prefs.setBoolPref(PREF_PUCES, false);
        rendre(li);
      }],
    ],
    ou: (li, k, cote) => {
      const q = li.getBoundingClientRect();
      const droite = page.defaultView.getComputedStyle(li).direction == "rtl";
      return [droite ? q.right * k + 20 : q.left * k - 20 - cote, q.top * k + (Math.min(q.height, 24) * k - cote) / 2];
    },
  });
  const avant = event => {
    tiret = null;
    if (event.inputType == "insertParagraph" && !event.isComposing && Services.prefs.getBoolPref(PREF_PUCES, true)) {
      tiret = tiretDeLigne(win.GetCurrentEditor());
      tiret = gardes.has(tiret?.noeud) ? null : tiret;
    }
  };
  const apres = event => {
    const { noeud, ou } = tiret ?? {};
    tiret = null;
    const debut = noeud?.isConnected && event.inputType == "insertParagraph" && noeud.data.slice(ou).match(/^-[ \t\u00a0]+/);
    if (!debut) {
      if (event.inputType == "historyUndo" && dernier?.isConnected && !dernier.parentElement.closest("li")) {
        gardes.add(dernier); // puces annulées : ce tiret-là reste
      }
      // Le bouton s'en va quand on écrit ailleurs que dans la liste.
      const liste = bouton.cible()?.parentElement;
      if (liste && event.inputType != "insertParagraph" && !liste.contains(win.GetCurrentEditor().selection.focusNode)) {
        bouton.cacher();
      }
      bouton.placer();
      return;
    }
    enParagraphes = noeud.parentElement.closest("p, div, td, th, body").tagName == "P";
    const e = win.GetCurrentEditor();
    const sel = e.selection;
    // Police, taille, couleur… de la nouvelle ligne encore vide : la mise en liste les oublierait.
    let habits = null;
    const { focusNode: c, focusOffset: i } = sel;
    if (c.nodeType == 1 && (c.childNodes[i] ?? c.lastChild)?.nodeName == "BR") {
      for (let x = c; /^(FONT|SPAN|B|I|U|S|STRONG|EM|TT|SMALL|BIG|STRIKE|CODE)$/.test(x.tagName); x = x.parentElement) {
        const copie = x.cloneNode(false);
        copie.append(habits ?? page.createElement("br"));
        habits = copie;
      }
    }
    let premiere = null;
    e.beginTransaction();
    try {
      // Une ligne à la fois, curseur simple : l'annulation rend le curseur de départ, jamais une sélection
      // que la frappe suivante effacerait. La nouvelle ligne passe donc en premier.
      page.execCommand("insertUnorderedList");
      const seconde = sel.focusNode.nodeType == 1 ? sel.focusNode.closest("li") : sel.focusNode.parentElement.closest("li");
      sel.collapse(noeud, ou);
      page.execCommand("insertUnorderedList");
      premiere = noeud.parentElement.closest("li"); // maintenant : un texte réduit au tiret va disparaître
      const liste = premiere?.parentElement;
      const autre = seconde?.parentElement;
      if (liste && autre && liste != autre && liste.nextElementSibling == autre) {
        e.deleteNode(autre);
        for (const x of [...autre.children]) {
          e.insertNode(x, liste, liste.childNodes.length);
        }
      }
      if (habits && seconde && !seconde.textContent) {
        const vides = [...seconde.childNodes];
        e.insertNode(habits, seconde, 0); // d'abord : une puce vidée recevrait un retour à la ligne de trop
        vides.forEach(x => e.deleteNode(x));
      }
      // Le tiret en dernier : rétablir après une annulation rend ainsi un curseur.
      sel.setBaseAndExtent(noeud, ou, noeud, ou + debut[0].length);
      page.execCommand("delete");
      if (seconde?.isConnected) {
        let n = seconde;
        while (n.firstChild) {
          n = n.firstChild;
        }
        n.nodeType == 3 || n == seconde ? sel.collapse(n, 0) : sel.collapse(n.parentNode, 0);
      }
    } finally {
      e.endTransaction();
    }
    dernier = noeud;
    premiere ? bouton.montrer(premiere) : bouton.cacher();
    win.document.commandDispatcher.updateCommands("style"); // le bouton « Puces » du ruban suit
  };
  page.addEventListener("beforeinput", avant);
  page.addEventListener("input", apres);
  return () => {
    page.removeEventListener("beforeinput", avant);
    page.removeEventListener("input", apres);
    bouton.enlever();
  };
}
