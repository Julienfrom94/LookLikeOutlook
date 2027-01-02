/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* LookLikeOutlook : ce que le style seul ne sait pas faire.
   Tout est annulé quand on désactive l'extension. */
"use strict";

/* global ExtensionCommon, Services, Ci, Cu, ChromeUtils */

var { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");
var { AddonManager } = ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
var { MailUtils } = ChromeUtils.importESModule("resource:///modules/MailUtils.sys.mjs");
var { MessageArchiver } = ChromeUtils.importESModule("resource:///modules/MessageArchiver.sys.mjs");
var { setTimeout, clearTimeout } = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
var { DisplayNameUtils } = ChromeUtils.importESModule("resource:///modules/DisplayNameUtils.sys.mjs");

// Textes : dossier _locales (anglais par défaut, français).
let t = cle => cle;

/** Défait une liste d'actions, de la dernière à la première ; une erreur n'arrête pas les autres. */
const defaire = liste => {
  for (const f of liste.splice(0).reverse()) {
    try {
      f();
    } catch (e) {
      console.error("LookLikeOutlook:", e);
    }
  }
};

/**
 * Change le texte d'un libellé de Thunderbird ; renvoie de quoi le remettre.
 * Une touche d'accès absente du nouveau texte s'afficherait à la suite, « To do (M) », sous Windows et Linux : on la retire.
 */
function renommerLibelle(e, attribut, texte) {
  const avant = [attribut, "accesskey"].map(n => [n, e.getAttribute(n)]);
  e.setAttribute(attribut, texte);
  if (!texte.toLowerCase().includes((e.getAttribute("accesskey") ?? "").toLowerCase())) {
    e.removeAttribute("accesskey");
  }
  return () => avant.forEach(([n, v]) => (v === null ? e.removeAttribute(n) : e.setAttribute(n, v)));
}

// Langues traduites par nous. Ailleurs, l'anglais, et les mots de Thunderbird dans les messages envoyés.
const LANGUES = ["en", "fr", "it", "de", "es", "ru", "zh"];
const notreLangue = () => LANGUES.find(l => l == Services.locale.appLocaleAsBCP47.split("-")[0]);
let moi = null; // l'extension
const charge = {}; // fonctions des autres fichiers du dossier api
const PREF_DEBUT = "extensions.modernribbon.reglagesAvant";
const DOC_PRINCIPAL = "chrome://messenger/content/messenger.xhtml";

// Réglages changés le temps que l'extension est active (jamais enregistrés dans le profil).
const PREF_CITATION = "extensions.modernribbon.reponseEnTete"; // false : citation d'origine de Thunderbird
const RUBAN = ["write-message", "delete", "archive", "junk", "move-to", "reply", "reply-all", "forward-inline", "tag-message", "mark-as", "spacer", "get-messages", "search-bar"];
const PREF_COMPACT = "extensions.modernribbon.rubanReduit";
const PREF_TIRETS = "mail.identity.default.suppress_signature_separator";
const PREF_SANS_TIRETS = "extensions.modernribbon.sansTirets"; // false : garder le « -- » de Thunderbird
const PREF_CHOIX = "extensions.modernribbon.choixPerso"; // réglages ci-dessous que la personne avait choisis elle-même
const lireNotes = pref => {
  try {
    return JSON.parse(Services.prefs.getStringPref(pref, "{}"));
  } catch (e) {
    return {};
  }
};
const DOSSIERS_ENVOI = Ci.nsMsgFolderFlags.SentMail | Ci.nsMsgFolderFlags.Drafts | Ci.nsMsgFolderFlags.Queue | Ci.nsMsgFolderFlags.Templates;
const PREFS = [
  ["mail.openMessageBehavior", 0], // double-clic : nouvelle fenêtre
  [PREF_TIRETS, true], // pas de « -- » au-dessus de la signature
  ["mail.fixed_width_messages", false], // texte brut dans la police normale
  // Police d'affichage des mails qui n'en imposent pas ; rien n'est écrit dans les mails envoyés.
  ...["x-western", "x-unicode"].map(l => [`font.name.sans-serif.${l}`, Services.appinfo.OS == "WINNT" ? "Segoe UI" : Services.appinfo.OS == "Darwin" ? "Helvetica Neue" : "sans-serif"]),
  ["calendar.view.showLocation", true, false], // lieu sous le titre ; false : valeur quand le réglage n'existe pas
  ["calendar.view-minimonth.showWeekNumber", false],
  ["widget.macos.native-context-menus", false, true], // clic droit dessiné par Thunderbird : icônes et couleurs, comme sous Windows
  ["browser.display.background_color.dark", "#292929"], // rédaction, en mode sombre ; un autre thème y met la sienne (poserFonds)
];

// Paires fond / texte des pastilles, dans l'esprit de celles d'Outlook.
const COULEURS = [
  ["#f9dcd1", "#8f2d0c"], ["#fdcfb4", "#7a3300"], ["#f9e2ae", "#6b4a00"], ["#c9e7ca", "#0e5a13"],
  ["#bfe5e6", "#00494d"], ["#c4e3f6", "#004377"], ["#cfd9f7", "#1c3a94"], ["#dcd3f5", "#44289a"],
  ["#efd0f0", "#711c77"], ["#f7d0e0", "#8a1246"], ["#dfdcd6", "#4c463b"], ["#d0d9dc", "#2b434a"],
];

/** « Nom <adresse> » → « Nom ». L'adresse reste visible si le nom se fait lui-même passer pour une adresse. */
const nomSeul = texte => {
  const nom = texte.replace(/\s*<[^>]*>/g, "").replaceAll('"', "").trim().replace(/^'(.*)'$/, "$1");
  const adresse = texte.match(/<([^>]*)>/)?.[1] ?? "";
  return nom.includes("@") && adresse && !nom.toLowerCase().includes(adresse.toLowerCase()) ? texte : nom;
};

function initiales(nom) {
  const mots = nom.split(/[,;]/)[0].replace(/@.*/, "").match(/[\p{L}\p{N}]+/gu) || ["?"];
  const lettres = [...mots[0]][0] + (mots.length > 1 ? [...mots.at(-1)][0] : "");
  return lettres.toUpperCase();
}

function couleur(nom) {
  let h = 0;
  for (const c of nom.toLowerCase()) {
    h = (h * 31 + c.codePointAt(0)) >>> 0;
  }
  return COULEURS[h % COULEURS.length];
}

/** Pastille d'un expéditeur : pastel en clair, fond soutenu en sombre. */
function peindre(e, nom) {
  const [clair, fonce] = couleur(nom);
  e.style.colorScheme = "light dark";
  e.style.backgroundColor = `light-dark(${clair}, ${fonce})`;
  e.style.color = `light-dark(${fonce}, ${clair})`;
}

/** Paramètres > Langue : dates selon la langue de Thunderbird, ou selon les réglages du système. */
const langueDates = () => Services.locale.regionalPrefsLocales[0] ?? Services.locale.appLocaleAsBCP47;

function dateCourte(date) {
  const langue = langueDates();
  const jour = new Date();
  jour.setHours(0, 0, 0, 0);
  const ecart = (jour - new Date(date).setHours(0, 0, 0, 0)) / 86400000;
  const heure = { hour: "numeric", minute: "2-digit" };
  if (ecart < 0.5 && ecart > -0.5) {
    return date.toLocaleTimeString(langue, heure);
  }
  if (ecart > 0 && ecart < 6.5) {
    return date.toLocaleString(langue, { weekday: "short", ...heure });
  }
  if (date.getFullYear() == jour.getFullYear()) {
    return date.toLocaleDateString(langue, { weekday: "short", day: "2-digit", month: "2-digit" });
  }
  return date.toLocaleDateString(langue);
}

function periode(date) {
  const langue = langueDates();
  const jour = new Date();
  jour.setHours(0, 0, 0, 0);
  const ecart = Math.round((jour - new Date(date).setHours(0, 0, 0, 0)) / 86400000);
  const premier = new Intl.Locale(langue).getWeekInfo?.().firstDay ?? 1; // lundi en France, dimanche aux États-Unis
  const lundi = (jour.getDay() - premier + 7) % 7;
  if (ecart == 0) {
    return t("today");
  }
  if (ecart == 1) {
    return t("yesterday");
  }
  if (ecart > 0 && ecart <= lundi) {
    return t("thisWeek");
  }
  if (ecart > 0 && ecart <= lundi + 7) {
    return t("lastWeek");
  }
  const mois = date.toLocaleDateString(Services.locale.appLocaleAsBCP47, { month: "long", year: "numeric" });
  return mois[0].toUpperCase() + mois.slice(1);
}

/** Remplace une méthode ; renvoie de quoi la remettre. */
function envelopper(objet, nom, fabrique) {
  const avant = objet[nom];
  const propre = Object.hasOwn(objet, nom);
  const neuf = fabrique(avant);
  // Thunderbird appelle ses fonctions globales sans objet, et certaines comptent sur « this ».
  objet[nom] = function (...args) {
    return neuf.apply(this ?? objet, args);
  };
  return () => {
    if (propre) {
      objet[nom] = avant;
    } else {
      delete objet[nom];
    }
  };
}

// ---------------------------------------------------------------- Liste des messages

function habillerListe(win, annuler) {
  const doc = win.document;
  const creer = (nom, classe) => {
    const e = doc.createElement(nom);
    e.className = classe;
    return e;
  };

  // 1. Modèle d'une ligne : pastille, actions au survol, aperçu, date sur la 2e ligne.
  const modele = doc.getElementById("threadPaneCardTemplate");
  const original = modele.content.cloneNode(true);
  const contenu = modele.content;
  contenu.querySelector(".read-status-column").append(contenu.querySelector(".twisty"), creer("div", "ol-pastille"));
  const actions = creer("div", "ol-actions");
  for (const [classe, titre] of [
    ["tree-button-unread ol-lu", t("markRead")],
    ["tree-button-flag ol-drapeau", t("flag")],
    ["ol-archiver", t("archive")],
    ["tree-button-request-delete ol-supprimer", t("delete")],
  ]) {
    const b = creer("button", `ol-action ${classe}`);
    const seul = classe.includes("ol-supprimer"); // la corbeille a sa propre colonne, comme dans Outlook
    b.type = "button";
    b.tabIndex = -1;
    b.title = titre;
    b.setAttribute("aria-hidden", "true");
    (seul ? contenu.querySelector(".card-container") : actions).append(b);
  }
  const ligne1 = contenu.querySelector(".thread-card-row");
  const ligne2 = contenu.querySelector(".thread-card-dynamic-row");
  contenu.querySelector(".sender").after(creer("span", "ol-nombre"));
  const infos = contenu.querySelector(".thread-card-icon-info");
  const termine = creer("span", "ol-fait");
  termine.hidden = true;
  infos.prepend(creer("span", "ol-importance"), creer("span", "ol-categories"), termine);
  ligne1.append(infos, actions);
  ligne2.append(contenu.querySelector(".date"));
  const ligne3 = creer("div", "ol-ligne3");
  ligne3.append(creer("span", "ol-apercu"), creer("span", "ol-dossier"));
  ligne2.after(ligne3);
  annuler.push(() => modele.content.replaceChildren(original));

  // 2. Aperçu du texte : demandé à Thunderbird par petits paquets, pour les lignes visibles.
  const attente = new Map();
  const demandes = new Set();
  let minuteur = 0;
  const lireApercus = () => {
    minuteur = 0;
    const parDossier = Map.groupBy(attente.values(), h => h.folder);
    attente.clear();
    for (const [dossier, messages] of parDossier) {
      const fini = () => win.setTimeout(rafraichirApercus, 50);
      try {
        dossier.fetchMsgPreviewText(messages.map(h => h.messageKey), {
          OnStartRunningUrl() {},
          OnStopRunningUrl: fini,
        });
        fini();
      } catch (e) {
        // Pas d'aperçu disponible pour ce type de dossier : la ligne reste vide.
      }
    }
  };
  const rafraichirApercus = () => {
    for (const ligne of doc.querySelectorAll("#threadTree tr.card-layout")) {
      if (ligne.dataset.properties?.split(" ").includes("dummy")) {
        continue; // titre de groupe
      }
      const message = messageMontre(ligne);
      const zone = ligne.querySelector(".ol-apercu");
      if (message && zone && !zone.textContent) {
        zone.textContent = charge.apercuDe(message);
      }
    }
  };
  const messageDe = ligne => {
    try {
      return win.gDBView.getMsgHdrAt(ligne.index);
    } catch (e) {
      return null;
    }
  };

  // Une conversation repliée est présentée par son message le plus récent, comme dans Outlook.
  const messageMontre = ligne => charge.conversationRepliee(win.gDBView, ligne.index).at(-1) ?? messageDe(ligne);

  // Bandeau de date au-dessus de la liste : la période du premier message visible.
  const groupe = creer("div", "ol-groupe");
  groupe.hidden = true;
  win.threadTree.before(groupe);
  let groupePrevu = 0;
  const majGroupe = () => {
    groupePrevu ||= win.setTimeout(() => {
      groupePrevu = 0;
      let texte = "";
      try {
        const parDate = win.gViewWrapper?.primarySortType == Ci.nsMsgViewSortType.byDate;
        const i = win.threadTree.getFirstVisibleIndex();
        if (parDate && !win.gViewWrapper.showGroupedBySort && win.gDBView.rowCount) {
          const ligne = Math.max(i, 0);
          const message = charge.conversationRepliee(win.gDBView, ligne).at(-1) ?? win.gDBView.getMsgHdrAt(ligne);
          texte = periode(new Date(message.date / 1000));
        }
      } catch (e) {
        // Vue en cours de construction.
      }
      groupe.textContent = texte;
      groupe.hidden = !texte;
    }, 30);
  };
  win.threadTree.addEventListener("scroll", majGroupe);
  win.addEventListener("folderURIChanged", majGroupe);
  annuler.push(() => {
    groupe.remove();
    win.threadTree.removeEventListener("scroll", majGroupe);
    win.removeEventListener("folderURIChanged", majGroupe);
  });

  // « Tous » / « Non lus » : raccourci vers le filtre rapide de Thunderbird.
  const debut = doc.querySelector("#threadPaneHeaderBar .list-header-bar-container-start");
  const choix = creer("div", "ol-choix");
  const boutons = [[t("all"), null], [t("unread"), true]].map(([texte, valeur]) => {
    const b = creer("button", "ol-onglet");
    b.type = "button";
    b.textContent = texte;
    b.addEventListener("click", () => {
      const barre = win.quickFilterBar;
      barre.filterer.setFilterValue("unread", valeur);
      barre.updateSearch();
      barre.reflectFiltererState();
      win.threadTree.table.body.focus();
    });
    choix.append(b);
    return b;
  });
  debut.prepend(choix);
  const majChoix = () => {
    const nonLus = win.quickFilterBar.filterer?.filterValues?.unread === true;
    boutons[0].setAttribute("aria-pressed", !nonLus);
    boutons[1].setAttribute("aria-pressed", nonLus);
  };
  annuler.push(
    envelopper(win.quickFilterBar, "reflectFiltererState", avant => function (...args) {
      avant.apply(this, args);
      majChoix();
    }),
    () => choix.remove()
  );
  majChoix();

  // 3. Remplissage d'une ligne.
  const Carte = win.customElements.get("thread-card");
  annuler.push(
    envelopper(Carte.prototype, "fillRow", avant => function () {
      avant.call(this);
      majGroupe();
      const pastille = this.querySelector(".ol-pastille");
      this.subjectLine.classList.remove("ol-sans-objet"); // une ligne sert à plusieurs messages
      if (!pastille || this.dataset.properties.split(" ").includes("dummy")) {
        return;
      }
      const vide = this.subjectLine.textContent.match(/^\s*(re:)?\s*$/i);
      if (vide) {
        this.subjectLine.textContent = this.subjectLine.title = `${vide[1] ? `${vide[1]} ` : ""}${t("emptySubject")}`;
        this.subjectLine.classList.add("ol-sans-objet");
      }
      const suite = charge.conversationRepliee(this.view, this.index);
      const message = suite.at(-1) ?? messageDe(this);
      if (!message) {
        return;
      }
      let nom = nomSeul(this.senderLine.textContent) || this.senderLine.textContent;
      let noms = nom;
      if (suite.length > 1 && !message.folder.isSpecialFolder(DOSSIERS_ENVOI, true)) {
        const tous = [...new Set(suite.toReversed().map(m => nomSeul(DisplayNameUtils.formatDisplayNameList(m.mime2DecodedAuthor, "from"))))].filter(Boolean);
        nom = tous[0] ?? nom;
        noms = tous.slice(0, 4).join(", ") || nom;
      }
      this.senderLine.textContent = noms;
      pastille.textContent = initiales(nom);
      peindre(pastille, nom);
      const date = new Date(message.date / 1000);
      this.dateLine.textContent = dateCourte(date);
      this.dateLine.title = date.toLocaleString(langueDates());
      let nombre = 0;
      if (this.classList.contains("children")) {
        try {
          nombre = this.view.getThreadContainingIndex(this.index).numChildren;
        } catch (e) {
          // Vue sans conversations.
        }
      }
      this.querySelector(".ol-nombre").textContent = nombre > 1 ? nombre : "";
      this.querySelector(".ol-lu").classList.toggle("est-lu", message.isRead);
      this.querySelector(".ol-archiver").hidden = !MessageArchiver.canArchive([message], true);
      if (!charge.poserCompte(win, this, message)) {
        const zone = this.querySelector(".ol-dossier");
        zone.textContent = win.gViewWrapper?.isSynthetic ? message.folder.localizedName : "";
        zone.removeAttribute("title");
      }
      const signes = charge.signesDe(suite.length ? suite : [message]);
      this.setAttribute("aria-description", charge.poserSignes(this, signes, t));
      this.classList.toggle("ol-suivi", signes.suivi);
      this.starButton.title = signes.echeance ? t("followUpDue", charge.dateLongue(signes.echeance)) : "";
      const apercu = charge.apercuDe(message);
      this.querySelector(".ol-apercu").textContent = apercu;
      const cle = `${message.folder.URI}#${message.messageKey}`;
      if (!apercu && !demandes.has(cle)) {
        demandes.add(cle);
        attente.set(cle, message);
        minuteur ||= win.setTimeout(lireApercus, 200);
      }
    })
  );

  // Drapeau d'une conversation repliée : s'il est posé sur un seul de ses mails, le clic le retire, au lieu de le poser partout.
  const surDrapeau = event => {
    const messages = win.gDBView.getCollapsedMsgHdrsAt(event.detail.index);
    if (messages.length < 2 || messages[0].isFlagged || !messages.some(m => m.isFlagged)) {
      return;
    }
    event.stopImmediatePropagation();
    for (const [dossier, liste] of Map.groupBy(messages.filter(m => m.isFlagged), m => m.folder)) {
      dossier.markMessagesFlagged(liste, false);
    }
  };
  win.threadTree.addEventListener("toggle-flag", surDrapeau, true);
  annuler.push(() => win.threadTree?.removeEventListener("toggle-flag", surDrapeau, true));
  charge.observerSuivi(annuler, () => win.threadTree?.invalidate());
  charge.creerMenuMessage(win, t, { annuler, envelopper });
  charge.habillerDossiers(win, t, { annuler, envelopper });

  // 4. Archiver au survol (les autres actions sont celles de Thunderbird).
  const surClic = event => {
    const bouton = event.target.closest?.(".ol-archiver");
    if (!bouton || event.button) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    const messages = win.gDBView.getCollapsedMsgHdrsAt(bouton.closest("tr").index);
    if (messages.length && MessageArchiver.canArchive(messages)) {
      const archiveur = new MessageArchiver();
      archiveur.msgWindow = win.msgWindow ?? win.top.msgWindow;
      archiveur.archiveMessages(messages);
    }
  };
  win.threadTree.addEventListener("click", surClic, true);
  annuler.push(() => win.threadTree.removeEventListener("click", surClic, true));
  // Deux clics rapides sur une action ne doivent pas ouvrir le message.
  const surDouble = event => {
    if (event.target.closest?.(".ol-action")) {
      event.stopPropagation();
    }
  };
  win.threadTree.addEventListener("dblclick", surDouble, true);
  annuler.push(() => win.threadTree.removeEventListener("dblclick", surDouble, true));

  // 5. Hauteur de ligne : trois lignes de texte.
  annuler.push(
    envelopper(win.threadPane, "densityChange", avant => async function (...args) {
      await avant.apply(this, args);
      const taille = parseFloat(win.getComputedStyle(doc.body).fontSize) || 13;
      // Compact : deux lignes, sans aperçu. Confortable et Spacieux : trois lignes.
      Carte.ROW_HEIGHT = Math.round([taille * 2.9 + 10, taille * 4.35 + 16, taille * 4.35 + 32][Services.prefs.getIntPref("mail.uidensity", 1)] ?? taille * 4.35 + 16);
    })
  );

  // Densité : le réglage de Thunderbird, à portée de main.
  const densite = creer("button", "ol-densite button button-flat icon-button icon-only");
  densite.type = "button";
  densite.title = t("layout");
  densite.setAttribute("aria-label", t("layout"));
  densite.setAttribute("aria-haspopup", "menu");
  const menuDensite = doc.createXULElement("menupopup");
  menuDensite.id = "ol-menu-densite";
  const conversations = charge.creerConversations(win, t, { annuler, envelopper, nomSeul, initiales, peindre, dateCourte });
  // Le ruban de la fenêtre propose les mêmes réglages et suit l'état de cette liste.
  win.olAffichage = { conversations: conversations.menus, lecture: conversations.lecture };
  const direRuban = () => win.top.olRubanMaj?.();
  win.addEventListener("folderURIChanged", direRuban);
  win.addEventListener("splitter-collapsed", direRuban, true);
  win.addEventListener("splitter-expanded", direRuban, true);
  doc.addEventListener("select", direRuban, true);
  annuler.push(() => {
    delete win.olAffichage;
    win.removeEventListener("folderURIChanged", direRuban);
    win.removeEventListener("splitter-collapsed", direRuban, true);
    win.removeEventListener("splitter-expanded", direRuban, true);
    doc.removeEventListener("select", direRuban, true);
  });
  menuDensite.addEventListener("popupshowing", () => {
    menuDensite.replaceChildren();
    const actuelle = Services.prefs.getIntPref("mail.uidensity", 1);
    const densites = [["roomy", 2], ["cozy", 1], ["compact", 0]].map(([cle, valeur]) => [t(cle), actuelle == valeur, () => Services.prefs.setIntPref("mail.uidensity", valeur)]);
    [[t("density"), densites], ...conversations.menus()].forEach(([titre, lignes], i) => {
      if (i) {
        menuDensite.append(doc.createXULElement("menuseparator"));
      }
      const m = doc.createXULElement("menuitem");
      m.className = "ol-menu-titre";
      m.setAttribute("label", titre);
      m.setAttribute("disabled", "true");
      menuDensite.append(m);
      for (const [texte, coche, action] of lignes) {
        const l = doc.createXULElement("menuitem");
        l.setAttribute("type", "radio");
        l.setAttribute("name", `ol-menu-${i}`);
        l.setAttribute("label", texte);
        l.toggleAttribute("checked", coche);
        l.addEventListener("command", action);
        menuDensite.append(l);
      }
    });
  });
  (doc.querySelector("popupset") ?? doc.body).append(menuDensite);
  densite.addEventListener("click", () => menuDensite.openPopup(densite, "after_end"));
  doc.getElementById("threadPaneDisplayButton").before(densite);
  annuler.push(() => densite.remove(), () => menuDensite.remove());
  const refaire = async () => {
    await win.threadPane.densityChange();
    win.threadTree.setAttribute("rows", "thread-row");
    win.threadPane.updateThreadView();
  };

  // 6. Recherche : les résultats prennent la place de la liste.
  charge.creerResultats(win, t, { annuler, langueDates, langue: notreLangue() ?? "en" });

  return { annuler, refaire };
}

// ---------------------------------------------------------------- Message ouvert

function habillerMessage(win) {
  const entete = win.document.getElementById("messageHeader");
  const colorer = () => {
    for (const p of entete.querySelectorAll(".recipient-avatar")) {
      const lettre = p.querySelector("span");
      const parent = p.parentNode;
      const nom = nomSeul(parent.querySelector(".recipient-multi-line-name")?.textContent || parent.textContent);
      if (!lettre || !nom || p.dataset.olNom == nom) {
        continue;
      }
      p.dataset.olNom = nom;
      lettre.textContent = initiales(nom);
      peindre(p, nom);
    }
  };
  // Répondre / Rép. à tous / Transférer sous le message.
  const doc = win.document;
  const pied = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
  pied.className = "ol-pied";
  const ajouter = (classe, texte, action) => {
    const b = doc.createElementNS("http://www.w3.org/1999/xhtml", "button");
    b.type = "button";
    b.className = `ol-reponse ${classe}`;
    b.textContent = texte;
    b.addEventListener("click", event => win[action](event));
    pied.append(b);
    return b;
  };
  ajouter("ol-repondre", t("reply"), "MsgReplySender");
  const aTous = ajouter("ol-repondre-tous", t("replyAll"), "MsgReplyToAllMessage");
  ajouter("ol-transferer", t("forward"), "MsgForwardMessage");
  doc.getElementById("messagepane").after(pied);
  const boutonTous = doc.getElementById("hdrReplyAllButton");
  // « Ce message a été envoyé avec une importance haute », l'échéance du suivi, et une croix pour retirer une catégorie.
  const bandeau = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
  bandeau.className = "ol-bandeaux";
  entete.append(bandeau);
  let affiche = "";
  const majSignes = () => {
    const message = win.gMessage;
    const lignes = [];
    if (message) {
      const { haute, basse, fait, echeance } = charge.signesDe([message]);
      const ecrit = message.priority > 1 ? "" : win.currentHeaderData?.importance?.headerValue?.trim().toLowerCase();
      if (haute || ecrit == "high") {
        lignes.push(["haute", t("sentHigh")]);
      } else if (basse || ecrit == "low") {
        lignes.push(["basse", t("sentLow")]);
      }
      if (echeance) {
        lignes.push([echeance < new Date().setHours(0, 0, 0, 0) ? "retard" : "suivi", t("followUpDue", charge.dateLongue(echeance))]);
      } else if (fait) {
        lignes.push(["fait", t("followUpDone")]);
      }
    }
    if (affiche != JSON.stringify(lignes)) { // toute écriture réveille le guetteur ci-dessous
      affiche = JSON.stringify(lignes);
      bandeau.replaceChildren(
        ...lignes.map(([genre, texte]) => {
          const e = doc.createElementNS("http://www.w3.org/1999/xhtml", "div");
          e.className = `ol-bandeau ${genre}`;
          e.textContent = texte;
          return e;
        })
      );
    }
    for (const li of entete.querySelectorAll("#expandedtagsBox li.tag:not(:has(> .ol-retirer))")) {
      const cle = MailServices.tags.getAllTags().find(e => e.tag == li.textContent)?.key;
      if (!cle || !message?.folder) {
        continue;
      }
      const croix = doc.createElementNS("http://www.w3.org/1999/xhtml", "button");
      croix.type = "button";
      croix.className = "ol-retirer";
      croix.title = t("removeTag");
      croix.setAttribute("aria-label", `${t("removeTag")} : ${li.textContent}`);
      croix.addEventListener("click", event => {
        event.stopPropagation();
        message.folder.removeKeywordsFromMessages([message], cle);
      });
      li.append(croix);
    }
  };
  const maj = () => {
    colorer();
    majSignes();
    aTous.hidden = boutonTous.hidden || !!boutonTous.closest("[hidden]");
    pied.hidden = entete.hidden || !win.gMessage;
  };
  const guetteur = new win.MutationObserver(maj);
  guetteur.observe(entete, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  win.addEventListener("MsgLoaded", maj);
  maj();
  const actions = [];
  charge.observerSuivi(actions, maj);
  charge.creerMenuMessage(win, t, { annuler: actions, envelopper });
  charge.creerInvitation(win, t, { annuler: actions, envelopper });
  doc.documentElement.style.setProperty("--ol-sans-objet", JSON.stringify(t("emptySubject")));
  doc.documentElement.toggleAttribute("ol-dans-liste", win.parent != win && win.parent.location.href.startsWith("about:3pane"));
  return {
    annuler: [
      ...actions,
      () => guetteur.disconnect(),
      () => win.removeEventListener("MsgLoaded", maj),
      () => pied.remove(),
      () => bandeau.remove(),
      () => entete.querySelectorAll(".ol-retirer").forEach(e => e.remove()),
      () => {
        for (const p of entete.querySelectorAll("[data-ol-nom]")) {
          delete p.dataset.olNom;
          p.removeAttribute("style");
        }
      },
      () => doc.documentElement.removeAttribute("ol-dans-liste"),
      () => doc.documentElement.style.removeProperty("--ol-sans-objet"),
    ],
  };
}

// ---------------------------------------------------------------- Fenêtre principale

function habillerFenetre(win, annuler) {
  const doc = win.document;
  const tabmail = doc.getElementById("tabmail");

  // Pas d'onglets, sauf quand il y a autre chose que les espaces de la colonne de gauche.
  const ESPACES = ["calendar", "tasks", "addressBookTab", "chat", "preferencesTab"];
  const majOnglets = () => {
    let autres = 0;
    tabmail.tabInfo.forEach((info, i) => {
      const espace = ESPACES.includes(info.mode.name);
      info.tabNode?.toggleAttribute("ol-espace", espace);
      autres += !espace && i > 0;
    });
    doc.documentElement.toggleAttribute("ol-sans-onglets", !autres);
  };
  const plusTard = () => win.setTimeout(majOnglets, 0);
  for (const type of ["TabOpen", "TabClose", "TabSelect"]) {
    tabmail.tabContainer.addEventListener(type, plusTard);
    annuler.push(() => tabmail.tabContainer.removeEventListener(type, plusTard));
  }
  annuler.push(() => {
    doc.documentElement.removeAttribute("ol-sans-onglets");
    tabmail.tabInfo.forEach(info => info.tabNode?.removeAttribute("ol-espace"));
  });
  majOnglets();

  charge.creerChampRecherche(win, t, { annuler, envelopper, langueDates, langue: notreLangue() ?? "en" });
  try {
    annuler.push(...charge.creerAgenda(win, t, envelopper));
    charge.creerClasserAgenda(win, t, { annuler });
    charge.creerTaches(win, t, { annuler, envelopper });
    charge.creerMenuBarre(win, { annuler, envelopper });
    charge.creerRuban(win, t, { annuler, menus: charge.creerBarreMenus(win, { annuler }) });
    charge.proposerAccueil(win, t, REGLAGES, annuler);
    // Dans une conversation, Thunderbird ne sait pas quel mail est affiché : zoom sans effet, au clavier aussi.
    annuler.push(envelopper(win, "getBrowser", avant => () => avant() ?? tabmail.currentAbout3Pane?.olAffichage?.lecture() ?? null));
  } catch (e) {
    console.error("LookLikeOutlook:", e); // l'agenda garde alors son aspect d'origine
  }
  return { annuler };
}

// ---------------------------------------------------------------- Rédaction

/**
 * Range les boutons de mise en forme de Thunderbird en groupes titrés et ajoute
 * les commandes qui n'étaient que dans les menus. Tout revient à sa place à l'arrêt.
 */
function faireRuban(win, lance, menus) {
  const doc = win.document;
  const barre = doc.getElementById("FormatToolbar");
  const origine = [...barre.childNodes];
  const e = (nom, classe) => {
    const x = doc.createXULElement(nom);
    x.className = classe;
    return x;
  };
  /** Un bouton à nous. « guette » : commande de Thunderbird dont on suit l'état actif ou non. */
  const bouton = (id, cle, agir, { texte = false, grand = false, guette = "" } = {}) => {
    const b = e("toolbarbutton", `formatting-button ol-r${texte ? " ol-r-texte" : ""}${grand ? " ol-r-grand" : ""}`);
    b.id = `ol-r-${id}`;
    b.setAttribute("tooltiptext", t(cle));
    b.setAttribute("aria-label", t(cle));
    if (texte || grand) {
      b.setAttribute("label", t(cle));
    }
    if (guette) {
      b.setAttribute("observes", guette);
    }
    b.addEventListener("command", event => event.target == b && agir(b));
    return b;
  };
  const natif = id => doc.getElementById(id);
  const HTML = "cmd_renderedHTMLEnabler";

  const choisir = valeur => {
    const champs = win.gMsgCompose?.compFields;
    if (champs) {
      const x = doc.createXULElement("menuitem");
      x.setAttribute("value", champs.priority == valeur ? "Normal" : valeur);
      win.PriorityMenuSelect(x);
      // Sans cela, un brouillon où seule l'importance change ne serait pas proposé à l'enregistrement.
      win.gContentChanged = true;
      etatPriorite();
    }
  };
  const haute = bouton("high", "high", () => choisir("High"), { texte: true });
  const basse = bouton("low", "low", () => choisir("Low"), { texte: true });
  const etatPriorite = () => {
    const p = win.gMsgCompose?.compFields?.priority ?? "";
    haute.toggleAttribute("checked", /^High/.test(p));
    basse.toggleAttribute("checked", /^Low/.test(p));
  };

  const joindre = bouton("attach", "attachFile", () => lance("cmd_attachFile"), { texte: true });
  const plus = bouton("attach-plus", "attachFile", b => natif("button-attachPopup")?.openPopup(b, "after_end"));
  const style = c => () => win.doStyleUICommand(c);
  const signatures = charge.creerSignatures(win, t);

  const groupes = [
    ["grpClipboard", [bouton("paste", "paste", () => lance("cmd_paste"), { grand: true })], [
      [bouton("cut", "cut", () => lance("cmd_cut")), bouton("undo", "undo", () => lance("cmd_undo"))],
      [bouton("copy", "copy", () => lance("cmd_copy")), bouton("redo", "redo", () => lance("cmd_redo"))],
    ]],
    ["grpText", [], [
      ["FontFaceSelect", "AbsoluteFontSizeButton", "DecreaseFontSizeButton", "IncreaseFontSizeButton", "removeStylingButton"].map(natif),
      [...["boldButton", "italicButton", "underlineButton"].map(natif), bouton("strike", "strike", style("cmd_strikethrough"), { guette: HTML }), natif("color-buttons-container"),
        bouton("sub", "sub", style("cmd_subscript"), { guette: HTML }), bouton("sup", "sup", style("cmd_superscript"), { guette: HTML })],
    ]],
    ["grpParagraph", [], [
      ["ParagraphSelect", "ulButton", "olButton"].map(natif),
      [...["left", "center", "right", "justify"].map(a => bouton(`al-${a}`, `paraAlign_${a}`, () => win.doStatefulCommand("cmd_align", a), { guette: "cmd_align" })), natif("outdentButton"), natif("indentButton")],
    ]],
    ["grpInsert", [], [
      [joindre, plus, bouton("image", "picture", () => menus.images.inserer(), { texte: true, guette: HTML }), natif("smileButtonMenu")],
      [bouton("link", "link", b => menus.ouvrirLien(b), { texte: true, guette: HTML }), bouton("table", "table", b => menus.ouvrirTableau(b), { texte: true, guette: HTML }), bouton("signature", "sigButton", b => signatures(b).catch(console.error), { texte: true }), natif("InsertPopupButton")],
    ]],
    ...menus.images.groupes(bouton),
    ["grpTags", [], [[haute], [basse]]],
    ["grpPrint", [bouton("print", "print", () => lance("cmd_print"), { grand: true })], []],
  ];
  const neufs = groupes.map(([titre, grands, rangees]) => {
    const g = e("hbox", "ol-r-groupe");
    g.id = `ol-${titre}`;
    const corps = e("hbox", "ol-r-corps");
    corps.append(...grands);
    if (rangees.length) {
      const colonne = e("vbox", "ol-r-colonne");
      for (const boutons of rangees) {
        const r = e("hbox", "ol-r-rangee");
        r.append(...boutons.filter(Boolean));
        colonne.append(r);
      }
      corps.append(colonne);
    }
    const nom = e("label", "ol-r-titre");
    nom.setAttribute("value", t(titre));
    g.append(corps, nom);
    // La petite flèche au coin du groupe ouvre la fenêtre complète.
    if (titre == "grpText") {
      g.append(bouton("police", "fontSettings", b => menus.police.ouvrir(b), { guette: HTML }));
    } else if (titre == "grpParagraph") {
      g.append(bouton("para", "paraSettings", b => menus.paragraphe.ouvrir(b), { guette: HTML }));
    }
    return g;
  });
  const racine = doc.documentElement;
  const plier = bouton("fold", "ribbonOptions", b =>
    charge.ouvrirMenuRuban(b, [
      charge.choixDisposition(t, !racine.hasAttribute("ol-ruban-reduit"), classique => {
        racine.toggleAttribute("ol-ruban-reduit", !classique);
        Services.prefs.setBoolPref(PREF_COMPACT, !classique);
      }),
    ])
  );
  racine.toggleAttribute("ol-ruban-reduit", Services.prefs.getBoolPref(PREF_COMPACT, false));
  barre.prepend(...neufs, plier);

  // On mesure au lieu de compter en pixels : la langue et la taille de police changent tout.
  const droite = x => x.getBoundingClientRect().right;
  const ajuster = () => {
    const libre = barre.getBoundingClientRect();
    if (!libre.width) {
      return;
    }
    const rtl = win.getComputedStyle(barre).direction == "rtl";
    racine.removeAttribute("ol-etroit");
    for (let palier = 1; palier <= 6; palier++) {
      const vus = neufs.filter(g => g.getBoundingClientRect().width);
      const pris = rtl ? libre.right - Math.min(...vus.map(g => g.getBoundingClientRect().left)) : Math.max(...vus.map(droite)) - libre.left;
      if (pris + plier.getBoundingClientRect().width + 8 <= libre.width) {
        break;
      }
      racine.setAttribute("ol-etroit", [1, 2, 3, 4, 5, 6].slice(0, palier).join(" "));
    }
  };
  const mesure = new win.ResizeObserver(ajuster);
  mesure.observe(barre);
  const guetteurRuban = new win.MutationObserver(ajuster);
  guetteurRuban.observe(racine, { attributes: true, attributeFilter: ["ol-ruban-reduit", "ol-image", "style", "uidensity", "lang"] });

  const surMenu = () => etatPriorite();
  doc.getElementById("priorityMenu")?.addEventListener("command", surMenu);
  const premier = win.setTimeout(etatPriorite, 1500);
  return [() => {
    win.clearTimeout(premier);
    doc.getElementById("priorityMenu")?.removeEventListener("command", surMenu);
    barre.append(...origine);
    neufs.forEach(g => g.remove());
    plier.remove();
    mesure.disconnect();
    guetteurRuban.disconnect();
    racine.removeAttribute("ol-ruban-reduit");
    racine.removeAttribute("ol-etroit");
  }];
}

const COULEURS_THEME = ["#ffffff", "#000000", "#e8e8e8", "#0e2841", "#156082", "#e97132", "#196b24", "#0f9ed5", "#a02b93", "#4ea72e"];
const NUANCES_GRISES = [
  ["#f2f2f2", "#d9d9d9", "#bfbfbf", "#a6a6a6", "#7f7f7f"],
  ["#7f7f7f", "#595959", "#404040", "#262626", "#0d0d0d"],
  ["#d1d1d1", "#aeaeae", "#747474", "#3a3a3a", "#171717"],
];
const COULEURS_STANDARD = ["#c00000", "#ff0000", "#ffc000", "#ffff00", "#92d050", "#00b050", "#00b0f0", "#0070c0", "#002060", "#7030a0"];
const SURLIGNAGES = ["#ffff00", "#00ff00", "#00ffff", "#ff00ff", "#0000ff", "#ff0000", "#000080", "#008080", "#008000", "#800080", "#800000", "#808000", "#808080", "#c0c0c0", "#000000"];
const PREF_EMOJI = "extensions.modernribbon.emojiRecents";

/** Cinq variantes d'une couleur : trois plus claires, deux plus foncées. */
function nuances(hexa, rang) {
  if (NUANCES_GRISES[rang]) {
    return NUANCES_GRISES[rang];
  }
  const rvb = [1, 3, 5].map(i => parseInt(hexa.slice(i, i + 2), 16));
  const vers = (cible, part) => "#" + rvb.map(c => Math.round(c + (cible - c) * part).toString(16).padStart(2, "0")).join("");
  return [vers(255, 0.8), vers(255, 0.6), vers(255, 0.4), vers(0, 0.25), vers(0, 0.5)];
}

/** Palettes sous les boutons, à la place des boîtes de dialogue : couleurs, emoji, tableau. */
function faireMenus(win) {
  const doc = win.document;
  const $ = id => doc.getElementById(id);
  const annuler = [];
  const html = (nom, classe, texte = "") => {
    const x = doc.createElementNS("http://www.w3.org/1999/xhtml", nom);
    x.className = classe;
    x.textContent = texte;
    if (nom == "button") {
      x.type = "button";
    }
    return x;
  };
  const ecouter = (cible, type, f, capture = false) => {
    cible.addEventListener(type, f, capture);
    annuler.push(() => cible.removeEventListener(type, f, capture));
  };
  const palette = (id, ...contenu) => {
    const p = doc.createXULElement("panel");
    p.id = id;
    p.className = "ol-palette";
    p.setAttribute("type", "arrow");
    p.setAttribute("noautofocus", "true"); // le texte sélectionné dans le mail le reste
    const boite = html("div", "ol-palette-boite");
    boite.append(...contenu);
    boite.addEventListener("mousedown", event => !event.target.closest("input, textarea, menulist") && event.preventDefault());
    p.append(boite);
    $("mainPopupSet").append(p);
    annuler.push(() => p.remove());
    return p;
  };
  const fermerPuis = (p, agir) => {
    p.hidePopup();
    $("messageEditor").focus();
    agir();
  };
  const executer = (commande, valeur) => win.GetCurrentEditor().document.execCommand(commande, false, valeur);
  const carre = (couleur, titre = couleur) => {
    const b = html("button", "ol-couleur");
    b.style.setProperty("--couleur", couleur);
    b.dataset.couleur = couleur;
    b.title = titre;
    b.setAttribute("aria-label", titre);
    return b;
  };
  const ligne = (classe, texte) => html("button", `ol-palette-ligne ${classe}`, texte);

  // Couleur du texte
  const grillesCouleurs = () => {
    const theme = html("div", "ol-couleurs ol-couleurs-theme");
    const colonnes = COULEURS_THEME.map((c, i) => [c, ...nuances(c, i)]);
    for (let r = 0; r < 6; r++) {
      theme.append(...colonnes.map(col => carre(col[r])));
    }
    const standard = html("div", "ol-couleurs");
    const noms = t("colorNames").split(",");
    standard.append(...COULEURS_STANDARD.map((c, i) => carre(c, noms[i])));
    return [html("div", "ol-palette-titre", t("themeColors")), theme, html("div", "ol-palette-titre", t("standardColors")), standard];
  };
  const auto = ligne("ol-auto", t("autoColor"));
  const plusTexte = ligne("ol-plus", t("moreColors"));
  const pTexte = palette("ol-palette-texte", auto, ...grillesCouleurs(), plusTexte);
  const colorer = couleur => {
    if (couleur) {
      executer("foreColor", couleur);
    } else {
      win.EditorRemoveTextProperty("font", "color");
    }
    win.goUpdateCommandState("cmd_fontColor");
  };
  pTexte.addEventListener("click", event => {
    const c = event.target.dataset?.couleur;
    if (c || event.target == auto) {
      fermerPuis(pTexte, () => colorer(c));
    } else if (event.target == plusTexte) {
      fermerPuis(pTexte, () => win.EditorSelectColor("Text", null));
    }
  });

  // Surlignage : la barre sous l'icône garde la dernière couleur choisie
  const grille = html("div", "ol-couleurs ol-surlignages");
  grille.append(...SURLIGNAGES.map(c => carre(c)));
  const aucun = ligne("ol-aucun", t("noHighlight"));
  const plusFond = ligne("ol-plus", t("moreColors"));
  const pFond = palette("ol-palette-fond", html("div", "ol-palette-titre", t("highlight")), grille, aucun, plusFond);
  pFond.addEventListener("click", event => {
    const c = event.target.dataset?.couleur;
    if (c) {
      $("ColorButtons").style.setProperty("--ol-surlignage", c);
      fermerPuis(pFond, () => executer("hiliteColor", c));
    } else if (event.target == aucun) {
      fermerPuis(pFond, () => {
        if (win.GetCurrentEditor().selection.isCollapsed) {
          win.EditorRemoveTextProperty("font", "bgcolor"); // la suite de la frappe, sans surlignage
        } else {
          executer("hiliteColor", "transparent");
        }
      });
    } else if (event.target == plusFond) {
      fermerPuis(pFond, () => win.EditorSelectColor("Highlight", null));
    }
  });
  annuler.push(() => $("ColorButtons").style.removeProperty("--ol-surlignage"));

  for (const [id, p, titre] of [["TextColorButton", pTexte, "textColor"], ["BackgroundColorButton", pFond, "highlight"]]) {
    const b = $(id);
    const infobulle = b.getAttribute("tooltiptext");
    b.setAttribute("tooltiptext", t(titre));
    annuler.push(() => b.setAttribute("tooltiptext", infobulle));
  }
  ecouter($("ColorButtons"), "click", event => {
    const b = event.target.closest?.(".color-button");
    if (!b || event.button) {
      return;
    }
    event.stopPropagation(); // la boîte de dialogue d'origine ne s'ouvre pas
    if (!b.hasAttribute("disabled")) {
      (b.id == "TextColorButton" ? pTexte : pFond).openPopup(b, "after_start");
    }
  }, true);

  // Emoji : tous, par catégories, avec recherche. La liste n'est lue qu'à la première ouverture.
  const cherche = html("input", "ol-champ");
  cherche.type = "search";
  cherche.placeholder = t("emojiSearch");
  cherche.setAttribute("aria-label", t("emojiSearch"));
  const onglets = html("div", "ol-emoji-onglets");
  const defile = html("div", "ol-emoji-liste");
  const pEmoji = palette("ol-palette-emoji", cherche, onglets, defile);
  pEmoji.removeAttribute("noautofocus");
  const recents = () => {
    try {
      return JSON.parse(Services.prefs.getStringPref(PREF_EMOJI, "[]"));
    } catch (e) {
      return [];
    }
  };
  const bloc = (titre, liste) => {
    const g = html("div", "ol-emoji");
    for (const [e, nom] of liste) {
      const b = html("button", "ol-e", e);
      b.title = nom;
      b.setAttribute("aria-label", nom);
      g.append(b);
    }
    const s = html("section", "ol-emoji-bloc");
    s.append(html("div", "ol-palette-titre", titre), g);
    return s;
  };
  const sansAccent = x => x.toLowerCase().replaceAll("œ", "oe").replaceAll("æ", "ae").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("’", "'").replaceAll("-", " ");
  let emojis = null;
  let blocs = [];
  let resultats = null;
  let lecture = null; // une seule, même si on clique deux fois
  const preparerEmojis = async () => {
    const lus = await (lecture ??= moi.readJSON(`emoji/${notreLangue() ?? "en"}.json`));
    if (!emojis) {
      emojis = lus;
      for (const e of emojis) {
        e.push(sansAccent(`${e[1]} ${e[2]}`));
      }
      const groupesEmoji = t("emojiGroups").split(",");
      for (const g of [0, 1, 3, 4, 5, 6, 7, 8, 9]) {
        const liste = emojis.filter(e => e[3] == g);
        const s = bloc(groupesEmoji[g], liste);
        const o = html("button", "ol-emoji-onglet", liste[0][0]);
        o.title = groupesEmoji[g];
        o.addEventListener("click", () => {
          chercher("");
          defile.scrollTop += s.getBoundingClientRect().top - defile.getBoundingClientRect().top;
        });
        onglets.append(o);
        blocs.push(s);
      }
      defile.append(...blocs);
    }
    blocs[-1]?.remove();
    const derniers = recents().map(x => emojis.find(e => e[0] == x)).filter(Boolean);
    if (derniers.length) {
      blocs[-1] = bloc(t("emojiRecent"), derniers);
      defile.prepend(blocs[-1]);
    }
    chercher("");
    defile.scrollTop = 0;
  };
  const chercher = texte => {
    if (cherche.value != texte) {
      cherche.value = texte;
    }
    resultats?.remove();
    resultats = null;
    const mots = sansAccent(texte).split(/\s+/).filter(Boolean);
    defile.toggleAttribute("recherche", !!mots.length);
    if (mots.length) {
      // Un mot doit commencer comme celui tapé ; les noms passent avant les mots-clés.
      const trouve = emojis.filter(e => mots.every(m => ` ${e[4]}`.includes(` ${m}`)));
      const rang = e => (mots.every(m => ` ${sansAccent(e[1])}`.includes(` ${m}`)) ? 0 : 1);
      resultats = trouve.length ? bloc("", trouve.sort((x, y) => rang(x) - rang(y))) : html("div", "ol-aide", t("emojiNone"));
      resultats.classList.add("ol-resultats");
      defile.append(resultats);
      defile.scrollTop = 0;
    }
  };
  const choisirEmoji = e => {
    Services.prefs.setStringPref(PREF_EMOJI, JSON.stringify([e, ...recents().filter(x => x != e)].slice(0, 18)));
    fermerPuis(pEmoji, () => win.GetCurrentEditor().insertText(e));
  };
  cherche.addEventListener("input", () => chercher(cherche.value));
  cherche.addEventListener("keydown", event => {
    const premier = resultats?.querySelector(".ol-e");
    if (event.key == "Enter" && premier) {
      event.preventDefault();
      choisirEmoji(premier.textContent);
    }
  });
  defile.addEventListener("click", event => event.target.classList.contains("ol-e") && choisirEmoji(event.target.textContent));
  pEmoji.addEventListener("popupshown", () => cherche.focus());
  ecouter($("smileyPopup"), "popupshowing", event => {
    if (event.target == $("smileyPopup")) {
      event.preventDefault();
      preparerEmojis()
        .then(() => pEmoji.openPopup($("smileButtonMenu"), "after_start"))
        .catch(e => console.error("LookLikeOutlook:", e));
    }
  });

  // Tableau : on choisit la taille en survolant la grille
  const LARGEUR = 10;
  const HAUTEUR = 8;
  const taille = html("div", "ol-palette-titre", t("insertTable"));
  const cases = html("div", "ol-cases");
  for (let i = 0; i < LARGEUR * HAUTEUR; i++) {
    const b = html("button", "");
    b.setAttribute("aria-label", `${(i % LARGEUR) + 1} × ${Math.floor(i / LARGEUR) + 1}`);
    cases.append(b);
  }
  const plusTableau = ligne("ol-plus", t("moreTable"));
  const pTableau = palette("ol-palette-tableau", taille, cases, plusTableau);
  const place = b => {
    const i = [...cases.children].indexOf(b);
    return i < 0 ? [0, 0] : [(i % LARGEUR) + 1, Math.floor(i / LARGEUR) + 1];
  };
  const montrer = (c, l) => {
    [...cases.children].forEach((b, i) => b.toggleAttribute("choisi", i % LARGEUR < c && Math.floor(i / LARGEUR) < l));
    taille.textContent = c ? `${t("table")} ${c} × ${l}` : t("insertTable");
  };
  cases.addEventListener("mouseover", event => montrer(...place(event.target)));
  pTableau.addEventListener("popupshowing", () => montrer(0, 0));
  pTableau.addEventListener("click", event => {
    const [c, l] = place(event.target);
    if (c) {
      const rangee = `<tr>${"<td><br></td>".repeat(c)}</tr>`;
      fermerPuis(pTableau, () => {
        const e = win.GetCurrentEditor();
        const deja = new Set(e.document.querySelectorAll("table"));
        e.insertHTML(`<table border="1" cellpadding="6" cellspacing="0" width="100%" style="border-collapse: collapse;"><tbody>${rangee.repeat(l)}</tbody></table>`);
        const case1 = [...e.document.querySelectorAll("table")].find(x => !deja.has(x))?.querySelector("td");
        case1 && e.selection.collapse(case1, 0);
      });
    } else if (event.target == plusTableau) {
      fermerPuis(pTableau, () => win.goDoCommand("cmd_table"));
    }
  });

  // Lien : texte et adresse, sous le bouton
  const champ = cle => {
    const l = html("label", "ol-champ-bloc", t(cle));
    const x = html("input", "ol-champ");
    x.type = "text";
    l.append(x);
    return [l, x];
  };
  const [lTexte, texteLien] = champ("linkText");
  const [lAdresse, adresse] = champ("linkAddress");
  adresse.placeholder = "https://";
  const poserLien = html("button", "ol-valider", t("ok"));
  const oterLien = html("button", "ol-secondaire", t("linkRemove"));
  const bas = html("div", "ol-palette-bas");
  bas.append(poserLien, oterLien);
  const pLien = palette("ol-palette-lien", lTexte, lAdresse, bas);
  pLien.removeAttribute("noautofocus");
  let lien = null;
  let texteAvant = "";
  let texteMontre = "";
  const ouvrirLien = b => {
    const e = win.GetCurrentEditor();
    lien = e.getElementOrParentByTagName("href", null) ?? e.getSelectedElement("href");
    texteAvant = lien ? lien.textContent : String(e.document.defaultView.getSelection());
    lTexte.hidden = !!(e.getSelectedElement("img") || lien?.querySelector("img"));
    texteLien.value = texteAvant;
    texteMontre = texteLien.value; // le champ a retiré les retours à la ligne
    adresse.removeAttribute("ol-faux");
    adresse.value = lien?.getAttribute("href") ?? (/^(https?:\/\/|www\.)\S+$/i.test(texteAvant.trim()) ? texteAvant.trim() : "");
    oterLien.hidden = !lien;
    pLien.openPopup(b, "after_start");
  };
  pLien.addEventListener("popupshown", () => (texteAvant || lTexte.hidden ? adresse : texteLien).focus());
  adresse.addEventListener("input", () => adresse.removeAttribute("ol-faux"));
  /** « exemple.fr » devient https://exemple.fr, « a@b.fr » devient mailto:a@b.fr, un chemin devient file:… */
  const completer = x => {
    const genre = x.match(/^([a-z][a-z0-9+.-]*):/i)?.[1].toLowerCase();
    if (/^(javascript|data|vbscript|blob|chrome|resource|about|view-source)$/.test(genre)) {
      return ""; // rien à faire dans un mail
    }
    if (/^[a-z]:[\\/]/i.test(x)) {
      return `file:///${x.replaceAll("\\", "/")}`;
    }
    if (x.startsWith("\\\\")) {
      return `file:${x.replaceAll("\\", "/")}`;
    }
    if (x.startsWith("//")) {
      return `https:${x}`;
    }
    // « exemple.fr:8080 » est un site et son port, « sms:0612 » une adresse complète.
    const port = /^[^/]+:\d{1,5}(\/|$)/.test(x) && !/^(sms|tel|callto|sip|skype|facetime|whatsapp)$/.test(genre);
    if (x.startsWith("#") || (genre && !port)) {
      return x;
    }
    return /^[^\s/]+@[^\s/]+$/.test(x) ? `mailto:${x}` : `https://${x}`;
  };
  const appliquerLien = () => {
    const url = adresse.value.trim() && completer(adresse.value.trim());
    if (!url) {
      adresse.toggleAttribute("ol-faux", true);
      adresse.focus();
      return;
    }
    fermerPuis(pLien, () => {
      const e = win.GetCurrentEditor();
      const texte = texteLien.value.trim();
      const change = !lTexte.hidden && texte && texte != texteMontre.trim();
      e.beginTransaction();
      try {
        if (lien?.isConnected) {
          e.setAttribute(lien, "href", url);
          if (change) {
            e.selectElement(lien);
          }
        }
        if (change || (!lien && !texteAvant && !lTexte.hidden)) {
          const a = e.createElementWithDefaults("a");
          a.setAttribute("href", url);
          a.textContent = texte || adresse.value.trim();
          e.insertElementAtSelection(a, true);
        } else if (!lien) {
          executer("createLink", url);
        }
      } finally {
        e.endTransaction();
      }
    });
  };
  poserLien.addEventListener("click", appliquerLien);
  oterLien.addEventListener("click", () =>
    fermerPuis(pLien, () => {
      win.GetCurrentEditor().selectElement(lien);
      executer("unlink");
    })
  );
  pLien.addEventListener("keydown", event => {
    if (event.key == "Enter" && event.target.localName == "input") {
      event.preventDefault();
      appliquerLien();
    }
  });

  // Chaque police s'affiche avec son propre dessin
  ecouter($("FontFacePopup"), "popupshowing", () => {
    for (const m of $("FontFacePopup").children) {
      if (m.value && !m.style.fontFamily) {
        m.style.fontFamily = m.value;
      }
    }
  });
  annuler.push(() => [...$("FontFacePopup").children].forEach(m => m.style.removeProperty("font-family")));
  const images = charge.creerImages(win, t, { annuler, palette, html, ligne, grillesCouleurs, ecouter, lier: ouvrirLien });
  const paragraphe = charge.creerParagraphe(win, t, { palette, html });
  const police = charge.creerPolice(win, t, { palette, html, grillesCouleurs });
  return { annuler, images, paragraphe, police, ouvrirLien, ouvrirTableau: b => pTableau.openPopup(b, "after_start") };
}

/**
 * Réponse façon Outlook : on écrit en haut (signature comprise), puis un trait,
 * De / Envoyé / À / Objet, et le mail d'origine en dessous.
 * Les repères de Thunderbird (moz-cite-prefix, blockquote cite) sont gardés : la
 * vérification d'orthographe et le rappel de pièce jointe continuent d'ignorer la citation,
 * et l'en-tête avec elle puisqu'il est posé dedans.
 */
function citerEnDessous(win) {
  const c = win.gMsgCompose;
  const T = Ci.nsIMsgCompType;
  const reponses = [T.Reply, T.ReplyAll, T.ReplyToSender, T.ReplyToGroup, T.ReplyToSenderAndGroup, T.ReplyToList];
  const transfert = c?.type == T.ForwardInline;
  if (!c?.composeHTML || !(transfert || reponses.includes(c.type)) || !Services.prefs.getBoolPref(PREF_CITATION, true)) {
    return;
  }
  const editeur = win.GetCurrentEditor();
  const page = editeur.document;
  const corps = page.body;
  const tableau = transfert && corps.querySelector(":scope > .moz-forward-container > table.moz-email-headers-table");
  const entete = transfert ? tableau && page.createElement("div") : corps.querySelector(":scope > .moz-cite-prefix");
  const citations = corps.querySelectorAll(`:scope > ${transfert ? ".moz-forward-container" : "blockquote[type=cite]"}`);
  const uri = c.originalMsgURI;
  const mail = uri && MailServices.messageServiceFromURI(uri).messageURIToMsgHdr(uri);
  if (!entete || citations.length != 1 || !mail) {
    return;
  }
  const [citation] = citations;
  const decoder = x => MailServices.mimeConverter.decodeMimeHeader(x, null, false, true);
  const lignes = [
    ["hFrom", mail.mime2DecodedAuthor],
    ["hSent", new Date(mail.date / 1000).toLocaleString(Services.locale.appLocaleAsBCP47, { dateStyle: "full", timeStyle: "short" })],
    ["hTo", mail.mime2DecodedRecipients],
    ["hCc", mail.ccList && decoder(mail.ccList)],
    ["hSubject", (mail.flags & Ci.nsMsgMessageFlags.HasRe ? "Re: " : "") + mail.mime2DecodedSubject],
  ].filter(l => l[1]);

  // Traduit par nous, sinon avec les mots de Thunderbird.
  const mots = notreLangue() ? null : Services.strings.createBundle("chrome://messenger/locale/mime.properties");
  const NUMEROS = { hFrom: 1009, hSent: 1007, hTo: 1012, hCc: 1013, hSubject: 1000 };
  const libelle = cle => {
    try {
      return mots ? `${mots.GetStringFromID(NUMEROS[cle]).trim()}:` : t(cle);
    } catch (e) {
      return t(cle);
    }
  };

  editeur.enableUndo(false);
  try {
    if (transfert) {
      // « -------- Message transféré -------- », le tableau des en-têtes et les lignes vides autour laissent la place.
      while (tableau.previousSibling) {
        tableau.previousSibling.remove();
      }
      while (tableau.nextSibling && (tableau.nextSibling.nodeName == "BR" || (tableau.nextSibling.nodeType == 3 && !tableau.nextSibling.data.trim()))) {
        tableau.nextSibling.remove();
      }
      tableau.remove();
    }
    // Dans la citation, l'orthographe et le rappel de pièce jointe ne regardent pas ce bloc.
    citation.prepend(entete);
    entete.replaceChildren();
    entete.setAttribute("style", "border-top: 1px solid #b5b5b5; margin-top: 28px; padding-top: 10px; margin-bottom: 16px;");
    lignes.forEach(([cle, valeur], i) => {
      const titre = page.createElement("b");
      titre.textContent = libelle(cle);
      entete.append(...(i ? [page.createElement("br")] : []), titre, ` ${valeur}`);
    });
    // Sans « color », Thunderbird affiche tout l'historique en bleu chez qui le reçoit.
    transfert || citation.setAttribute("style", "border: none; margin: 0; padding: 0; color: inherit;");
    for (const pre of citation.querySelectorAll("pre.moz-quote-pre")) {
      pre.setAttribute("style", "font-family: inherit; white-space: pre-wrap; margin: 0;");
    }

    // Lignes vides et signature placées après la citation : on remonte la signature, on ôte le vide.
    const signature = corps.querySelector(":scope > .moz-signature");
    const vide = n => !n.textContent.trim() && !n.querySelector?.("img, table, hr") && n.nodeName != "IMG";
    for (const n of [...corps.childNodes]) {
      if (n != signature && n != citation && vide(n)) {
        n.remove();
      }
    }
    if (signature && citation.compareDocumentPosition(signature) & page.DOCUMENT_POSITION_FOLLOWING) {
      citation.before(signature);
    }
    win.olCitation = citation;
    const paragraphe = Services.prefs.getBoolPref("mail.compose.default_to_paragraph", true);
    const debut = editeur.createElementWithDefaults(paragraphe ? "p" : "div");
    debut.append(editeur.createElementWithDefaults("br"));
    corps.prepend(debut);
    editeur.selection.collapse(debut, 0);
  } finally {
    editeur.enableUndo(true);
    editeur.resetModificationCount();
  }
  win.document.getElementById("messageEditor").contentWindow.scrollTo(0, 0);
}

// Thunderbird entoure de pointillés rouges tout tableau sans bordure pendant la rédaction.
// Ici : rien dans une signature, un gris discret ailleurs. Feuille « utilisateur » : elle passe
// devant le style d'édition de Thunderbird, mais derrière toute vraie bordure du mail.
const REPERES = "data:text/css," + encodeURIComponent(`
  table:is([empty-cells], [border="0"], :not([border])),
  table:is([border="0"], :not([border])) > tr > :is(td, th),
  table:is([border="0"], :not([border])) > :is(thead, tbody, tfoot) > tr > :is(td, th) { border: 1px dotted #c8c8c8; }
  .moz-signature table:is([empty-cells], [border="0"], :not([border])),
  .moz-signature table:is([border="0"], :not([border])) > tr > :is(td, th),
  .moz-signature table:is([border="0"], :not([border])) > :is(thead, tbody, tfoot) > tr > :is(td, th) { border: none; }
`);

// En mode sombre, Thunderbird peint les mails et la rédaction plus foncés que le volet qui les entoure : même fond partout.
// Seuls les mails sont visés, pas les pages de Thunderbird ni du web. Sans « !important » : un mail garde les couleurs qu'il impose.
const fondMails = (clair, sombre) => Services.io.newURI("data:text/css," + encodeURIComponent(`
  @-moz-document regexp("(?!(chrome|about|resource|moz-extension|https?|data|blob):).*") {
    :root { --color-gray-90: ${sombre?.papier ?? "#292929"} !important; }
    ${clair ? `@media screen and (prefers-color-scheme: light) { body { background-color: ${clair.papier}; color: ${clair.encre}; } }` : ""}
  }
`));
/** La rédaction : Thunderbird y impose son propre gris en sombre. */
const fondRedaction = () => {
  const [clair, sombre] = ["clair", "sombre"].map(charge.couleursMails);
  return "data:text/css," + encodeURIComponent(`
    ${clair ? `@media (prefers-color-scheme: light) { body { background-color: ${clair.papier}; color: ${clair.encre}; } }` : ""}
    @media (prefers-color-scheme: dark) { body:not([bgcolor], [style*="background"]) { background-color: ${sombre?.papier ?? "#292929"} !important; } }
  `);
};

/** En sombre : le message tel qu'il se lira sur du blanc. Une feuille de style, rien n'est écrit dans le mail ; il garde les couleurs qu'il impose. */
const fondBlanc = corps => "data:text/css," + encodeURIComponent(`
  @media (prefers-color-scheme: dark) {
    :root { color-scheme: light !important; background-color: #ffffff !important; }
    ${corps?.bgColor || corps?.style.background || corps?.style.backgroundColor ? "" : "body { background-color: #ffffff !important; }"}
    ${corps?.text || corps?.style.color ? "" : "body { color: #000000 !important; }"}
    span[_moz_quote="true"] { color: #1373d9 !important; }
    :any-link { color: #0000ee; } /* sans « !important » : un lien garde la couleur que le mail lui donne */
  }
`);

/** Le bouton « Fond blanc », en haut à côté de « Contacts ». Il ne se voit qu'en sombre (outlook.css) et vaut pour cette fenêtre. */
function creerFondBlanc(win, annuler) {
  const doc = win.document;
  const barre = doc.getElementById("composeToolbar2");
  if (!barre) {
    return;
  }
  const b = doc.createXULElement("toolbarbutton");
  b.id = "ol-fond-blanc";
  b.className = "toolbarbutton-1";
  b.setAttribute("skipintoolbarset", "true"); // « Personnaliser » ne doit pas l'enregistrer
  const dire = () => {
    b.setAttribute("label", t(win.olFondBlanc ? "darkPage" : "whitePage"));
    b.setAttribute("tooltiptext", t(win.olFondBlanc ? "darkPageTip" : "whitePageTip"));
    b.toggleAttribute("ol-blanc", !!win.olFondBlanc);
  };
  b.addEventListener("command", () => {
    win.olFondBlanc = !win.olFondBlanc;
    retenirMail(win);
    win.olPeindreFond?.();
    dire();
  });
  dire();
  const contacts = barre.querySelector("#button-contacts");
  contacts ? contacts.after(b) : barre.append(b);
  annuler.push(() => b.remove(), () => delete win.olFondBlanc);
}

function adoucirReperes(win) {
  const u = win.GetCurrentEditor()?.document?.defaultView?.windowUtils;
  if (!u) {
    return () => {};
  }
  u.loadSheetUsingURIString(REPERES, u.USER_SHEET);
  let fond = null;
  win.olPeindreFond = () => {
    const voulu = win.olFondBlanc ? fondBlanc(win.GetCurrentEditor()?.document.body) : fondRedaction();
    if (voulu != fond) {
      fond && u.removeSheetUsingURIString(fond, u.USER_SHEET);
      u.loadSheetUsingURIString((fond = voulu), u.USER_SHEET);
    }
  };
  win.olPeindreFond();
  return () => {
    delete win.olPeindreFond;
    u.removeSheetUsingURIString(fond, u.USER_SHEET);
    u.removeSheetUsingURIString(REPERES, u.USER_SHEET);
  };
}

/** Textes où un caractère invisible accompagne d'autres caractères : seul, il tient une ligne vide ouverte. */
function noeudsReperes(corps) {
  const marche = corps.ownerDocument.createTreeWalker(corps, 4);
  const liste = [];
  while (marche.nextNode()) {
    if (/\u200b/.test(marche.currentNode.data) && marche.currentNode.data.replaceAll("\u200b", "")) {
      liste.push(marche.currentNode);
    }
  }
  return liste;
}

function habillerRedaction(win, annuler) {
  const doc = win.document;
  const html = (nom, classe, texte = "") => {
    const e = doc.createElementNS("http://www.w3.org/1999/xhtml", nom);
    e.className = classe;
    e.textContent = texte;
    if (nom == "button") {
      e.type = "button";
    }
    return e;
  };
  const lance = commande => win.goDoCommand(commande);

  // Envoyer + flèche, à gauche de l'expéditeur. Ce sont les commandes de Thunderbird.
  const boite = html("div", "ol-envoi");
  const envoyer = html("button", "ol-envoyer", t("send"));
  const fleche = html("button", "ol-envoyer-plus");
  fleche.title = t("moreSend");
  boite.append(envoyer, fleche);
  envoyer.addEventListener("click", () => lance("cmd_sendButton"));
  const menu = doc.createXULElement("menupopup");
  for (const [texte, commande] of [[t("sendNow"), "cmd_sendNow"], [t("sendLater"), "cmd_sendLater"]]) {
    const m = doc.createXULElement("menuitem");
    m.setAttribute("label", texte);
    m.addEventListener("command", () => lance(commande));
    menu.append(m);
  }
  menu.addEventListener("popupshowing", () => {
    menu.firstChild.disabled = Services.io.offline; // rien ne part tout de suite sans connexion
  });
  doc.getElementById("mainPopupSet").append(menu);
  fleche.addEventListener("click", () => menu.openPopup(fleche, "after_start"));

  const ligne = doc.getElementById("top-gradient-box");
  ligne.prepend(boite);
  const ignorer = html("button", "ol-ignorer", t("discard"));
  ignorer.title = t("discardTitle");
  ignorer.addEventListener("click", () => lance("cmd_close"));
  ligne.append(ignorer);
  annuler.push(() => boite.remove(), () => menu.remove(), () => ignorer.remove());

  // Le bouton suit l'état de celui de Thunderbird (destinataire manquant, hors ligne…).
  const source = doc.getElementById("cmd_sendButton");
  const maj = () => {
    envoyer.disabled = fleche.disabled = source.hasAttribute("disabled") && source.getAttribute("disabled") != "false";
    envoyer.textContent = Services.io.offline ? t("sendLater") : t("send");
  };
  const guetteur = new win.MutationObserver(maj);
  guetteur.observe(source, { attributes: true });
  Services.obs.addObserver(maj, "network:offline-status-changed");
  annuler.push(() => Services.obs.removeObserver(maj, "network:offline-status-changed"));
  annuler.push(() => guetteur.disconnect());
  maj();

  // « Pour », « Copie à »… ouvrent les contacts, comme dans Outlook.
  const surClic = event => {
    if (event.target.closest?.(".address-label-container") && !event.button) {
      win.toggleContactsSidebar();
    }
  };
  const zone = doc.getElementById("recipientsContainer");
  zone.addEventListener("click", surClic);
  annuler.push(() => zone.removeEventListener("click", surClic));

  // Une croix dans chaque destinataire. Le retrait passe par Thunderbird, comme un clic du milieu.
  const croix = () => {
    for (const pill of zone.querySelectorAll("mail-address-pill")) {
      if (!pill.querySelector(".ol-croix")) {
        const x = html("button", "ol-croix");
        x.tabIndex = -1;
        x.title = t("remove");
        pill.append(x);
      }
    }
  };
  const surCroix = event => {
    const pill = event.target.classList?.contains("ol-croix") && event.target.closest("mail-address-pill");
    if (!pill) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    if (event.type == "click" && !event.button) {
      zone.deselectAllPills();
      pill.toggleAttribute("selected", true);
      zone.removeSelectedPills();
    }
  };
  const suivi = new win.MutationObserver(croix);
  suivi.observe(zone, { childList: true, subtree: true });
  croix();
  for (const type of ["mousedown", "click", "dblclick"]) {
    zone.addEventListener(type, surCroix, true);
    annuler.push(() => zone.removeEventListener(type, surCroix, true));
  }
  annuler.push(() => suivi.disconnect(), () => zone.querySelectorAll(".ol-croix").forEach(x => x.remove()));

  // Les étiquettes courtes d'Outlook : À, Cc, Cci.
  if (notreLangue()) {
    const poser = () => {
      for (const [id, cle] of [["toAddrLabel", "to"], ["ccAddrLabel", "cc"], ["bccAddrLabel", "bcc"]]) {
        const e = doc.getElementById(id);
        if (e && e.getAttribute("value") != t(cle)) {
          e.setAttribute("ol-avant", e.getAttribute("value") ?? "");
          e.setAttribute("value", t(cle));
        }
      }
      for (const [id, cle] of [["addr_toShowAddressRowButton", "to"], ["addr_ccShowAddressRowButton", "cc"], ["addr_bccShowAddressRowButton", "bcc"]]) {
        const e = doc.getElementById(id);
        if (e && e.textContent != t(cle)) {
          e.setAttribute("ol-avant", e.textContent);
          e.textContent = t(cle);
        }
      }
    };
    const veille = new win.MutationObserver(poser);
    veille.observe(doc.getElementById("MsgHeadersToolbar"), { subtree: true, childList: true, attributes: true, attributeFilter: ["value"] });
    poser();
    annuler.push(() => {
      veille.disconnect();
      for (const e of doc.querySelectorAll("[ol-avant]")) {
        if (e.localName == "button") {
          e.textContent = e.getAttribute("ol-avant");
        } else {
          e.setAttribute("value", e.getAttribute("ol-avant"));
        }
        e.removeAttribute("ol-avant");
      }
    });
  }

  // Pièces jointes : une flèche sur chaque fichier ouvre le menu de Thunderbird (ouvrir, renommer, retirer…).
  const pieces = doc.getElementById("attachmentBucket");
  const fleches = () => {
    for (const piece of pieces.querySelectorAll(".attachmentItem")) {
      if (!piece.querySelector(".ol-piece-menu")) {
        const b = html("button", "ol-piece-menu");
        b.tabIndex = -1;
        b.title = t("fileOptions");
        piece.append(b);
      }
    }
  };
  const surFleche = event => {
    const b = event.target.closest?.(".ol-piece-menu");
    if (!b || event.button) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    if (event.type == "click") {
      pieces.focus();
      pieces.selectItem(b.closest(".attachmentItem"));
      doc.getElementById("msgComposeAttachmentItemContext").openPopup(b, "after_end");
    }
  };
  const suiviPieces = new win.MutationObserver(fleches);
  suiviPieces.observe(pieces, { childList: true, subtree: true });
  fleches();
  for (const type of ["mousedown", "click", "dblclick"]) {
    pieces.addEventListener(type, surFleche, true);
    annuler.push(() => pieces.removeEventListener(type, surFleche, true));
  }
  annuler.push(() => suiviPieces.disconnect(), () => pieces.querySelectorAll(".ol-piece-menu").forEach(b => b.remove()));

  const menus = faireMenus(win);
  annuler.push(() => defaire(menus.annuler), ...faireRuban(win, lance, menus), () => doc.getElementById("ol-menu-signature")?.remove());
  charge.creerDelaiEnvoi(win, t, { annuler, envelopper });
  creerFondBlanc(win, annuler);
  const COMMANDES = "#FormatToolbar :is(.ol-r-groupe :is(toolbarbutton, menulist, .color-button), #ol-r-fold)";
  charge.creerTouches(win, { annuler, contenu: () => [envoyer, fleche, ...doc.querySelectorAll(COMMANDES)].filter(e => !e.parentElement.closest("toolbarbutton, menulist")) });
  const surCorps = () => {
    annuler.push(adoucirReperes(win), charge.brancherMentions(win, t, { initiales, peindre }));
    if (win.gMsgCompose.composeHTML) {
      menus.images.brancher();
      annuler.push(charge.brancherPuces(win, t), charge.brancherLiens(win, t)); // dans cet ordre : sur Entrée, la puce d'abord
    }
  };
  annuler.push(
    envelopper(win.stateListener, "NotifyComposeBodyReady", avant => function (...args) {
      avant.apply(this, args);
      try {
        surCorps();
        citerEnDessous(win);
      } catch (e) {
        console.error("LookLikeOutlook:", e); // la citation d'origine reste en place
      }
    })
  );

  // Un autre expéditeur : Thunderbird range sa signature tout en bas, on la remonte sous le texte.
  const surExpediteur = () => {
    const e = win.GetCurrentEditor();
    const citation = win.olCitation;
    const s = citation?.isConnected && [...e.document.body.querySelectorAll(":scope > .moz-signature")].at(-1);
    if (s && citation.compareDocumentPosition(s) & 4 /* après */) {
      const avant = s.previousSibling;
      e.beginTransaction();
      try {
        e.insertNode(s.cloneNode(true), citation.parentNode, [...citation.parentNode.childNodes].indexOf(citation));
        e.deleteNode(s);
        if (avant?.nodeName == "BR" && avant != citation) {
          e.deleteNode(avant);
        }
      } finally {
        e.endTransaction();
      }
    }
  };
  win.addEventListener("compose-from-changed", surExpediteur);
  annuler.push(() => win.removeEventListener("compose-from-changed", surExpediteur), () => delete win.olCitation);

  // Le repère invisible de la fenêtre « Police » ne part pas avec le message.
  const surEnvoi = () => {
    for (const n of noeudsReperes(win.GetCurrentEditor().document.body)) {
      n.data = n.data.replaceAll("\u200b", "");
    }
  };
  win.addEventListener("compose-send-message", surEnvoi);
  annuler.push(() => win.removeEventListener("compose-send-message", surEnvoi));

  // Message déjà ouvert quand l'extension arrive : le signal ci-dessus est passé.
  if (win.gMsgCompose?.editor && win.GetCurrentEditor()?.document?.body?.isContentEditable !== undefined && doc.readyState == "complete") {
    try {
      surCorps();
    } catch (e) {
      console.error("LookLikeOutlook:", e);
    }
  }

  const objet = doc.getElementById("msgSubject");
  objet.setAttribute("placeholder", t("addSubject"));
  annuler.push(() => objet.removeAttribute("placeholder"));
  doc.documentElement.toggleAttribute("ol-redaction", true);
  annuler.push(() => doc.documentElement.removeAttribute("ol-redaction"));
  return { annuler };
}

// ---------------------------------------------------------------- Agenda et contacts

/** Évènement ou tâche : les intitulés perdent leur « : » final, comme dans Outlook. */
function habillerEvenement(win, annuler) {
  for (const e of win.document.querySelectorAll("#event-grid th label, #event-grid-tabs > tab")) {
    const nom = e.localName == "tab" ? "label" : "value";
    const avant = e.getAttribute(nom);
    if (/\s*:$/.test(avant ?? "")) {
      e.setAttribute(nom, avant.replace(/\s*:$/, ""));
      annuler.push(() => e.setAttribute(nom, avant));
    }
  }
  charge.creerDisponibilite(win, t, { annuler, envelopper });
  charge.completerCategories(win, { annuler, envelopper });
  charge.creerEvenement(win, t, { annuler, envelopper });
  return { annuler };
}

/** Contacts sans photo : leurs initiales sur la même couleur que dans la liste des messages. */
function habillerContacts(win) {
  const doc = win.document;
  const avatars = () => doc.querySelectorAll("contact-avatar");
  const annuler = [
    envelopper(win.customElements.get("contact-avatar").prototype, "setData", avant => function (donnees = {}) {
      avant.call(this, donnees);
      const lettres = this.shadowRoot?.querySelector("span:not([hidden])");
      const nom = donnees.recipient || donnees.card?.displayName || donnees.card?.primaryEmail;
      this.toggleAttribute("ol-initiales", !!(lettres && nom));
      if (lettres && nom) {
        lettres.textContent = initiales(nom);
        peindre(this, nom);
      } else {
        this.removeAttribute("style");
      }
    }),
    envelopper(win.detailsPane, "fillContactDetails", avant => function (element, card) {
      avant.call(this, element, card);
      const nom = element.querySelector(".contact-heading-name").textContent || card.primaryEmail;
      if (!card.photoURL && nom) {
        const [fond, encre] = couleur(nom);
        const texte = initiales(nom).replace(/[&<]/g, "");
        element.querySelector(".contact-photo").src =
          "data:image/svg+xml," +
          encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><style>rect{fill:${fond}}text{fill:${encre}}@media (prefers-color-scheme:dark){rect{fill:${encre}}text{fill:${fond}}}</style><rect width="96" height="96"/><text x="48" y="60" text-anchor="middle" font-family="Segoe UI, Helvetica Neue, sans-serif" font-size="34" font-weight="600">${texte}</text></svg>`
          );
      }
    }),
  ];
  // Carnet du Mac ou annuaire en lecture seule : Thunderbird cache « Modifier » sans rien dire.
  const note = doc.createElement("section");
  note.id = "ol-lecture-seule";
  const phrase = doc.createElement("p");
  const boutonNote = (cle, agir) => {
    const b = doc.createElement("button");
    b.type = "button";
    b.textContent = t(cle);
    b.addEventListener("click", agir);
    return b;
  };
  const ouvrirContacts = () => {
    // Par « open » : Thunderbird refuse cette adresse (le « : » y passe pour un port) et demanderait d'abord une autorisation.
    const id = encodeURIComponent(`${win.detailsPane.currentCard.UID.toUpperCase()}:ABPerson`);
    const open = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
    open.initWithPath("/usr/bin/open");
    const processus = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
    processus.init(open);
    processus.runAsync([`addressbook://${id}`], 1);
  };
  const dansContacts = boutonNote("editInContacts", ouvrirContacts);
  dansContacts.id = "ol-dans-contacts";
  const copier = boutonNote("copyToEdit", () => {
    // La copie s'ouvre dans le formulaire d'un nouveau contact : rien n'est créé si on annule.
    const { VCardProperties, VCardPropertyEntry } = ChromeUtils.importESModule("resource:///modules/VCardUtils.sys.mjs");
    const SOURCE = "x-looklikeoutlook-source";
    const { booksList, cardsPane, detailsPane } = win;
    const fiche = detailsPane.currentCard;
    booksList.selectedIndex = 0; // tous les carnets : la copie y sera visible
    for (const carnet of MailServices.ab.directories.filter(d => !d.readOnly && d.childCardCount)) {
      const deja = carnet.childCards.find(c => c.supportsVCard && c.vCardProperties.getFirstValue(SOURCE) == fiche.UID);
      if (deja) {
        cardsPane.cardsList.selectedIndex = cardsPane.cardsList.view.getIndexForUID(deja.UID);
        detailsPane.displayContact(deja);
        detailsPane.editCurrentContact();
        return;
      }
    }
    const vCard = fiche.supportsVCard
      ? VCardProperties.fromVCard(fiche.vCardProperties.toVCard())
      : VCardProperties.fromPropertyMap(new Map(Array.from(fiche.properties, p => [p.name, p.value])));
    vCard.clearValues("uid");
    vCard.clearValues(SOURCE);
    vCard.addEntry(new VCardPropertyEntry(SOURCE, {}, "text", fiche.UID)); // une seconde fois : la même copie, pas un doublon
    detailsPane.editNewContact(vCard.toVCard());
  });
  copier.id = "ol-copier-contact";
  note.append(phrase, dansContacts, copier);
  doc.getElementById("detailsActions").after(note);
  const estMac = carnet => carnet?.URI.startsWith("moz-abosxdirectory:");
  const noter = card => {
    const carnet = card && !card.isMailList ? MailServices.ab.getDirectoryFromUID(card.directoryUID) : null;
    note.hidden = !carnet?.readOnly || win.detailsPane.isEditing;
    if (!note.hidden) {
      phrase.textContent = t(estMac(carnet) ? "macContact" : "readOnlyContact", carnet.dirName);
      dansContacts.hidden = !estMac(carnet);
    }
  };
  annuler.push(
    envelopper(win.detailsPane, "displayContact", avant => function (card) {
      const r = avant.call(this, card);
      noter(this.currentCard);
      return r;
    }),
    envelopper(win.detailsPane, "displayCards", avant => function (...args) {
      const r = avant.apply(this, args);
      noter(this.currentCard);
      return r;
    }),
    envelopper(win.detailsPane, "editCurrent", avant => function (...args) {
      if (this.currentCard && !note.hidden) {
        return dansContacts.hidden ? copier.focus() : ouvrirContacts(); // double-clic, Entrée
      }
      return avant.apply(this, args);
    }),
    () => note.remove()
  );
  noter(win.detailsPane.currentCard);

  const refaire = () => {
    win.cardsPane.cardsList?.invalidate?.();
    if (win.detailsPane.currentCard && !win.detailsPane.isEditing) {
      win.detailsPane.displayContact(win.detailsPane.currentCard);
    }
  };
  annuler.push(() =>
    avatars().forEach(a => {
      a.removeAttribute("style");
      a.removeAttribute("ol-initiales");
    })
  );
  return { annuler, refaire };
}

// ---------------------------------------------------------------- Mise en place

const HABILLAGES = {
  "about:3pane": habillerListe,
  "about:message": habillerMessage,
  [DOC_PRINCIPAL]: habillerFenetre,
  "chrome://messenger/content/messageWindow.xhtml": (win, annuler) => {
    charge.creerRuban(win, t, { annuler });
    return { annuler };
  },
  "chrome://messenger/content/messengercompose/messengercompose.xhtml": habillerRedaction,
  "chrome://calendar/content/calendar-item-iframe.xhtml": habillerEvenement,
  "chrome://calendar/content/calendar-event-dialog-recurrence.xhtml": (win, annuler) => {
    charge.creerPeriodicite(win, { annuler });
    return { annuler };
  },
  "about:addressbook": habillerContacts,
};

/** Les réglages de la page de l'extension, partagés avec la page d'accueil. */
const REGLAGES = {
  cases: () => ({ citation: PREF_CITATION, sansTirets: PREF_SANS_TIRETS, puces: charge.PREF_PUCES, liens: charge.PREF_LIENS, mentions: charge.PREF_MENTIONS }),
  lire() {
    return {
      ...Object.fromEntries(Object.entries(this.cases()).map(([nom, pref]) => [nom, Services.prefs.getBoolPref(pref, true)])),
      touches: charge.touchesActives(),
      delai: charge.delaiEnvoi(),
      ruban: Services.prefs.getStringPref(charge.PREF_RUBAN, "classique"),
      densite: Services.prefs.getIntPref("mail.uidensity", 1),
      densiteDossiers: charge.lireDensiteDossiers(),
    };
  },
  ecrire(nom, valeur) {
    if (nom == "delai") {
      Services.prefs.setIntPref(charge.PREF_DELAI, Number(valeur));
      return;
    }
    if (nom == "ruban") {
      Services.prefs.setStringPref(charge.PREF_RUBAN, valeur == "simplifie" ? "simplifie" : "classique");
      return;
    }
    if (nom == "densite") {
      Services.prefs.setIntPref("mail.uidensity", Math.min(2, Number(valeur) || 0));
      return;
    }
    if (nom == "densiteDossiers") {
      charge.ecrireDensiteDossiers(valeur);
      return;
    }
    Services.prefs.setBoolPref(nom == "touches" ? charge.PREF_TOUCHES : this.cases()[nom], !!valeur);
    if (nom == "sansTirets") {
      Services.prefs.getDefaultBranch("").setBoolPref(PREF_TIRETS, !!valeur);
    }
  },
};

// Poser ou retirer une feuille refait l'éditeur d'une rédaction ouverte : il oublie que le mail a changé, et
// Thunderbird le fermerait sans proposer de l'enregistrer.
function retenirMail(win) {
  if (win.gMsgCompose?.bodyModified) {
    win.gContentChanged = true;
  }
}

var modernRibbon = class extends ExtensionCommon.ExtensionAPI {
  onStartup() {
    const { extension } = this;
    t = (cle, ...valeurs) => extension.localizeMessage(cle, valeurs);
    moi = extension;
    this.fenetres = new Map();
    this.prefsAvant = [];
    this.ressources = Services.io.getProtocolHandler("resource").QueryInterface(Ci.nsIResProtocolHandler);
    this.ressources.setSubstitution("modern-ribbon", extension.rootURI);
    for (const f of ["images.js", "paragraphe.js", "puces.js", "liens.js", "police.js", "palettes.js", "theme.js", "couleurs.js", "agenda.js", "fiche.js", "signes.js", "taches.js", "conversations.js", "dossiers.js", "evenement.js", "invitation.js", "ruban.js", "requete.js", "recherche.js", "envoi.js", "bloquer.js", "rapides.js", "mentions.js", "signature.js", "touches.js", "menus.js", "accueil.js"]) {
      Services.scriptloader.loadSubScriptWithOptions(`resource://modern-ribbon/api/${f}`, { target: charge, ignoreCache: true });
    }
    this.enleverTheme = charge.poserTheme(extension, () => this.changerPalette());
    this.suivi = [];
    charge.guetterSuivi(this.suivi);
    charge.guetterGroupement(this.suivi);
    this.styles = ["icones.css", "outlook.css", "agenda-contacts.css", "agenda.css", "taches.css", "ajouts.css"].map(f => `resource://modern-ribbon/${f}?${extension.version}`);
    this.styles.push(charge.FEUILLE_PALETTES); // après outlook.css, dont elle remplace les couleurs
    const defauts = Services.prefs.getDefaultBranch("");
    const choix = lireNotes(PREF_CHOIX);
    for (const [nom, valeur, absent] of PREFS) {
      try {
        // getPrefType voit aussi la valeur choisie par la personne : seul ce test-ci regarde celle d'origine.
        if (!defauts.prefHasDefaultValue(nom)) {
          if (absent === undefined) {
            continue; // réglage disparu d'une version future de Thunderbird
          }
          defauts.setBoolPref(nom, absent);
        }
        const type = { boolean: "Bool", number: "Int", string: "String" }[typeof valeur];
        const avant = defauts[`get${type}Pref`](nom);
        this.prefsAvant.push([nom, type, avant]);
        // Thunderbird n'enregistre pas un choix égal à la valeur d'origine : sans cette note,
        // celui de la personne disparaîtrait au redémarrage puisque nous changeons cette valeur.
        if (Services.prefs.prefHasUserValue(nom) && Services.prefs[`get${type}Pref`](nom) === valeur) {
          choix[nom] = valeur;
        }
        if (nom != PREF_TIRETS || Services.prefs.getBoolPref(PREF_SANS_TIRETS, true)) {
          defauts[`set${type}Pref`](nom, valeur);
        }
      } catch (e) {
        console.error("LookLikeOutlook:", nom, e); // un réglage de moins ne doit pas empêcher le reste
      }
    }
    if (Object.keys(choix).length) {
      Services.prefs.setStringPref(PREF_CHOIX, JSON.stringify(choix));
    }
    if (!Services.prefs.prefHasUserValue(charge.PREF_ACCUEIL)) {
      // Une mise à jour trouve les notes de la première installation : pas de page d'accueil.
      Services.prefs.setStringPref(charge.PREF_ACCUEIL, Services.prefs.prefHasUserValue(PREF_DEBUT) ? "vu" : "voir");
    }
    this.premiereFois();
    this.premiersFavoris();
    // Une mise à jour arrête aussi l'extension : seuls ces deux cas remettent les réglages d'avant.
    const siMoi = module => {
      if (module.id == extension.id) {
        this.aRemettre = true;
      }
    };
    const siRetrait = module => {
      siMoi(module);
      this.retrait ||= module.id == extension.id;
    };
    this.veilleur = { onDisabling: siMoi, onUninstalling: siRetrait };
    AddonManager.addAddonListener(this.veilleur);

    this.poserFonds();

    Services.obs.addObserver(this, "document-element-inserted");
    for (const w of Services.wm.getEnumerator(null)) {
      this.parcourir(w);
    }
  }

  /** Le fond des mails et de la rédaction suit le thème : ces pages ne voient pas nos variables. */
  poserFonds() {
    const nom = "browser.display.background_color.dark";
    const [clair, sombre] = ["clair", "sombre"].map(charge.couleursMails);
    if (this.prefsAvant.some(p => p[0] == nom)) {
      Services.prefs.getDefaultBranch("").setStringPref(nom, sombre?.papier ?? "#292929");
    }
    const feuilles = Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService);
    const feuille = fondMails(clair, sombre);
    if (this.feuilleFond?.spec == feuille.spec) {
      return;
    }
    for (const win of this.fenetres.keys()) {
      retenirMail(win);
    }
    this.enleverFond?.();
    if (!feuilles.sheetRegistered(feuille, feuilles.USER_SHEET)) {
      feuilles.loadAndRegisterSheet(feuille, feuilles.USER_SHEET);
    }
    this.feuilleFond = feuille;
    this.enleverFond = () => feuilles.unregisterSheet(feuille, feuilles.USER_SHEET);
    for (const win of this.fenetres.keys()) {
      win.olPeindreFond?.();
    }
  }

  /** D'autres couleurs viennent d'être choisies : les fenêtres ouvertes changent aussitôt. */
  changerPalette() {
    for (const win of this.fenetres.keys()) {
      charge.marquerFenetre(win);
    }
    // Les mails attendent que la couleur se stabilise : leur feuille de style se recharge en entier.
    clearTimeout(this.attenteFonds);
    this.attenteFonds = setTimeout(() => this.poserFonds(), 120);
  }

  /**
   * Réglages posés à la première installation, que l'utilisateur peut ensuite changer.
   * On note pour chacun la valeur d'avant et la nôtre : à la désinstallation,
   * seuls ceux qui n'ont pas été modifiés depuis reviennent en arrière.
   */
  premiereFois() {
    if (Services.prefs.prefHasUserValue(PREF_DEBUT)) {
      return;
    }
    const xul = Services.xulStore;
    const notes = {};
    const poser = (id, attribut, valeur) => {
      notes[`${id}/${attribut}`] = [xul.hasValue(DOC_PRINCIPAL, id, attribut) ? xul.getValue(DOC_PRINCIPAL, id, attribut) : null, valeur];
      xul.setValue(DOC_PRINCIPAL, id, attribut, valeur);
    };
    notes.boutons = [Services.prefs.getIntPref("toolbar.unifiedtoolbar.buttonstyle", 0), 0];
    Services.prefs.setIntPref("toolbar.unifiedtoolbar.buttonstyle", 0);
    poser("quickFilterBar", "visible", "false");
    this.replierFiltre = true;

    // Thunderbird n'a au départ que la recherche dans sa barre : on y met un ruban,
    // sauf si l'utilisateur a déjà composé la sienne.
    let etat = {};
    try {
      etat = JSON.parse(xul.getValue(DOC_PRINCIPAL, "unifiedToolbar", "state") || "{}");
    } catch (e) {
      // Valeur illisible : on repart de rien.
    }
    if (!etat.mail) {
      poser("unifiedToolbar", "state", JSON.stringify({ ...etat, mail: RUBAN }));
      poser("folderPaneHeaderBar", "hidden", "true");
      this.masquerEntete = true;
      Services.obs.notifyObservers(null, "unified-toolbar-state-change");
    }
    Services.prefs.setStringPref(PREF_DEBUT, JSON.stringify(notes));
  }

  /** La partie Favoris, ajoutée une seule fois (3.11.0), sauf si la personne a composé son volet autrement. */
  premiersFavoris() {
    const notes = lireNotes(PREF_DEBUT);
    if ("folderTree/mode" in notes) {
      return;
    }
    const xul = Services.xulStore;
    const lire = attribut => (xul.hasValue(DOC_PRINCIPAL, "folderTree", attribut) ? xul.getValue(DOC_PRINCIPAL, "folderTree", attribut) : null);
    const avant = lire("mode");
    const modes = (avant || "all").split(",");
    notes["folderTree/mode"] = false;
    if (modes.includes("all") && modes.every(m => charge.SECTIONS.includes(m))) {
      this.sections = charge.rangerSections([...new Set(["favorite", ...modes])]);
      notes["folderTree/mode"] = [avant, this.sections.join(",")];
      notes["folderTree/compact"] = [lire("compact"), "true"];
      xul.setValue(DOC_PRINCIPAL, "folderTree", "mode", this.sections.join(","));
      xul.setValue(DOC_PRINCIPAL, "folderTree", "compact", "true");
    }
    Services.prefs.setStringPref(PREF_DEBUT, JSON.stringify(notes));
  }

  remettre() {
    let notes = {};
    try {
      notes = JSON.parse(Services.prefs.getStringPref(PREF_DEBUT));
    } catch (e) {
      return;
    }
    const xul = Services.xulStore;
    for (const [cle, note] of Object.entries(notes)) {
      if (!Array.isArray(note)) {
        continue; // Notes d'une version d'essai.
      }
      const [avant, notre] = note;
      if (cle == "boutons") {
        if (Services.prefs.getIntPref("toolbar.unifiedtoolbar.buttonstyle", 0) == notre) {
          Services.prefs.setIntPref("toolbar.unifiedtoolbar.buttonstyle", avant);
        }
        continue;
      }
      const [id, attribut] = cle.split("/");
      if (xul.getValue(DOC_PRINCIPAL, id, attribut) != notre) {
        continue;
      }
      if (avant === null) {
        xul.removeValue(DOC_PRINCIPAL, id, attribut);
      } else {
        xul.setValue(DOC_PRINCIPAL, id, attribut, avant);
      }
      if (id == "quickFilterBar" && avant == "true") {
        [...this.fenetres.keys()].forEach(w => w.quickFilterBar?._showFilterBar(true));
      }
      if (id == "folderTree") {
        for (const { folderPane } of this.fenetres.keys()) {
          if (folderPane?.isInitialized) {
            attribut == "mode" ? (folderPane.activeModes = (avant || "all").split(",")) : (folderPane.isCompact = avant == "true");
          }
        }
      }
      if (id == "folderPaneHeaderBar") {
        for (const w of this.fenetres.keys()) {
          const entete = w.document.getElementById(id);
          if (entete) {
            entete.hidden = avant == "true";
          }
        }
      }
    }
    Services.obs.notifyObservers(null, "unified-toolbar-state-change");
    Services.prefs.clearUserPref(PREF_DEBUT);
  }

  parcourir(win) {
    const voir = bc => {
      const w = bc.docShell?.domWindow;
      if (w?.document?.nodePrincipal?.isSystemPrincipal) {
        this.traiter(w, true);
      }
      bc.children.forEach(voir);
      // Un onglet « content » (Contacts, Paramètres) n'est pas l'enfant de la fenêtre.
      w?.document?.querySelectorAll?.('browser[type="content"]').forEach(b => !b.isRemoteBrowser && b.browsingContext && voir(b.browsingContext));
    };
    voir(win.browsingContext);
  }

  observe(doc) {
    if (doc.defaultView && doc.nodePrincipal?.isSystemPrincipal) {
      this.traiter(doc.defaultView, false);
    }
  }

  traiter(win, dejaOuverte) {
    const doc = win.document;
    if (!doc.documentElement?.hasAttribute("lightweightthemes") || this.fenetres.has(win)) {
      return;
    }
    const annuler = [];
    this.fenetres.set(win, annuler);
    dejaOuverte && retenirMail(win);
    charge.marquerFenetre(win);
    annuler.push(() => charge.demarquerFenetre(win));
    for (const style of this.styles) {
      win.windowUtils.loadSheetUsingURIString(style, win.windowUtils.AUTHOR_SHEET);
      annuler.push(() => {
        retenirMail(win);
        win.windowUtils.removeSheetUsingURIString(style, win.windowUtils.AUTHOR_SHEET);
      });
    }
    win.addEventListener("unload", event => event.target == doc && this.fenetres.delete(win));
    const habiller = HABILLAGES[doc.documentURI.split("?")[0]];
    if (!habiller) {
      return;
    }
    const agir = () => {
      if (this.fenetres.get(win) !== annuler) {
        return; // fenêtre fermée ou extension arrêtée entre-temps
      }
      const actions = [];
      try {
        const r = habiller(win, actions);
        if (r.annuler && r.annuler != actions) {
          actions.push(...r.annuler);
        }
        annuler.push(() => defaire(actions));
        if (r.refaire) {
          annuler.unshift(r.refaire); // tout à la fin, une fois le reste défait
          r.refaire();
          if (dejaOuverte && this.replierFiltre) {
            win.quickFilterBar?._showFilterBar(false);
          }
          if (dejaOuverte && this.sections && win.folderPane) {
            win.folderPane.isCompact = true;
            win.folderPane.activeModes = this.sections;
          }
          if (dejaOuverte && this.masquerEntete && doc.getElementById("folderPaneHeaderBar")) {
            doc.getElementById("folderPaneHeaderBar").hidden = true;
          }
        }
      } catch (e) {
        console.error("LookLikeOutlook:", e);
        defaire(actions); // rien plutôt qu'un habillage à moitié posé
      }
    };
    if (habiller == habillerListe || habiller == habillerContacts) {
      // Ces pages se préparent en plusieurs temps : on attend que tout existe.
      const prete =
        habiller == habillerListe
          ? () => win.threadTree?.table && win.threadPane?.treeTable && win.folderTree && win.customElements.get("thread-card")
          : () => win.cardsPane?.cardsList && win.detailsPane?.node && win.customElements.get("contact-avatar");
      let essais = 0;
      const attendre = () => {
        if (!this.fenetres.has(win)) {
          return;
        }
        if (prete()) {
          agir();
        } else if (++essais < 400) {
          win.setTimeout(attendre, 25);
        }
      };
      attendre();
    } else if (doc.documentURI.startsWith(DOC_PRINCIPAL)) {
      // La fenêtre principale prépare ses onglets au chargement.
      if (doc.readyState == "complete") {
        agir();
      } else {
        win.addEventListener("load", () => win.setTimeout(agir, 0), { once: true });
      }
    } else if (doc.readyState == "loading" || doc.readyState == "uninitialized") {
      // Les sous-pages vides envoient aussi ce signal : on attend celui de la bonne page.
      const surPret = event => {
        if (event.target == doc) {
          win.removeEventListener("DOMContentLoaded", surPret, true);
          agir();
        }
      };
      win.addEventListener("DOMContentLoaded", surPret, true);
    } else {
      agir();
    }
  }

  onShutdown(arretDeThunderbird) {
    if (arretDeThunderbird) {
      return;
    }
    const defauts = Services.prefs.getDefaultBranch("");
    const fenetres = [...this.fenetres.values()];
    // Chaque étape est indépendante : même si le démarrage s'était mal passé, tout le reste est défait.
    [
      () => Services.obs.removeObserver(this, "document-element-inserted"),
      ...fenetres.map(liste => () => defaire(liste)),
      // Une mise à jour garde les réglages ; un arrêt les remet comme avant.
      () => AddonManager.removeAddonListener(this.veilleur),
      () => this.aRemettre && this.remettre(),
      () => this.aRemettre && [...this.fenetres.keys()].filter(w => w.document.documentURI == DOC_PRINCIPAL).forEach(charge.rouvrirVolets),
      () => this.aRemettre && ["agendaVolets", "agendaAllege", "tachesAllege"].forEach(n => Services.prefs.clearUserPref(`extensions.modernribbon.${n}`)),
      () => this.retrait && [PREF_EMOJI, PREF_COMPACT, charge.PREF_RUBAN, charge.PREF_ONGLETS_SEULS, charge.PREF_RUBAN_REUNION, charge.PREF_RECENTES, charge.PREF_ACCUEIL, charge.PREF_DENSITE_DOSSIERS].forEach(n => Services.prefs.clearUserPref(n)),
      () => this.fenetres.clear(),
      () => this.enleverTheme(),
      () => clearTimeout(this.attenteFonds),
      () => defaire(this.suivi),
      () => this.enleverFond(),
      ...this.prefsAvant.map(([nom, type, valeur]) => () => defauts[`set${type}Pref`](nom, valeur)),
      () => {
        const types = Object.fromEntries(this.prefsAvant);
        for (const [nom, valeur] of Object.entries(lireNotes(PREF_CHOIX))) {
          if (types[nom] && !Services.prefs.prefHasUserValue(nom)) {
            Services.prefs[`set${types[nom]}Pref`](nom, valeur);
          }
        }
        Services.prefs.clearUserPref(PREF_CHOIX);
      },
      () => this.ressources.setSubstitution("modern-ribbon", null),
      () => Services.obs.notifyObservers(null, "startupcache-invalidate"),
    ].forEach(f => {
      try {
        f();
      } catch (e) {
        console.error("LookLikeOutlook:", e);
      }
    });
  }

  getAPI() {
    return {
      modernRibbon: {
        lire: async () => REGLAGES.lire(),
        ecrire: async (nom, valeur) => REGLAGES.ecrire(nom, valeur),
        accueil: async () => {
          const win = Services.wm.getMostRecentWindow("mail:3pane");
          win && charge.ouvrirAccueil(win, t, REGLAGES);
        },
        couleurs: async () => {
          const win = Services.wm.getMostRecentWindow("mail:3pane");
          if (win) {
            win.document.getElementById("tabmail").switchToTab(0); // le courrier, pour voir l'effet
            charge.ouvrirCouleurs(win, t);
          }
        },
      },
    };
  }
};
