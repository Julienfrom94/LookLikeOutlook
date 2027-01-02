/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Liens automatiques : une adresse de site ou de courriel suivie d'une espace ou d'Entrée devient un lien.
 * Le caractère s'écrit d'abord ; le lien est une étape à part, qu'une seule annulation retire, comme dans Outlook.
 * Le bouton et son menu sont ceux des puces automatiques (voir puces.js).
 * Thunderbird fait de toute façon ces liens à l'envoi : ici, on les voit en écrivant. */

/* global creerBoutonAuto, Services */

var PREF_LIENS = "extensions.modernribbon.liensAuto"; // false : l'adresse reste du texte pendant la rédaction

const SITE = /(?:^|[^\p{L}\p{N}])((?:https?|ftp):\/\/[^\s<>"«»“”]+|www\.[^\s<>"«»“”/?#]+\.\p{L}{2,}(?:[:/?#][^\s<>"«»“”]*)?)$/iu;
const COURRIEL = /(?:^|[^\p{L}\p{N}._%+@/-])([\p{L}\p{N}_%+-]+(?:\.[\p{L}\p{N}_%+-]+)*@(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+\p{L}{2,})$/iu;

/** L'adresse au bout d'un mot : { debut, texte, href }, ou null. La ponctuation qui la suit n'en fait pas partie. */
function adresseDansMot(mot) {
  let fin = mot;
  for (;;) {
    const court = fin.replace(/[.,;:!?…'’*]+$/u, "");
    const ferme = court.at(-1);
    const ouvre = { ")": "(", "]": "[", "}": "{", ">": "<", "»": "«", "”": "“", '"': '"' }[ferme];
    // Une parenthèse ouverte dans l'adresse en fait partie : wikipedia.org/wiki/Mercure_(planète)
    const adresse = court.match(SITE)?.[1] ?? "";
    const garde = ouvre && ouvre != ferme && adresse.split(ouvre).length >= adresse.split(ferme).length && adresse.includes(ouvre);
    const suite = ouvre && !garde ? court.slice(0, -1) : court;
    if (suite == fin) {
      break;
    }
    fin = suite;
  }
  const site = fin.match(SITE)?.[1];
  if (site) {
    const href = /^www\./i.test(site) ? `http://${site}` : site;
    return /^[a-z]+:\/\/[^/?#]*[\p{L}\p{N}]/iu.test(href) ? { debut: fin.length - site.length, texte: site, href } : null;
  }
  const courriel = fin.match(COURRIEL)?.[1];
  return courriel ? { debut: fin.length - courriel.length, texte: courriel, href: `mailto:${courriel}` } : null;
}

/** L'adresse juste avant le curseur, avec les textes qui la portent. */
function adresseAvantCurseur(editeur) {
  const { focusNode: c, focusOffset: i, isCollapsed } = editeur.selection;
  if (!isCollapsed || c?.nodeType != 3 || c.parentElement.closest("a, code, blockquote[type=cite], .moz-signature, .moz-cite-prefix, .moz-forward-container")) {
    return null;
  }
  // Le correcteur et les annulations coupent parfois un mot en plusieurs textes voisins.
  const morceaux = [[c, c.data.slice(0, i)]];
  while (!/\s/.test(morceaux[0][1]) && morceaux[0][0].previousSibling?.nodeType == 3) {
    const n = morceaux[0][0].previousSibling;
    morceaux.unshift([n, n.data]);
  }
  const ligne = morceaux.map(x => x[1]).join("");
  const mot = ligne.match(/[^\s\u200b]+$/)?.[0];
  const a = mot && adresseDansMot(mot);
  try {
    Services.io.newURI(a.href);
  } catch (x) {
    return null; // pas d'adresse, ou une adresse impossible
  }
  const borne = place => {
    for (const [n, texte] of morceaux) {
      if (place <= texte.length) {
        return [n, place];
      }
      place -= texte.length;
    }
    return null;
  };
  const debut = ligne.length - mot.length + a.debut;
  return { ...a, de: borne(debut), a: borne(debut + a.texte.length) };
}

/** À appeler quand le corps du mail est prêt, après brancherPuces ; renvoie de quoi tout débrancher. */
function brancherLiens(win, t) {
  const page = win.GetCurrentEditor().document;
  const gardes = new WeakMap(); // texte → adresses que la personne a voulu garder sans lien
  const garder = (noeud, texte) => gardes.set(noeud, new Set(gardes.get(noeud)).add(texte));
  let prevue = null;
  let dernier = null; // le dernier lien fait : où était le curseur avant et après, pour l'y remettre quand on annule ou rétablit

  const defaire = lien => {
    if (!lien?.isConnected) {
      return;
    }
    const e = win.GetCurrentEditor();
    const curseur = [e.selection.focusNode, e.selection.focusOffset];
    const textes = [...lien.childNodes];
    const adresse = lien.textContent;
    e.selection.selectAllChildren(lien);
    page.execCommand("unlink");
    textes.forEach(n => garder(n, adresse));
    curseur[0].isConnected && e.selection.collapse(...curseur);
    win.gContentChanged = true;
  };
  const bouton = creerBoutonAuto(win, t, {
    nom: "liens",
    titre: "linksMenu",
    choix: [
      ["linksUndo", defaire],
      ["linksNever", lien => {
        Services.prefs.setBoolPref(PREF_LIENS, false);
        defaire(lien);
      }],
    ],
    // Sous le lien ; au bout de la ligne après Entrée, pour ne pas couvrir la ligne où l'on écrit.
    ou: (lien, k, cote) => {
      const q = [...lien.getClientRects()].at(-1);
      if (!q) {
        return [-99, -99];
      }
      return dernier?.entree ? [q.right * k + 6, q.top * k + (q.height * k - cote) / 2] : [q.left * k, q.bottom * k + 2];
    },
  });

  const lier = ({ texte, href, de, a }, entree) => {
    const e = win.GetCurrentEditor();
    const sel = e.selection;
    const curseur = [sel.focusNode, sel.focusOffset];
    const portee = page.createRange();
    const viser = () => {
      try {
        portee.setStart(...de);
        portee.setEnd(...a);
      } catch (x) {
        return false;
      }
      return de[0].isConnected && a[0].isConnected && portee.toString() == texte;
    };
    if (!viser()) {
      // La ligne vient de devenir une puce : son tiret est parti, l'adresse a reculé.
      const ici = de[0].data.lastIndexOf(texte);
      de = [de[0], ici];
      a = [de[0], ici + texte.length];
      if (ici < 0 || !viser()) {
        return;
      }
    }
    sel.setBaseAndExtent(...de, ...a);
    page.execCommand("createLink", false, href);
    const n = sel.focusNode;
    const lien = (n.nodeType == 1 ? n : n.parentElement).closest("a") ?? [...page.links].find(x => sel.containsNode(x, true));
    const suite = lien?.nextSibling;
    const arrivee = curseur[0] == a[0] && suite?.nodeType == 3 ? [suite, Math.min(curseur[1] - a[1], suite.length)] : curseur;
    sel.collapse(...arrivee);
    if (lien) {
      dernier = { noeud: de[0], texte, curseur, arrivee, entree };
      bouton.montrer(lien);
    }
  };

  const ENTREES = ["insertParagraph", "insertLineBreak"];
  const avant = event => {
    const entree = ENTREES.includes(event.inputType);
    if (!entree && event.inputType != "insertText") {
      return; // la mise en puces d'une ligne passe aussi par ici, entre Entrée et le lien
    }
    prevue = null;
    if ((entree || /^\s$/.test(event.data)) && !event.isComposing && Services.prefs.getBoolPref(PREF_LIENS, true)) {
      const a = adresseAvantCurseur(win.GetCurrentEditor());
      prevue = a && !gardes.get(a.de[0])?.has(a.texte) ? { ...a, type: event.inputType, entree } : null;
    }
  };
  const apres = event => {
    if (prevue && event.inputType == prevue.type) {
      const a = prevue;
      prevue = null;
      lier(a, a.entree);
      return;
    }
    const sel = win.GetCurrentEditor().selection;
    if (/^history/.test(event.inputType) && dernier && sel.toString() == dernier.texte) {
      // L'annulation laisserait l'adresse sélectionnée : la frappe suivante l'effacerait.
      const { noeud, texte, curseur, arrivee } = dernier;
      const annule = event.inputType == "historyUndo";
      if (annule && noeud.isConnected) {
        garder(noeud, texte);
      }
      const [n, i] = annule ? curseur : arrivee;
      n.isConnected && i <= (n.data ?? n.childNodes).length ? sel.collapse(n, i) : sel.collapseToEnd();
    }
    const lien = bouton.cible();
    if (lien && (ENTREES.includes(event.inputType) || !memeLigne(lien, sel))) {
      bouton.cacher();
    }
    bouton.placer();
  };
  /** Le curseur est-il encore sur la ligne du lien (ou, après Entrée, sur la suivante) ? */
  const memeLigne = (lien, sel) => {
    const q = [...lien.getClientRects()].at(-1);
    const c = sel.rangeCount && sel.getRangeAt(0).getBoundingClientRect();
    return !q || !c?.height || c.top < q.bottom + (dernier?.entree ? q.height * 2 : -1);
  };
  page.addEventListener("beforeinput", avant);
  page.addEventListener("input", apres);
  return () => {
    page.removeEventListener("beforeinput", avant);
    page.removeEventListener("input", apres);
    bouton.enlever();
  };
}
