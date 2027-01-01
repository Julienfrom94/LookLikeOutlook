/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* @Nom dans un message : les contacts qui correspondent s'affichent sous le curseur. Le nom choisi devient un
 * lien vers son adresse, et la personne rejoint les destinataires si elle n'y est pas déjà, comme dans Outlook. */

/* global MailServices, Services */

var PREF_MENTIONS = "extensions.modernribbon.mentions"; // false : « @ » reste un simple caractère

const DEMANDE = /(?:^|[\s\u200b(["«“'])@([\p{L}\p{N}][\p{L}\p{M}\p{N}.'’-]*(?:[ \u00a0][\p{L}\p{M}'’-]*)?)$/u;

/** À appeler quand le corps du mail est prêt ; renvoie de quoi tout débrancher. */
function brancherMentions(win, t, { initiales, peindre }) {
  const doc = win.document;
  const cadre = doc.getElementById("messageEditor");
  const page = win.GetCurrentEditor().document;
  const creer = (nom, classe, texte = "") => {
    const e = doc.createElementNS("http://www.w3.org/1999/xhtml", nom);
    e.className = classe;
    e.textContent = texte;
    return e;
  };
  doc.getElementById("ol-mentions")?.remove();
  const panneau = doc.createXULElement("panel");
  panneau.id = "ol-mentions";
  panneau.className = "ol-palette";
  panneau.setAttribute("type", "arrow");
  panneau.setAttribute("noautofocus", "true"); // le curseur reste dans le message
  panneau.setAttribute("consumeoutsideclicks", "false");
  const boite = creer("div", "ol-palette-boite");
  boite.setAttribute("role", "listbox");
  boite.setAttribute("aria-label", t("mentionList"));
  boite.addEventListener("mousedown", event => event.preventDefault());
  panneau.append(boite);
  doc.getElementById("mainPopupSet").append(panneau);

  let contacts = null; // lus à la première demande
  const lireContacts = () => {
    const parAdresse = new Map();
    const noter = (nom, adresse) => {
      const cle = adresse?.toLowerCase();
      if (cle?.includes("@") && !parAdresse.get(cle)?.nom) {
        parAdresse.set(cle, { nom: nom ?? "", adresse, mots: plier(`${nom ?? ""} ${adresse}`).split(/[\s.@_-]+/) });
      }
    };
    for (const pill of doc.querySelectorAll("mail-address-pill")) {
      noter(pill.displayName, pill.emailAddress);
    }
    for (const carnet of MailServices.ab.directories) {
      try {
        for (const fiche of carnet.childCards) {
          fiche.isMailList || fiche.emailAddresses.forEach(a => noter(fiche.displayName, a));
        }
      } catch (e) {
        // Carnet illisible ou distant : on propose les autres.
      }
    }
    return [...parAdresse.values()];
  };
  const chercher = texte => {
    const mots = plier(texte).split(/\s+/).filter(Boolean);
    const note = c => (plier(c.nom).startsWith(mots[0]) ? 0 : 1);
    return contacts.filter(c => mots.every(m => c.mots.some(x => x.startsWith(m)))).sort((a, b) => note(a) - note(b) || a.nom.localeCompare(b.nom)).slice(0, 6);
  };

  let demande = null; // { noeud, debut, fin }
  let ignoree = null; // « @ » refusé par Échap : on n'insiste pas
  let choisi = 0;
  const fermer = () => {
    demande = null;
    panneau.hidePopup();
  };
  const marquer = i => {
    const lignes = [...boite.children];
    choisi = (i + lignes.length) % lignes.length;
    lignes.forEach((l, n) => l.setAttribute("aria-selected", String(n == choisi)));
  };
  const lire = () => {
    const sel = win.GetCurrentEditor().selection;
    const { focusNode: n, focusOffset: fin } = sel;
    if (!sel.isCollapsed || n?.nodeType != 3 || n.parentElement.closest("a, blockquote[type=cite], .moz-signature, .moz-cite-prefix, .moz-forward-container")) {
      return null;
    }
    const m = n.data.slice(0, fin).match(DEMANDE);
    return m && { noeud: n, debut: fin - m[1].length - 1, fin, texte: m[1] };
  };
  const placer = () => {
    const portee = page.createRange();
    portee.setStart(demande.noeud, demande.debut);
    portee.setEnd(demande.noeud, demande.debut + 1);
    const q = portee.getBoundingClientRect();
    const k = page.defaultView.devicePixelRatio / win.devicePixelRatio; // un mail agrandi a ses propres pixels
    const options = { position: "topleft topleft", x: Math.round(q.left * k), y: Math.round(q.bottom * k + 4) };
    panneau.state == "open" ? panneau.moveToAnchor(cadre, options.position, options.x, options.y) : panneau.openPopup(cadre, options);
  };
  const choisir = ({ nom, adresse }) => {
    const { noeud, debut, fin } = demande;
    fermer();
    const e = win.GetCurrentEditor();
    const texte = `@${nom || adresse}`;
    e.selection.setBaseAndExtent(noeud, debut, noeud, fin);
    if (win.gMsgCompose.composeHTML) {
      const lien = page.createElement("a");
      lien.setAttribute("href", `mailto:${encodeURIComponent(adresse).replaceAll("%40", "@")}`);
      lien.textContent = texte;
      page.execCommand("insertHTML", false, `${lien.outerHTML}&nbsp;`);
    } else {
      page.execCommand("insertText", false, `${texte} `);
    }
    win.gContentChanged = true;
    const deja = [...doc.querySelectorAll("mail-address-pill")].some(p => p.emailAddress?.toLowerCase() == adresse.toLowerCase());
    if (!deja) {
      win.addressRowAddRecipientsArray(doc.getElementById("addressRowTo"), [MailServices.headerParser.makeMimeAddress(nom, adresse)]);
    }
    cadre.focus();
  };
  const surSaisie = event => {
    demande = event.isComposing || !Services.prefs.getBoolPref(PREF_MENTIONS, true) ? null : lire();
    if (ignoree && (demande?.noeud != ignoree.noeud || demande.debut != ignoree.debut)) {
      ignoree = null;
    }
    contacts ??= demande && lireContacts();
    const trouves = demande && !ignoree ? chercher(demande.texte) : [];
    if (!trouves.length) {
      fermer();
      return;
    }
    boite.replaceChildren(...trouves.map((c, i) => {
      const ligne = creer("div", "ol-mention");
      ligne.setAttribute("role", "option");
      const pastille = creer("span", "ol-mention-pastille", initiales(c.nom || c.adresse));
      peindre(pastille, c.nom || c.adresse);
      const textes = creer("span", "ol-mention-textes");
      textes.append(creer("span", "ol-mention-nom", c.nom || c.adresse), creer("span", "ol-mention-adresse", c.nom ? c.adresse : ""));
      ligne.append(pastille, textes);
      ligne.addEventListener("mousemove", () => marquer(i));
      ligne.addEventListener("click", () => choisir(c));
      ligne.olContact = c;
      return ligne;
    }));
    marquer(0);
    placer();
  };
  const surTouche = event => {
    if (!demande || !["open", "showing"].includes(panneau.state) || event.isComposing) {
      return;
    }
    const pas = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (pas) {
      marquer(choisi + pas);
    } else if (event.key == "Enter" || event.key == "Tab") {
      choisir(boite.children[choisi].olContact);
    } else if (event.key == "Escape") {
      ignoree = demande;
      fermer();
    } else {
      if (/^(Arrow|Home|End|Page)/.test(event.key)) {
        fermer(); // le curseur s'en va
      }
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
  const surCarnet = () => (contacts = null); // une fiche a pu changer : relire au retour dans la fenêtre
  page.addEventListener("input", surSaisie);
  page.addEventListener("keydown", surTouche, true);
  page.addEventListener("mousedown", fermer);
  page.addEventListener("scroll", fermer, true);
  win.addEventListener("activate", surCarnet);
  return () => {
    page.removeEventListener("input", surSaisie);
    page.removeEventListener("keydown", surTouche, true);
    page.removeEventListener("mousedown", fermer);
    page.removeEventListener("scroll", fermer, true);
    win.removeEventListener("activate", surCarnet);
    panneau.remove();
  };
}
