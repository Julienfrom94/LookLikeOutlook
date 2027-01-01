/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Thèmes de couleur au choix, en clair et en sombre. « outlook » reprend celles d'outlook.css, qui servent quand rien n'est choisi.
 * « perso » : la palette de la personne, un thème de départ et les éléments qu'elle a changés (couleurs.js).
 * Chaque palette remplace les variables --ol-… du même nom ; theme.js en tire aussi les couleurs générales de Thunderbird.
 * Textes : contraste d'au moins 4,5 sur tous les fonds de la palette (essais/contraste.js). */

/* global Services */

var PALETTES = {
  clair: {
    outlook: {
      cadre: "#ebebeb", fond: "#f3f3f3", papier: "#ffffff", encre: "#242424", gris: "#616161", icone: "#5c5c5c",
      trait: "#e6e6e6", bord: "#d1d1d1", "bord-fort": "#8a8a8a", eteint: "#a6a6a6", survol: "#f5f5f5", "survol-fond": "#e6e6e6",
      cadre2: "#ebebeb", weekend: "#f8f8f8", bleu: "#0f6cbd", "bleu-fonce": "#115ea3", "bleu-clair": "#e3effb", "bleu-pale": "#ebf3fc",
      bouton: "#0f6cbd", "bouton-fonce": "#115ea3", "sur-bleu": "#ffffff", rouge: "#c4314b", violet: "#8a3ab9", ambre: "#b8710f",
      azur: "#2a6cb0", vert: "#107c41", suivi: "#fffadb", selection: "#0f6cbd",
    },
    // Gris-bleu doux : les volets se détachent mieux les uns des autres.
    brume: {
      cadre: "#dde1e6", fond: "#e9ecf0", papier: "#fafbfc", encre: "#1b1f24", gris: "#535a63", icone: "#4a515a",
      trait: "#d5dae0", bord: "#bcc3cb", "bord-fort": "#7b838d", eteint: "#969da6",
      survol: "#eff2f5", "survol-fond": "#dde2e8", cadre2: "#dde1e6", weekend: "#f1f3f6",
      bleu: "#0f5ea8", "bleu-fonce": "#0c4c89", "bleu-clair": "#d3e5f7", "bleu-pale": "#e4eef8",
      bouton: "#0f5ea8", "bouton-fonce": "#0c4c89", "sur-bleu": "#ffffff", selection: "#0f5ea8",
      rouge: "#b82a44", violet: "#7c32a8", ambre: "#8f5508", azur: "#2563a3", vert: "#0e6e39", suivi: "#fdf5cf",
    },
    // Blanc cassé chaud, comme du papier.
    sable: {
      cadre: "#e6e0d6", fond: "#efeae1", papier: "#fcfaf5", encre: "#28241e", gris: "#5f574c", icone: "#575045",
      trait: "#ddd6ca", bord: "#c8bfb0", "bord-fort": "#8a8070", eteint: "#a39a8b",
      survol: "#f5f1e9", "survol-fond": "#e4ddd1", cadre2: "#e6e0d6", weekend: "#f5f1e9",
      bleu: "#0f5ea8", "bleu-fonce": "#0c4c89", "bleu-clair": "#d9e6f0", "bleu-pale": "#e9eff2",
      bouton: "#0f5ea8", "bouton-fonce": "#0c4c89", "sur-bleu": "#ffffff", selection: "#0f5ea8",
      rouge: "#b82a44", violet: "#7c32a8", ambre: "#8f5508", azur: "#2563a3", vert: "#0e6e39", suivi: "#fbf0c4",
    },
  },
  sombre: {
    outlook: {
      cadre: "#141414", fond: "#1f1f1f", papier: "#292929", encre: "#f0f0f0", gris: "#adadad", icone: "#d6d6d6",
      trait: "#3d3d3d", bord: "#5c5c5c", "bord-fort": "#8a8a8a", eteint: "#7a7a7a", survol: "#363636", "survol-fond": "#333333",
      cadre2: "#3d3d3d", weekend: "#242424", bleu: "#62abf5", "bleu-fonce": "#96c6fa", "bleu-clair": "#0c3b5e", "bleu-pale": "#082338",
      bouton: "#115ea3", "bouton-fonce": "#0f6cbd", "sur-bleu": "#10253a", rouge: "#ee7d8d", violet: "#c79ae0", ambre: "#eab35c",
      azur: "#7fb7ee", vert: "#5fc48a", suivi: "#3b3720", selection: "#0f6cbd",
    },
    // D'après Dracula (draculatheme.com). Son gris-bleu et sa sélection sont ajustés pour que les textes restent lisibles.
    dracula: {
      cadre: "#191a21", fond: "#21222c", papier: "#282a36", encre: "#f8f8f2", gris: "#b0b8d8", icone: "#d5d8e8",
      trait: "#3a3c4e", bord: "#565a75", "bord-fort": "#7c82a6", eteint: "#6f7698",
      survol: "#313341", "survol-fond": "#2e303e", cadre2: "#3a3c4e", weekend: "#242631",
      bleu: "#bd93f9", "bleu-fonce": "#d0b0ff", "bleu-clair": "#3a3955", "bleu-pale": "#343746",
      bouton: "#7550b8", "bouton-fonce": "#8660cc", "sur-bleu": "#21222c", selection: "#7550b8",
      rouge: "#ff8585", violet: "#ff79c6", ambre: "#ffb86c", azur: "#8be9fd", vert: "#50fa7b", suivi: "#3d3b2f",
    },
    // D'après Nord (nordtheme.com), avec des accents un peu éclaircis.
    nord: {
      cadre: "#242933", fond: "#2b313c", papier: "#343b49", encre: "#eceff4", gris: "#bcc6d8", icone: "#d8dee9",
      trait: "#434c5e", bord: "#5b677f", "bord-fort": "#8592aa", eteint: "#7a869d",
      survol: "#3e4656", "survol-fond": "#3a4251", cadre2: "#434c5e", weekend: "#303642",
      bleu: "#8fc7d7", "bleu-fonce": "#b0dbe6", "bleu-clair": "#384a62", "bleu-pale": "#3a4558",
      bouton: "#4a6a94", "bouton-fonce": "#5476a2", "sur-bleu": "#242933", selection: "#4a6a94",
      rouge: "#f0a8af", violet: "#d9b6d4", ambre: "#ebcb8b", azur: "#a3c4e6", vert: "#a8c492", suivi: "#45432f",
    },
  },
};

var PREFS_PALETTES = {
  clair: { theme: "extensions.modernribbon.themeClair", perso: "extensions.modernribbon.paletteClair" },
  sombre: { theme: "extensions.modernribbon.themeSombre", perso: "extensions.modernribbon.paletteSombre" },
};
const MODES_COULEUR = ["clair", "sombre"];
const HEXA = /^#[0-9a-f]{6}$/;

// ---- Calculs sur les couleurs (« #rrggbb »)
const composantes = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const melanger = (a, b, part) => {
  const fin = composantes(b);
  return "#" + composantes(a).map((x, i) => Math.round(x + (fin[i] - x) * part).toString(16).padStart(2, "0")).join("");
};
const clarte = c =>
  composantes(c)
    .map(x => x / 255)
    .map(x => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4))
    .reduce((somme, x, i) => somme + x * [0.2126, 0.7152, 0.0722][i], 0);
var contraste = (a, b) => {
  const [fort, faible] = [clarte(a), clarte(b)].sort((x, y) => y - x);
  return (fort + 0.05) / (faible + 0.05);
};
/** Blanc ou presque noir, selon ce qui se lit sur ce fond ; le blanc d'abord. */
const lisibleSur = fond => (contraste("#ffffff", fond) >= 4.5 || contraste("#ffffff", fond) > contraste("#1b1b1b", fond) ? "#ffffff" : "#1b1b1b");

// Ce qui découle des éléments proposés : recalculé seulement si l'un d'eux a changé.
const DERIVEES = [
  ["survol-fond", ["fond", "encre"], p => melanger(p.fond, p.encre, 0.07)],
  ["cadre2", ["papier", "encre"], p => melanger(p.papier, p.encre, 0.09)],
  ["trait", ["papier", "bord"], p => melanger(p.papier, p.bord, 0.6)],
  ["bord-fort", ["bord", "encre"], p => melanger(p.bord, p.encre, 0.4)],
  ["eteint", ["gris", "papier"], p => melanger(p.gris, p.papier, 0.45)],
  ["weekend", ["papier", "fond"], p => melanger(p.papier, p.fond, 0.5)],
  ["bleu-fonce", ["bleu", "encre"], p => melanger(p.bleu, p.encre, 0.25)],
  ["azur", ["bleu"], p => p.bleu],
  ["sur-bleu", ["bleu"], p => lisibleSur(p.bleu)],
  ["bleu-pale", ["bleu-clair", "papier"], p => melanger(p["bleu-clair"], p.papier, 0.5)],
  ["bouton-fonce", ["bouton"], p => melanger(p.bouton, p["sur-bouton"] == "#ffffff" ? "#000000" : "#ffffff", 0.15)],
  ["selection", ["bouton"], p => p.bouton],
];
function completerPalette(base, couleurs) {
  const p = { ...base, ...couleurs };
  p["sur-bouton"] = lisibleSur(p.bouton);
  for (const [nom, sources, calcul] of DERIVEES) {
    if (sources.some(n => n in couleurs)) {
      p[nom] = calcul(p);
    }
  }
  return p;
}

// ---- Choix de la personne
/** { base, couleurs } : le thème de départ et les éléments changés. null si la personne n'en a pas fait. */
var lirePerso = mode => {
  try {
    const { base, couleurs } = JSON.parse(Services.prefs.getStringPref(PREFS_PALETTES[mode].perso));
    const connues = PALETTES[mode].outlook;
    return {
      base: Object.hasOwn(PALETTES[mode], base) ? base : "outlook",
      couleurs: Object.fromEntries(Object.entries(couleurs).filter(([n, c]) => Object.hasOwn(connues, n) && HEXA.test(c))),
    };
  } catch (e) {
    return null;
  }
};
var ecrirePerso = (mode, perso) => Services.prefs.setStringPref(PREFS_PALETTES[mode].perso, JSON.stringify(perso));
/** Le thème choisi pour « clair » ou « sombre » ; un nom inconnu vaut « outlook ». */
var themeChoisi = mode => {
  const nom = Services.prefs.getStringPref(PREFS_PALETTES[mode].theme, "outlook");
  return Object.hasOwn(PALETTES[mode], nom) || (nom == "perso" && lirePerso(mode)) ? nom : "outlook";
};
var palettePerso = mode => {
  const perso = lirePerso(mode);
  return perso && completerPalette(PALETTES[mode][perso.base], perso.couleurs);
};
/** Les couleurs à poser par-dessus celles d'outlook.css ; null quand il n'y a rien à changer. */
var paletteChoisie = mode => {
  const nom = themeChoisi(mode);
  return nom == "outlook" ? null : nom == "perso" ? palettePerso(mode) : PALETTES[mode][nom];
};
/** Fond et texte des mails. Un fond trop foncé en clair, ou trop clair en sombre, cacherait le texte de bien des mails : on garde alors celui d'origine. */
var couleursMails = mode => {
  const p = paletteChoisie(mode);
  return p && (mode == "clair" ? clarte(p.papier) > 0.6 : clarte(p.papier) < 0.12) && contraste(p.encre, p.papier) >= 4.5 ? p : null;
};

// ---- Dans les fenêtres
/** Une seule feuille pour toutes les palettes : changer de thème ne change que l'attribut de chaque fenêtre, sans la recharger.
 *  « perso » lit ses couleurs dans des variables posées sur la fenêtre, pour suivre le sélecteur de couleur en direct. */
var FEUILLE_PALETTES =
  "data:text/css," +
  encodeURIComponent(
    MODES_COULEUR.map(mode => {
      const { outlook, ...themes } = PALETTES[mode];
      themes.perso = Object.fromEntries([...Object.keys(outlook), "sur-bouton"].map(n => [n, `var(--ol-${mode}-${n})`]));
      const regles = Object.entries(themes).map(([nom, p]) => `:root[ol-${mode}="${nom}"] { ${Object.entries(p).map(([n, c]) => `--ol-${n}: ${c};`).join(" ")} }`);
      return `@media (prefers-color-scheme: ${mode == "clair" ? "light" : "dark"}) { ${regles.join("\n")} }`;
    }).join("\n")
  );

function demarquerFenetre(win) {
  const racine = win.document.documentElement;
  for (const mode of MODES_COULEUR) {
    racine?.removeAttribute(`ol-${mode}`);
    [...Object.keys(PALETTES[mode].outlook), "sur-bouton"].forEach(n => racine?.style.removeProperty(`--ol-${mode}-${n}`));
  }
}
/** Marque une fenêtre avec les thèmes choisis ; « outlook » ne laisse aucune marque. */
function marquerFenetre(win) {
  const racine = win.document.documentElement;
  for (const mode of MODES_COULEUR) {
    const nom = themeChoisi(mode);
    if (nom == "perso") {
      Object.entries(palettePerso(mode)).forEach(([n, c]) => racine.style.setProperty(`--ol-${mode}-${n}`, c));
    }
    nom == "outlook" ? racine.removeAttribute(`ol-${mode}`) : racine.setAttribute(`ol-${mode}`, nom);
  }
}
