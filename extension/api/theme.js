/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Couleurs générales de Thunderbird, en clair et en sombre (le reste est dans outlook.css, les autres thèmes dans palettes.js).
 * Avec le thème « Système », Thunderbird passe lui-même de l'un à l'autre avec l'ordinateur ;
 * les thèmes « Clair » et « Sombre » de Thunderbird imposent le leur. */

const THEME_CLAIR = {
  frame: "#ebebeb",
  frame_inactive: "#ebebeb",
  tab_background_text: "#242424",
  tab_selected: "#ffffff",
  tab_text: "#242424",
  tab_line: "#0f6cbd",
  toolbar: "#f3f3f3",
  toolbar_text: "#242424",
  icons: "#424242",
  toolbar_field: "#ffffff",
  toolbar_field_text: "#242424",
  toolbar_field_border: "#d1d1d1",
  toolbar_field_focus: "#ffffff",
  toolbar_field_border_focus: "#0f6cbd",
  toolbar_bottom_separator: "#f3f3f3",
  popup: "#ffffff",
  popup_text: "#242424",
  popup_border: "#d1d1d1",
  popup_highlight: "#ebf3fc",
  popup_highlight_text: "#242424",
  sidebar: "#f3f3f3",
  sidebar_text: "#242424",
  sidebar_border: "#e0e0e0",
  sidebar_highlight: "#e3effb",
  sidebar_highlight_text: "#242424",
  button_background_hover: "#e6e6e6",
  button_background_active: "#d6d6d6",
};
const THEME_SOMBRE = {
  frame: "#141414",
  frame_inactive: "#141414",
  tab_background_text: "#f0f0f0",
  tab_selected: "#292929",
  tab_text: "#f0f0f0",
  tab_line: "#62abf5",
  toolbar: "#1f1f1f",
  toolbar_text: "#f0f0f0",
  icons: "#d6d6d6",
  toolbar_field: "#292929",
  toolbar_field_text: "#f0f0f0",
  toolbar_field_border: "#5c5c5c",
  toolbar_field_focus: "#292929",
  toolbar_field_border_focus: "#62abf5",
  toolbar_bottom_separator: "#1f1f1f",
  popup: "#292929",
  popup_text: "#f0f0f0",
  popup_border: "#5c5c5c",
  popup_highlight: "#0c3b5e",
  popup_highlight_text: "#f0f0f0",
  sidebar: "#1f1f1f",
  sidebar_text: "#f0f0f0",
  sidebar_border: "#3d3d3d",
  sidebar_highlight: "#0c3b5e",
  sidebar_highlight_text: "#f0f0f0",
  button_background_hover: "#363636",
  button_background_active: "#474747",
};
/** Les mêmes couleurs, tirées d'une palette de palettes.js. */
const themeDepuis = (p, base) =>
  p
    ? {
        frame: p.cadre, frame_inactive: p.cadre, tab_background_text: p.encre, tab_selected: p.papier, tab_text: p.encre, tab_line: p.bleu,
        toolbar: p.fond, toolbar_text: p.encre, icons: p.icone, toolbar_bottom_separator: p.fond,
        toolbar_field: p.papier, toolbar_field_text: p.encre, toolbar_field_border: p.bord, toolbar_field_focus: p.papier, toolbar_field_border_focus: p.bleu,
        popup: p.papier, popup_text: p.encre, popup_border: p.bord, popup_highlight: p["bleu-clair"], popup_highlight_text: p.encre,
        sidebar: p.fond, sidebar_text: p.encre, sidebar_border: p.trait, sidebar_highlight: p["bleu-clair"], sidebar_highlight_text: p.encre,
        button_background_hover: p["survol-fond"], button_background_active: p.trait,
      }
    : base;
const PREF_THEME = "extensions.activeThemeID";
const PREF_MODE = "ui.systemUsesDarkTheme"; // le choix de Thunderbird dans Modules complémentaires et thèmes : 0 clair, 1 sombre, absent : comme l'ordinateur
const THEME_SYSTEME = "default-theme@mozilla.org";
const SIGNAL_THEME = "lightweight-theme-styling-update";

// Un seul réglage pour Thunderbird et pour le panneau Couleurs : « clair », « sombre » ou « auto » (comme l'ordinateur).
/** Les thèmes « Clair » et « Sombre » de Thunderbird imposent leur mode, quel que soit PREF_MODE. */
const themeImpose = () => /compact-(dark|light)/.exec(Services.prefs.getStringPref(PREF_THEME, ""))?.[1];
var lireMode = () => {
  const impose = themeImpose();
  return impose ? (impose == "dark" ? "sombre" : "clair") : (["clair", "sombre"][Services.prefs.getIntPref(PREF_MODE, -1)] ?? "auto");
};
let activation = Promise.resolve(); // l'une après l'autre : la dernière demandée l'emporte
const activerTheme = id => {
  const { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
  activation = activation.then(async () => (await AddonManager.getAddonByID(id))?.enable()).catch(console.error);
};
var ecrireMode = mode => {
  mode == "auto" ? Services.prefs.clearUserPref(PREF_MODE) : Services.prefs.setIntPref(PREF_MODE, mode == "sombre" ? 1 : 0);
  if (themeImpose()) {
    activerTheme(THEME_SYSTEME); // sinon ce thème garderait son propre mode
  }
};
/** Note le mode actuel ; la fonction rendue le remet. */
var retenirMode = () => {
  const valeur = Services.prefs.getIntPref(PREF_MODE, -1);
  const theme = themeImpose() && Services.prefs.getStringPref(PREF_THEME);
  return () => {
    valeur == -1 ? Services.prefs.clearUserPref(PREF_MODE) : Services.prefs.setIntPref(PREF_MODE, valeur);
    if (theme) {
      activerTheme(theme);
    }
  };
};

/** « auChangement » est appelé quand la personne choisit d'autres couleurs. */
function poserTheme(extension, auChangement) {
  const { LightweightThemeManager } = ChromeUtils.importESModule("resource://gre/modules/LightweightThemeManager.sys.mjs");
  const details = (colors, mode) => ({ colors, properties: { color_scheme: mode, content_color_scheme: mode } });
  let avant = LightweightThemeManager.themeData; // le thème à rendre quand l'extension s'arrête
  let arrete = false;
  let enCours = false;
  let prevu = false;

  const envoyer = donnees => {
    enCours = true;
    try {
      LightweightThemeManager.fallbackThemeData = donnees.theme ? donnees : null;
      Services.obs.notifyObservers(donnees, SIGNAL_THEME);
    } finally {
      enCours = false;
    }
  };
  const appliquer = () => {
    if (arrete) {
      return;
    }
    const clair = details(themeDepuis(paletteChoisie("clair"), THEME_CLAIR), "light");
    const sombre = details(themeDepuis(paletteChoisie("sombre"), THEME_SOMBRE), "dark");
    const choisi = Services.prefs.getStringPref(PREF_THEME, "");
    const paire = choisi.includes("compact-dark") ? [sombre] : choisi.includes("compact-light") ? [clair] : [clair, sombre];
    envoyer(LightweightThemeManager.themeDataFrom(paire[0], paire[1], null, extension.baseURI, extension.id, extension.version, extension.logger));
  };
  // Un autre thème vient de s'installer par-dessus : on remet nos couleurs, dans le mode qu'il demande.
  const observateur = {
    observe(sujet, signal) {
      if (enCours) {
        return;
      }
      if (signal == SIGNAL_THEME) {
        avant = LightweightThemeManager.themeData;
      }
      Services.tm.dispatchToMainThread(appliquer);
    },
  };
  Services.obs.addObserver(observateur, SIGNAL_THEME);
  Services.prefs.addObserver(PREF_THEME, observateur);
  // Le sélecteur de couleur envoie des dizaines de valeurs par seconde : une seule mise à jour à la fois.
  const surPalette = () => {
    if (prevu) {
      return;
    }
    prevu = true;
    Services.tm.dispatchToMainThread(() => {
      prevu = false;
      if (!arrete) {
        appliquer();
        auChangement();
      }
    });
  };
  const suivies = MODES_COULEUR.flatMap(mode => Object.values(PREFS_PALETTES[mode]));
  suivies.forEach(n => Services.prefs.addObserver(n, surPalette));
  appliquer();

  return () => {
    arrete = true;
    Services.obs.removeObserver(observateur, SIGNAL_THEME);
    Services.prefs.removeObserver(PREF_THEME, observateur);
    suivies.forEach(n => Services.prefs.removeObserver(n, surPalette));
    envoyer(avant?.theme && avant.theme.id != extension.id ? avant : { theme: null });
  };
}
