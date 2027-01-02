/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Choix des couleurs : un panneau posé sur Thunderbird, qui change de couleurs à chaque geste. Thèmes prêts à l'emploi,
 * ou palette personnelle, élément par élément. Le clair et le sombre se règlent à part.
 * Clair, sombre ou automatique : c'est le réglage de Thunderbird lui-même (theme.js), pour que les deux disent toujours la même chose.
 * Palettes et calculs : palettes.js. Styles : ajouts.css. */

/* global Services */

const PREF_AIDE_COULEURS = "extensions.modernribbon.aideCouleurs"; // true : l'aide de la première fois a été vue
const NOMS_THEMES = { outlook: "Outlook", brume: "themeMist", sable: "themeSand", dracula: "Dracula", nord: "Nord", perso: "colMine" };
// Les éléments proposés ; le reste en découle (DERIVEES, palettes.js).
const ELEMENTS = [
  ["colBack", [["cadre", "colFrame"], ["fond", "colPanes"], ["papier", "colPaper"], ["bleu-clair", "colSelected"], ["survol", "colHover"], ["suivi", "colFlagged"]]],
  ["colText", [["encre", "colInk"], ["gris", "colGrey"], ["icone", "colIcons"], ["bord", "colLines"]]],
  ["colAccent", [["bleu", "colMain"], ["bouton", "colButton"], ["violet", "colViolet"], ["vert", "colGreen"], ["rouge", "colRed"], ["ambre", "colAmber"]]],
];
const TEXTES_A_LIRE = ["encre", "gris", "bleu"];
const FONDS_A_LIRE = ["cadre", "fond", "papier", "bleu-clair", "survol", "suivi"];

/** Un halo bref : ouvert depuis la page de l'extension, le panneau arrive loin de l'endroit du clic. */
function signaler(panneau) {
  panneau.removeAttribute("ol-signale");
  panneau.getBoundingClientRect(); // sans cette lecture, l'animation ne repartirait pas
  panneau.setAttribute("ol-signale", "");
}

function ouvrirCouleurs(win, t) {
  const deja = win.document.getElementById("ol-couleurs");
  if (deja) {
    signaler(deja);
    deja.querySelector("input:checked").focus();
    return;
  }
  const { d, creer } = ouvrirDialogue(win, "ol-couleurs", t("optColors"));
  const nomTheme = nom => (/^(theme|col)[A-Z]/.test(NOMS_THEMES[nom]) ? t(NOMS_THEMES[nom]) : NOMS_THEMES[nom]);
  const nomElement = Object.fromEntries(ELEMENTS.flatMap(([, lignes]) => lignes).map(([n, cle]) => [n, t(cle)]));
  const suivies = MODES_COULEUR.flatMap(m => Object.values(PREFS_PALETTES[m]));
  const avant = suivies.map(n => [n, Services.prefs.getStringPref(n, null)]);
  const remettreMode = retenirMode();
  const sombre = win.matchMedia("(prefers-color-scheme: dark)");
  let mode = sombre.matches ? "sombre" : "clair"; // le mode affiché : c'est lui qu'on règle

  const radios = (classe, groupe, options, agir) => {
    const f = creer("div", classe);
    f.setAttribute("role", "radiogroup");
    for (const [valeur, texte, actuel, image] of options) {
      const l = creer("label");
      const r = creer("input");
      r.type = "radio";
      r.name = `ol-couleurs-${groupe}`;
      r.value = valeur;
      r.checked = actuel;
      r.addEventListener("change", () => agir(valeur));
      l.append(r, ...(image ? [image] : []), creer("span", "", texte));
      f.append(l);
    }
    return f;
  };
  const apercu = palette => {
    const image = creer("span", "ol-co-apercu");
    image.append(...Array.from({ length: 4 }, () => creer("i")));
    colorer(image, palette);
    return image;
  };
  const colorer = (image, palette) => ["cadre", "fond", "papier", "bleu", "bleu-clair", "encre", "gris"].forEach(n => image.style.setProperty(`--a-${n}`, palette[n]));

  const corps = creer("div", "ol-co-corps");
  const choixTheme = creer("div");
  const detail = creer("div", "ol-co-detail");
  const alerte = creer("p", "ol-co-alerte");
  alerte.setAttribute("role", "status");

  const choisirTheme = nom => {
    if (nom == "perso" && !lirePerso(mode)) {
      ecrirePerso(mode, { base: themeChoisi(mode), couleurs: {} });
    }
    Services.prefs.setStringPref(PREFS_PALETTES[mode].theme, nom);
    remplirDetail();
  };
  const remplirThemes = () => {
    const actuel = themeChoisi(mode);
    const themes = { ...PALETTES[mode], perso: palettePerso(mode) ?? PALETTES[mode][actuel] };
    choixTheme.replaceChildren(radios("ol-co-themes", "theme", Object.entries(themes).map(([nom, p]) => [nom, nomTheme(nom), nom == actuel, apercu(p)]), choisirTheme));
  };

  /** Les couples texte et fond trop proches, dits avec les mots du panneau. */
  const avertir = () => {
    const p = themeChoisi(mode) == "perso" ? palettePerso(mode) : null;
    const durs = p ? TEXTES_A_LIRE.flatMap(a => FONDS_A_LIRE.map(b => [contraste(p[a], p[b]), a, b])).filter(([c]) => c < 4.5).sort((x, y) => x[0] - y[0]) : [];
    alerte.hidden = !durs.length;
    // Ce panneau, lui, reste lisible : c'est ici qu'on corrige.
    for (const n of ["encre", "gris"]) {
      p && contraste(p[n], p.papier) < 4.5 ? d.style.setProperty(`--ol-${n}`, lisibleSur(p.papier)) : d.style.removeProperty(`--ol-${n}`);
    }
    const phrase = durs.length ? t("colHard", durs.slice(0, 2).map(([, a, b]) => t("colOn", nomElement[a], nomElement[b])).join(", ")) : "";
    if (alerte.textContent != phrase) {
      alerte.textContent = phrase;
    }
  };

  const remplirDetail = () => {
    detail.replaceChildren();
    detail.hidden = themeChoisi(mode) != "perso";
    avertir();
    if (detail.hidden) {
      return;
    }
    const perso = lirePerso(mode);
    const base = creer("select");
    for (const nom of Object.keys(PALETTES[mode])) {
      const o = creer("option", "", nomTheme(nom));
      o.value = nom;
      base.append(o);
    }
    base.value = perso.base;
    base.addEventListener("change", () => {
      perso.base = base.value;
      perso.couleurs = {};
      enregistrer();
    });
    const rangee = creer("label", "ol-co-base");
    rangee.append(creer("span", "", t("colFrom")), base);
    detail.append(rangee);

    const maj = []; // remet chaque ligne d'accord avec la palette
    const enregistrer = () => {
      ecrirePerso(mode, perso);
      const palette = palettePerso(mode);
      maj.forEach(f => f(palette));
      colorer(choixTheme.querySelector("[value=perso] + .ol-co-apercu"), palette);
      avertir();
    };
    for (const [titre, lignes] of ELEMENTS) {
      const groupe = creer("div");
      groupe.setAttribute("role", "group");
      groupe.setAttribute("aria-label", t(titre));
      groupe.append(creer("div", "ol-co-titre", t(titre)));
      for (const [nom] of lignes) {
        const ligne = creer("div", "ol-co-ligne");
        const libelle = creer("label", "", nomElement[nom]);
        const couleur = creer("input");
        couleur.type = "color";
        couleur.id = `ol-co-${nom}`;
        libelle.htmlFor = couleur.id;
        const code = creer("input");
        code.type = "text";
        code.maxLength = 7;
        code.spellcheck = false;
        code.setAttribute("aria-label", t("colCode", nomElement[nom]));
        const defaire = creer("button", "ol-d-icone");
        defaire.style.setProperty("--ol-i", 'url("resource://modern-ribbon/icons/arrow_undo_20_regular.svg")');
        defaire.title = t("colReset");
        defaire.setAttribute("aria-label", `${t("colReset")} (${nomElement[nom]})`);
        const changer = valeur => {
          perso.couleurs[nom] = valeur;
          enregistrer();
        };
        couleur.addEventListener("input", () => changer(couleur.value)); // à chaque mouvement dans le sélecteur
        code.addEventListener("input", () => {
          const valeur = `#${code.value.trim().replace(/^#/, "").toLowerCase()}`;
          const juste = HEXA.test(valeur);
          code.toggleAttribute("ol-faux", !juste);
          juste && changer(valeur);
        });
        code.addEventListener("blur", () => {
          code.removeAttribute("ol-faux");
          code.value = couleur.value;
        });
        defaire.addEventListener("click", () => {
          delete perso.couleurs[nom];
          enregistrer();
          couleur.focus();
        });
        maj.push(palette => {
          couleur.value = palette[nom];
          if (win.document.activeElement != code) {
            code.value = palette[nom];
          }
          defaire.toggleAttribute("ol-vide", !(nom in perso.couleurs));
        });
        ligne.append(libelle, defaire, code, couleur);
        groupe.append(ligne);
      }
      detail.append(groupe);
    }
    const palette = palettePerso(mode);
    maj.forEach(f => f(palette));
  };

  // Vient d'un choix dans ce panneau, ou de l'ordinateur en automatique.
  const suivreMode = () => {
    mode = sombre.matches ? "sombre" : "clair";
    remplirThemes();
    remplirDetail();
  };

  const fermer = garder => {
    if (!garder) {
      avant.forEach(([n, v]) => (v === null ? Services.prefs.clearUserPref(n) : Services.prefs.setStringPref(n, v)));
      remettreMode();
    }
    d.close();
  };
  const bas = creer("div", "ol-d-bas");
  const annuler = creer("button", "", t("cancel"));
  annuler.addEventListener("click", () => fermer(false));
  const ok = creer("button", "ol-d-ok", t("ok"));
  ok.addEventListener("click", () => fermer(true));
  bas.append(annuler, ok);

  const modeChoisi = lireMode();
  const modes = [["clair", "colLight"], ["sombre", "colDark"], ["auto", "colAuto"]].map(([m, cle]) => [m, t(cle), m == modeChoisi]);
  corps.append(radios("ol-co-modes", "mode", modes, ecrireMode), choixTheme, alerte, detail);
  d.append(corps, bas);

  // La première fois : le reste s'assombrit, jusqu'au premier geste, et une aide dit quoi faire.
  let compris = null;
  if (!Services.prefs.getBoolPref(PREF_AIDE_COULEURS, false)) {
    const voile = creer("div");
    voile.id = "ol-couleurs-voile";
    const eclaircir = () => voile.remove();
    voile.addEventListener("click", eclaircir);
    d.addEventListener("pointerdown", eclaircir);
    d.addEventListener("change", eclaircir);
    const aide = creer("div", "ol-co-aide");
    const phrase = creer("p", "", t("colHelp"));
    phrase.id = "ol-couleurs-aide";
    d.setAttribute("aria-describedby", phrase.id);
    compris = creer("button", "", t("colGotIt"));
    compris.addEventListener("click", () => {
      eclaircir();
      aide.remove();
      d.removeAttribute("aria-describedby");
      d.querySelector(".ol-co-themes input:checked").focus();
    });
    aide.append(phrase, compris);
    corps.before(aide);
    d.before(voile);
    d.addEventListener("close", () => {
      eclaircir();
      Services.prefs.setBoolPref(PREF_AIDE_COULEURS, true);
    });
  }
  remplirThemes();
  remplirDetail();
  sombre.addEventListener("change", suivreMode);
  d.addEventListener("close", () => sombre.removeEventListener("change", suivreMode));
  d.addEventListener("keydown", event => {
    if (event.key == "Escape") {
      event.preventDefault();
      event.stopPropagation();
      fermer(false);
    }
  });

  // On le déplace par son titre, sans le laisser sortir de la fenêtre.
  const titre = d.querySelector("h2");
  titre.addEventListener("pointerdown", event => {
    if (event.button) {
      return;
    }
    const q = d.getBoundingClientRect();
    const [dx, dy] = [event.clientX - q.left, event.clientY - q.top];
    titre.setPointerCapture(event.pointerId);
    const suivre = e => {
      d.style.inset = `${Math.max(0, Math.min(win.innerHeight - 60, e.clientY - dy))}px auto auto ${Math.max(0, Math.min(win.innerWidth - q.width, e.clientX - dx))}px`;
    };
    titre.addEventListener("pointermove", suivre);
    titre.addEventListener("lostpointercapture", () => titre.removeEventListener("pointermove", suivre), { once: true });
  });
  d.show();
  signaler(d);
  (compris ?? d.querySelector(".ol-co-themes input:checked")).focus();
}
