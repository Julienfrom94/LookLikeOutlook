/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Couleurs générales de Thunderbird, en clair et en sombre (le reste est dans outlook.css).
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
  sidebar_highlight: "#deecf9",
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
const PREF_THEME = "extensions.activeThemeID";
const SIGNAL_THEME = "lightweight-theme-styling-update";

function poserTheme(extension) {
  const { LightweightThemeManager } = ChromeUtils.importESModule("resource://gre/modules/LightweightThemeManager.sys.mjs");
  const details = (colors, mode) => ({ colors, properties: { color_scheme: mode, content_color_scheme: mode } });
  const clair = details(THEME_CLAIR, "light");
  const sombre = details(THEME_SOMBRE, "dark");
  let avant = LightweightThemeManager.themeData; // le thème à rendre quand l'extension s'arrête
  let arrete = false;
  let enCours = false;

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
  appliquer();

  return () => {
    arrete = true;
    Services.obs.removeObserver(observateur, SIGNAL_THEME);
    Services.prefs.removeObserver(PREF_THEME, observateur);
    envoyer(avant?.theme && avant.theme.id != extension.id ? avant : { theme: null });
  };
}
