/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Puces automatiques : « - texte » puis Entrée fait de la ligne une puce, et de la suivante aussi.
 * Thunderbird va d'abord à la ligne ; la mise en puces est une étape à part, pour qu'une seule
 * annulation rende le tiret, comme dans Outlook. */

var PREF_PUCES = "extensions.modernribbon.pucesAuto"; // false : le tiret reste un tiret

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
  let ligne = "";
  let premier = null;
  for (; n && n != bloc; n = marche.previousNode()) {
    if (n.nodeName == "BR" || blocDe(n) != bloc) {
      break;
    }
    if (n.nodeName == "IMG") {
      return null;
    }
    if (n.nodeType == 3) {
      const texte = n == c ? n.data.slice(0, i) : n.data;
      ligne = texte + ligne;
      premier = /[^\s\u200b]/.test(texte) ? n : premier;
    }
  }
  if (!/^[\s\u200b]*-[ \t\u00a0]+[^\s\u200b]/.test(ligne)) {
    return null;
  }
  const ou = premier.data.indexOf("-");
  return /^-[ \t\u00a0]/.test(premier.data.slice(ou)) ? { noeud: premier, ou } : null;
}

/** À appeler quand le corps du mail est prêt ; renvoie de quoi tout débrancher. */
function brancherPuces(win) {
  const page = win.GetCurrentEditor().document;
  let tiret = null;
  const avant = event => {
    tiret = null;
    if (event.inputType == "insertParagraph" && !event.isComposing && Services.prefs.getBoolPref(PREF_PUCES, true)) {
      tiret = tiretDeLigne(win.GetCurrentEditor());
    }
  };
  const apres = event => {
    const t = tiret;
    tiret = null;
    const debut = t && event.inputType == "insertParagraph" && t.noeud.isConnected && t.noeud.data.slice(t.ou).match(/^-[ \t\u00a0]+/);
    if (!debut) {
      return;
    }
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
    e.beginTransaction();
    try {
      // Une ligne à la fois, curseur simple : l'annulation rend le curseur de départ, jamais une sélection
      // que la frappe suivante effacerait. La nouvelle ligne passe donc en premier.
      page.execCommand("insertUnorderedList");
      const seconde = sel.focusNode.nodeType == 1 ? sel.focusNode.closest("li") : sel.focusNode.parentElement.closest("li");
      sel.collapse(t.noeud, t.ou);
      page.execCommand("insertUnorderedList");
      const liste = t.noeud.parentElement.closest("ul");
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
      sel.setBaseAndExtent(t.noeud, t.ou, t.noeud, t.ou + debut[0].length);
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
    win.document.commandDispatcher.updateCommands("style"); // le bouton « Puces » du ruban suit
  };
  page.addEventListener("beforeinput", avant);
  page.addEventListener("input", apres);
  return () => {
    page.removeEventListener("beforeinput", avant);
    page.removeEventListener("input", apres);
  };
}
