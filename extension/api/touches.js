/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Touches du ruban : Alt seul montre une lettre sur chaque onglet, puis sur chaque bouton, comme dans Outlook.
 * Sur Mac, la touche Option sert aussi à écrire : la fonction y est éteinte au départ. */

/* global Services */

var PREF_TOUCHES = "extensions.modernribbon.touches";
var touchesActives = () => Services.prefs.getBoolPref(PREF_TOUCHES, Services.appinfo.OS != "Darwin");

/**
 * Une touche par élément : d'abord une lettre de son nom, puis n'importe quelle lettre libre, puis « 0 » et une lettre.
 * Calculé sur tous les éléments, visibles ou non : la touche d'un bouton ne change pas avec la largeur de la fenêtre.
 */
function attribuerTouches(elements) {
  const libres = new Set("ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789");
  const doubles = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ123456789"].map(x => `0${x}`);
  const nom = e => e.getAttribute("title") || e.getAttribute("tooltiptext") || e.getAttribute("aria-label") || e.getAttribute("label") || e.textContent;
  const touches = new Map();
  const attente = [];
  for (const e of elements) {
    const lettres = (nom(e) ?? "").normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
    const initiales = lettres.split(/[^\p{L}\p{N}]+/u).map(m => m[0] ?? "");
    const touche = [...initiales, ...lettres].find(x => /^[A-Z]$/.test(x) && libres.has(x));
    touche ? (touches.set(e, touche), libres.delete(touche)) : attente.push(e);
  }
  for (const e of attente) {
    const [touche] = libres;
    touches.set(e, touche ?? doubles.shift());
    libres.delete(touche);
  }
  return touches;
}

/** « onglets » et « contenu » donnent les éléments au moment voulu ; sans onglet visible, on va droit au contenu. */
function creerTouches(win, { annuler, onglets = () => [], contenu, ouvert = () => true, menus }) {
  const doc = win.document;
  const visible = e => e.getClientRects().length > 0 && win.getComputedStyle(e).visibility != "hidden";
  const eteint = e => e.disabled === true || e.hasAttribute("disabled");
  let voile = null;
  let montrees = new Map(); // touche → élément
  let niveau = 0;
  let debut = "";
  let seul = 0; // moment où Alt a été enfoncé, sans rien d'autre depuis

  const fermer = event => {
    voile && menus?.cacher(event);
    voile?.remove();
    voile = null;
    montrees.clear();
    debut = "";
  };
  const montrer = n => {
    fermer();
    niveau = n;
    const elements = n ? contenu() : onglets();
    voile = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
    voile.id = "ol-touches";
    for (const [e, touche] of attribuerTouches(elements)) {
      if (!visible(e) || eteint(e)) {
        continue;
      }
      const q = e.getBoundingClientRect();
      if (q.left < 0 || q.right > win.innerWidth + 1) {
        continue;
      }
      const b = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
      b.textContent = touche;
      b.style.left = `${Math.round(q.left + q.width / 2)}px`;
      b.style.top = `${Math.round(q.bottom - (q.height > 40 ? 12 : 6))}px`;
      voile.append(b);
      montrees.set(touche, e);
    }
    (doc.body ?? doc.documentElement).append(voile);
    montrees.size ? menus?.montrer() : fermer();
  };
  const ongletsVisibles = () => onglets().filter(visible).length > 1;
  const agir = e => {
    if (!niveau) {
      // Un clic sur l'onglet déjà ouvert refermerait le ruban.
      if (e.getAttribute("aria-selected") != "true" || !contenu().some(visible)) {
        e.click();
      }
      win.setTimeout(() => montrer(1), 0);
      return;
    }
    fermer();
    if (e.localName == "menulist" || e.getAttribute("type") == "menu") {
      e.focus();
      e.open = true;
    } else if (e.localName == "select") {
      e.focus();
    } else {
      e.click();
      if (e.classList.contains("ol-ruban-resume")) {
        win.setTimeout(() => doc.querySelector("#ol-ruban-volet .ol-b:not(:disabled)")?.focus(), 150);
      }
    }
  };
  const avaler = event => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  const surEnfonce = event => {
    if (event.key == "Alt" && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      seul ||= event.repeat ? 0 : Date.now();
      return;
    }
    seul = 0;
    if (!voile) {
      return;
    }
    if (event.key == "Escape") {
      avaler(event);
      niveau && ongletsVisibles() ? montrer(0) : fermer();
      return;
    }
    // Un clavier russe ou chinois : la lettre gravée au même endroit sur un clavier latin.
    const lettre = /^[a-z0-9]$/i.test(event.key) ? event.key.toUpperCase() : event.code.match(/^(?:Key|Digit)(.)$/)?.[1];
    if (!lettre || event.ctrlKey || event.metaKey || event.altKey) { // Alt+F ouvre le menu Fichier
      fermer();
      return;
    }
    avaler(event);
    debut += lettre;
    const e = montrees.get(debut);
    if (e) {
      agir(e);
    } else if (![...montrees.keys()].some(x => x.startsWith(debut))) {
      debut = "";
    } else {
      [...voile.children].forEach(b => (b.hidden = !b.textContent.startsWith(debut)));
    }
  };
  const surRelache = event => {
    if (event.key != "Alt") {
      return;
    }
    const bref = seul && Date.now() - seul < 800;
    seul = 0;
    if (voile) {
      avaler(event);
      fermer();
    } else if (bref && touchesActives() && ouvert() && !doc.querySelector("dialog[open]")) {
      avaler(event); // sinon Windows et Linux iraient dans la barre de menus : on la montre, sans y entrer (F10 le fait toujours)
      montrer(ongletsVisibles() ? 0 : 1);
    }
  };
  const ailleurs = event => {
    seul = 0;
    fermer(event);
  };
  win.addEventListener("keydown", surEnfonce, true);
  win.addEventListener("keyup", surRelache, true);
  win.addEventListener("mousedown", ailleurs, true);
  win.addEventListener("resize", fermer);
  win.addEventListener("deactivate", ailleurs);
  annuler.push(() => {
    win.removeEventListener("keydown", surEnfonce, true);
    win.removeEventListener("keyup", surRelache, true);
    win.removeEventListener("mousedown", ailleurs, true);
    win.removeEventListener("resize", fermer);
    win.removeEventListener("deactivate", ailleurs);
    fermer();
  });
}
