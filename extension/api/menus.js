/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Barre de menus (Fichier, Édition…) de Windows et Linux, dans le bandeau, à droite de la recherche.
 * Thunderbird décide quand elle est visible ; ici, on choisit seulement comment la placer, avec l'attribut « ol-menus » :
 *   « bandeau » : à droite de la recherche, qui rétrécit ;
 *   « dessus » : fenêtre étroite et menus appelés au clavier, ils couvrent la recherche le temps de servir ;
 *   « etroit » : fenêtre étroite et barre toujours affichée, elle attend qu'on l'appelle (le bouton ≡ reste là). */

/* global Services */

// Ce que le bandeau contient d'autre : le titre, l'aide, le bouton ≡, les boutons de la fenêtre et les marges.
var AUTOUR_MENUS = 500;
var RECHERCHE_MIN = 200;

/** Rend de quoi montrer la barre sans l'activer (touches du ruban) et savoir si elle sert en ce moment. */
function creerBarreMenus(win, { annuler }) {
  const doc = win.document;
  const barre = doc.getElementById("toolbar-menubar");
  const menus = doc.getElementById("mail-menubar");
  if (Services.appinfo.OS == "Darwin" || !barre || !menus) {
    return { montrer() {}, cacher() {}, sert: () => false };
  }
  const racine = doc.documentElement;
  let sert = false; // un menu est ouvert, ou le clavier est dans la barre
  let appelee = false; // montrée avec les lettres du ruban

  const placer = () => {
    const cachee = barre.hasAttribute("autohide") && barre.getAttribute("inactive") == "true";
    const largeur = Math.ceil(menus.getBoundingClientRect().width);
    if (cachee || !largeur) {
      racine.removeAttribute("ol-menus");
      return;
    }
    racine.style.setProperty("--ol-menus", `${largeur}px`);
    const tient = win.innerWidth - AUTOUR_MENUS - largeur >= RECHERCHE_MIN;
    racine.setAttribute("ol-menus", tient ? "bandeau" : sert || appelee ? "dessus" : "etroit");
  };
  const surActive = () => {
    sert = true;
    placer();
  };
  const surInactive = () => {
    sert = appelee = false;
    placer();
  };
  barre.addEventListener("DOMMenuBarActive", surActive);
  barre.addEventListener("DOMMenuBarInactive", surInactive);
  win.addEventListener("resize", placer);
  const attributs = new win.MutationObserver(placer);
  attributs.observe(barre, { attributes: true, attributeFilter: ["autohide", "inactive"] });
  const taille = new win.ResizeObserver(placer); // premier affichage, police, langue
  taille.observe(menus);
  placer();

  annuler.push(() => {
    barre.removeEventListener("DOMMenuBarActive", surActive);
    barre.removeEventListener("DOMMenuBarInactive", surInactive);
    win.removeEventListener("resize", placer);
    attributs.disconnect();
    taille.disconnect();
    racine.removeAttribute("ol-menus");
    racine.style.removeProperty("--ol-menus");
  });

  return {
    sert: () => sert,
    montrer() {
      appelee = true;
      barre.removeAttribute("inactive");
      placer();
    },
    /** Un clic dans la barre la garde : Thunderbird la cachera après le menu. */
    cacher(event) {
      if (!appelee || (event?.type == "mousedown" && barre.contains(event.target))) {
        return;
      }
      appelee = false;
      if (!sert && barre.hasAttribute("autohide")) {
        barre.setAttribute("inactive", "true");
      }
      placer();
    },
  };
}
