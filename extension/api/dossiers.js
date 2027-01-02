/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Le volet des dossiers en trois parties, comme dans Outlook : Favoris, Tous les comptes, puis chaque compte.
 * Ce sont des affichages de Thunderbird (« favorite », « smart », « all ») : on les range, on les nomme, et on dit
 * de quel compte vient chaque ligne. Les favoris eux-mêmes sont ceux de Thunderbird. */

/* global Services, ChromeUtils */

var { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");

var PREF_DENSITE_DOSSIERS = "extensions.modernribbon.densiteDossiers"; // 0 compact, 1 confortable, 2 spacieux ; absent : comme le reste
var lireDensiteDossiers = () => Services.prefs.getIntPref(PREF_DENSITE_DOSSIERS, -1);
var ecrireDensiteDossiers = valeur => ([0, 1, 2].includes(valeur) ? Services.prefs.setIntPref(PREF_DENSITE_DOSSIERS, valeur) : Services.prefs.clearUserPref(PREF_DENSITE_DOSSIERS));

var SECTIONS = ["favorite", "smart", "all"]; // de haut en bas
const TITRES = { favorite: "favorites", smart: "allAccounts" };
const COULEURS_COMPTES = ["#0f6cbd", "#ca5010", "#107c41", "#8764b8", "#c239b3", "#038387", "#986f0b", "#d13438"];

/** Nos parties en haut, dans l'ordre ; les autres affichages de Thunderbird gardent leur place après elles. */
var rangerSections = modes => [...SECTIONS.filter(m => modes.includes(m)), ...modes.filter(m => !SECTIONS.includes(m))];

/** Le compte invisible où Thunderbird range les boîtes communes. */
const estUnifie = serveur => serveur.key == MailServices.accounts.findServer("nobody", "smart mailboxes", "none")?.key;

/** « Dev (contact@exemple.fr) » devient « Dev » : la place manque. */
const nomCourt = serveur => serveur.prettyName.replace(/\s*\([^()]*@[^()]*\)\s*$/, "") || serveur.prettyName;

/** La couleur choisie par la personne pour ce compte, sinon une des nôtres, qui ne dépend pas de l'ordre des comptes. */
function couleurCompte(win, serveur) {
  const cles = MailServices.accounts.accounts
    .map(a => a.incomingServer)
    .filter(s => s && s.type != "im" && s.type != "none")
    .map(s => s.key)
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const rang = Math.max(0, cles.indexOf(serveur.key));
  return `var(--server-${win.CSS.escape(serveur.key)}-color, ${COULEURS_COMPTES[rang % COULEURS_COMPTES.length]})`;
}

/** Dans une boîte commune, dit de quel compte vient le mail. Renvoie faux dans un dossier ordinaire. */
function poserCompte(win, ligne, message) {
  const serveur = message.folder.server;
  const commun = !!win.gViewWrapper?.isVirtual && !!win.gFolder && serveur.key != win.gFolder.server.key;
  ligne.classList.toggle("ol-commun", commun);
  if (!commun) {
    return false;
  }
  const couleur = couleurCompte(win, serveur);
  const zone = ligne.querySelector(".ol-dossier");
  zone.textContent = nomCourt(serveur);
  zone.title = serveur.prettyName;
  zone.style.setProperty("--ol-compte", couleur);
  ligne.accountIndicator?.style.setProperty("--account-color", couleur); // le repère de la vue compacte
  return true;
}

/** Montre ou cache une partie, sans perdre le dossier affiché. */
function basculerSection(win, mode) {
  const { folderPane, folderTree } = win;
  const actifs = folderPane.activeModes;
  const montrer = !actifs.includes(mode);
  const uri = folderTree.selectedRow?.uri;
  if (montrer && mode == "favorite") {
    folderPane.isCompact = true; // les dossiers seuls, sans leur compte au-dessus
    Services.xulStore.setValue("chrome://messenger/content/messenger.xhtml", "folderTree", "compact", "true");
  }
  folderPane.activeModes = rangerSections(montrer ? [...actifs, mode] : actifs.filter(m => m != mode));
  garderDossier(win, uri);
}

/** Si la ligne choisie a disparu, choisit le même dossier dans une autre partie. */
function garderDossier(win, uri) {
  const { folderPane, folderTree } = win;
  if (!uri || folderTree.contains(folderTree.selectedRow)) {
    return;
  }
  const ligne = folderPane.getRowForFolder(uri);
  if (ligne) {
    for (let p = ligne.parentNode.closest("li.collapsed"); p; p = p.parentNode.closest("li.collapsed")) {
      folderTree.expandRow(p);
    }
    folderTree.updateSelection(ligne);
  }
}

function habillerDossiers(win, t, { annuler, envelopper }) {
  const doc = win.document;
  const { folderPane, folderTree } = win;
  const modes = folderPane._modes;
  const Ligne = win.customElements.get("folder-tree-row");
  const toutes = () => folderTree.querySelectorAll('li[is="folder-tree-row"]');

  // 1. Le nom des lignes : dans les favoris, le dossier puis son compte en gris ; dans la boîte commune, une couleur par compte.
  annuler.push(
    envelopper(Ligne.prototype, "_setName", avant => function () {
      avant.call(this);
      if (this.modeName != "favorite" || this._nameStyle != "both") {
        return;
      }
      const serveur = MailServices.folderLookup.getFolderForURL(this.uri)?.server;
      if (!serveur) {
        return;
      }
      this.name = this._folderName; // le nom lu à voix haute garde le compte
      let compte = this.querySelector(":scope > .container > .ol-compte");
      if (!compte) {
        compte = doc.createElement("span");
        compte.className = "ol-compte";
        this.nameLabel.after(compte);
      }
      compte.textContent = estUnifie(serveur) ? t("allAccounts") : nomCourt(serveur);
      this.nameLabel.parentNode.title = this.fullName;
    }),
    envelopper(Ligne.prototype, "setAccountIndicatorColor", avant => function () {
      avant.call(this);
      const serveur = MailServices.folderLookup.getFolderForURL(this.uri)?.server;
      serveur && this.accountIndicator.style.setProperty("--account-color", couleurCompte(win, serveur));
    })
  );
  const renommer = () => {
    for (const ligne of toutes()) {
      if (ligne.modeName == "favorite") {
        ligne._setName();
      } else if (ligne.modeName == "smart" && ligne.accountIndicator.style.getPropertyValue("--account-color")) {
        ligne.setAccountIndicatorColor();
      }
    }
  };
  annuler.unshift(() => {
    // Une fois les méthodes d'origine revenues.
    doc.querySelectorAll("#folderTree .ol-compte").forEach(e => {
      e.parentNode.removeAttribute("title");
      e.remove();
    });
    renommer();
  });

  // 2. Le titre des parties.
  const nommer = () => {
    for (const [mode, cle] of Object.entries(TITRES)) {
      const entete = modes[mode].active && modes[mode].containerHeader;
      if (!entete || entete.querySelector(".ol-section")) {
        continue;
      }
      const titre = doc.createElement("div");
      titre.className = "ol-section";
      titre.textContent = t(cle);
      entete.querySelector(".mode-name").hidden = true;
      entete.prepend(titre);
    }
    if (modes.favorite.active) {
      modes.favorite.containerList.dataset.olVide = t("favoritesEmpty");
    }
  };
  annuler.push(() => {
    folderTree.querySelectorAll(".ol-section").forEach(e => {
      e.parentNode.querySelector(".mode-name").hidden = false;
      e.remove();
    });
    folderTree.querySelector("[data-ol-vide]")?.removeAttribute("data-ol-vide");
  });

  // 3. Sous la boîte commune, Thunderbird répète les comptes et leurs autres dossiers : inutile s'ils sont déjà plus bas.
  const refaireCommun = () => {
    const uri = folderTree.selectedRow?.uri;
    modes.smart.containerList.replaceChildren();
    folderPane._initMode(modes.smart);
    folderPane.updateFolderRowUIElements();
    garderDossier(win, uri);
  };
  annuler.push(
    envelopper(modes.smart, "addFolder", avant => function (...args) {
      return modes.all.active ? undefined : avant.apply(this, args);
    }),
    envelopper(folderPane, "_toggleMode", avant => function (mode, actif) {
      const change = modes[mode]?.active != actif;
      avant.call(this, mode, actif);
      if (change && mode == "all" && modes.smart.active) {
        refaireCommun();
      }
      nommer();
    })
  );
  // Les menus de Thunderbird ajoutent toujours en bas. Une partie qui apparaît prend sa place ; ensuite, on peut la déplacer.
  const origine = Object.getOwnPropertyDescriptor(folderPane, "activeModes");
  Object.defineProperty(folderPane, "activeModes", {
    ...origine,
    set(voulus) {
      const avant = this.activeModes;
      origine.set.call(this, voulus.some(m => SECTIONS.includes(m) && !avant.includes(m)) ? rangerSections(voulus) : voulus);
    },
  });
  annuler.push(() => Object.defineProperty(folderPane, "activeModes", origine));
  const double = () => modes.smart.active && modes.all.active;
  annuler.unshift(() => double() && refaireCommun());

  // 4. Le clic droit, avec le mot d'Outlook.
  const choix = doc.getElementById("folderPaneContext-favoriteFolder");
  if (choix) {
    const avant = choix.getAttribute("label");
    choix.setAttribute("label", t("showInFavorites"));
    // Un favori ajouté alors que la partie est masquée ne se verrait pas.
    const surChoix = () => choix.hasAttribute("checked") && !modes.favorite.active && basculerSection(win, "favorite");
    choix.addEventListener("command", surChoix);
    annuler.push(() => {
      choix.setAttribute("label", avant);
      choix.removeEventListener("command", surChoix);
    });
  }

  // 5. « … » à droite d'un titre : masquer la partie. Elle revient par Affichage > Volet Dossiers.
  const menu = folderPane.folderPaneModeContext;
  if (menu) {
    const masquer = doc.createXULElement("menuitem");
    masquer.id = "ol-masquer-partie";
    masquer.setAttribute("label", t("hideSection"));
    masquer.addEventListener("command", () => basculerSection(win, folderPane.mode));
    const trait = doc.createXULElement("menuseparator");
    trait.id = "ol-masquer-trait";
    const surMenu = () => masquer.toggleAttribute("disabled", folderPane.activeModes.length < 2);
    menu.addEventListener("popupshowing", surMenu);
    menu.prepend(masquer, trait);
    annuler.push(() => {
      menu.removeEventListener("popupshowing", surMenu);
      masquer.remove();
      trait.remove();
    });
  }

  // 6. La densité du volet : la sienne, sinon celle de Thunderbird. Les hauteurs sont dans outlook.css.
  const PREFS_DENSITE = [PREF_DENSITE_DOSSIERS, "mail.uidensity"];
  const poserDensite = () => {
    const sienne = lireDensiteDossiers();
    const densite = sienne == -1 ? Services.prefs.getIntPref("mail.uidensity", 1) : sienne;
    doc.documentElement.setAttribute("ol-dossiers", ["compact", "normal", "touch"][densite] ?? "normal");
  };
  PREFS_DENSITE.forEach(p => Services.prefs.addObserver(p, poserDensite));
  annuler.push(() => {
    PREFS_DENSITE.forEach(p => Services.prefs.removeObserver(p, poserDensite));
    doc.documentElement.removeAttribute("ol-dossiers");
  });
  poserDensite();

  nommer();
  renommer();
  double() && refaireCommun();
}
