/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Le ruban de la fenêtre principale et celui d'un mail ouvert dans sa fenêtre, comme dans Outlook : « classique » (onglets, groupes titrés) ou
 * « simplifié » (les mêmes onglets, sur une seule ligne).
 * Chaque bouton lance une commande de Thunderbird et suit son état. */

/* global Services, Ci, ChromeUtils */

var PREF_RUBAN = "extensions.modernribbon.ruban"; // classique, simplifie
var PREF_ONGLETS_SEULS = "extensions.modernribbon.rubanOnglets"; // true : le ruban ne s'ouvre qu'au clic sur un onglet
const PAGE = "http://www.w3.org/1999/xhtml";

/**
 * Le menu de la petite flèche à droite d'un ruban.
 * « lignes » : [titre, [[texte, coché ?, action, désactivé ?], …]] ; un titre vide ne met qu'un trait.
 */
function ouvrirMenuRuban(ancre, lignes) {
  const doc = ancre.ownerDocument;
  doc.getElementById("ol-menu-ruban")?.remove();
  const menu = doc.createXULElement("menupopup");
  menu.id = "ol-menu-ruban";
  menu.setAttribute("ol-menu", "");
  lignes.forEach(([titre, choix], i) => {
    if (i) {
      menu.append(doc.createXULElement("menuseparator"));
    }
    if (titre) {
      const e = doc.createXULElement("menuitem");
      e.className = "ol-menu-titre";
      e.setAttribute("label", titre);
      e.setAttribute("disabled", "true");
      menu.append(e);
    }
    for (const [texte, coche, action, eteint] of choix) {
      const e = doc.createXULElement("menuitem");
      e.setAttribute("type", "checkbox");
      e.setAttribute("autocheck", "false");
      e.setAttribute("label", texte);
      e.toggleAttribute("checked", coche);
      eteint && e.setAttribute("disabled", "true");
      e.addEventListener("command", action);
      menu.append(e);
    }
  });
  menu.addEventListener("popuphidden", event => event.target == menu && menu.remove());
  (doc.getElementById("mainPopupSet") ?? doc.querySelector("popupset") ?? doc.body).append(menu);
  menu.openPopup(ancre, "after_end");
  return menu;
}
/** Les deux premières lignes, communes à toutes les fenêtres. */
var choixDisposition = (t, classique, choisir) => [t("ribbonLayout"), [
  [t("ribbonClassic"), classique, () => choisir(true)],
  [t("ribbonSimplified"), !classique, () => choisir(false)],
]];

function creerRuban(win, t, { annuler, menus }) {
  const doc = win.document;
  const racine = doc.documentElement;
  const tabmail = doc.getElementById("tabmail");
  // Sans onglets : la fenêtre d'un seul mail.
  const conteneur = doc.getElementById(tabmail ? "unifiedToolbarContainer" : "mail-toolbox");
  if (!conteneur) {
    return;
  }
  const principale = () => (tabmail ? win : Services.wm.getMostRecentWindow("mail:3pane") ?? win);
  const creer = (nom, classe, texte) => {
    const e = doc.createElementNS(PAGE, nom);
    if (classe) {
      e.className = classe;
    }
    if (texte) {
      e.textContent = texte;
    }
    return e;
  };
  const liste = () => tabmail?.currentAbout3Pane;
  const ROUGE = "var(--ol-rouge)";
  const VIOLET = "var(--ol-violet)";
  const BLEU = "var(--ol-bleu)";
  const VERT = "var(--ol-vert)";
  const AMBRE = "var(--ol-ambre)";

  // ---- Commandes de Thunderbird
  const possible = commande => {
    try {
      if (win.getEnabledControllerForCommand(commande)) {
        return true;
      }
      // Un contrôleur connaît la commande et la refuse : c'est non.
      for (let i = 0; i < win.controllers.getControllerCount(); i++) {
        if (win.controllers.getControllerAt(i).supportsCommand(commande)) {
          return false;
        }
      }
      const e = doc.getElementById(commande);
      return !!(e?.hasAttribute("oncommand") && !e.hasAttribute("disabled"));
    } catch (e) {
      return false;
    }
  };
  const lancer = (commande, event) => {
    let controleur = win.getEnabledControllerForCommand(commande);
    if (controleur) {
      controleur = controleur.wrappedJSObject ?? controleur;
      // Les commandes de dossier attendent un dossier, pas un évènement : sans rien, elles prennent celui qu'on voit.
      /Folder|Trash|_properties/.test(commande) ? controleur.doCommand(commande) : controleur.doCommand(commande, event);
    } else {
      doc.getElementById(commande)?.doCommand();
    }
  };

  // ---- Boutons
  const boutons = [];
  const suivies = new Set();
  /**
   * « cmd » : commande ; « agir » : fonction ; « menu » : ce qui s'ouvre dessous ; « actif » : peut servir ?
   * « presse » : enfoncé ? ; « muet » : sans texte ; « libelle » : un autre texte que celui de la clé.
   */
  const bouton = (cle, image, couleur, { cmd, agir, menu, actif, presse, grand = false, muet = false, libelle = t(cle) } = {}) => {
    const b = creer("button", `ol-b${grand ? " ol-b-grand" : ""}${muet ? " ol-b-muet" : ""}`);
    b.type = "button";
    b.dataset.nom = cle;
    const i = creer("span", "ol-b-icone");
    i.style.setProperty("--ol-i", `url("resource://modern-ribbon/icons/${image}.svg")`);
    couleur && i.style.setProperty("--ol-c", couleur);
    const texte = creer("span", "ol-b-texte", libelle);
    b.append(i, texte);
    b.title = libelle;
    if (muet) {
      b.setAttribute("aria-label", t(cle));
    }
    if (menu) {
      b.setAttribute("aria-haspopup", "menu");
      b.classList.add("ol-b-menu");
    }
    cmd && suivies.add(cmd);
    b.addEventListener("mousedown", event => event.preventDefault()); // la liste garde la main : les commandes en dépendent
    b.addEventListener("click", event => {
      if (menu) {
        menu(b, event);
        return;
      }
      cmd ? lancer(cmd, event) : agir(event);
      fini();
      bientot();
    });
    boutons.push(() => {
      b.disabled = !(actif ? actif() : cmd ? possible(cmd) : true);
      if (presse) {
        b.setAttribute("aria-pressed", String(!b.disabled && !!presse()));
      }
    });
    return b;
  };
  const natif = id => (b, event) => doc.getElementById(id).openPopup(b, { position: "after_start", triggerEvent: event });
  /** Un menu à nous, refait à chaque ouverture. */
  const deroulant = remplir => b => {
    doc.getElementById("ol-menu-bouton")?.remove();
    const menu = doc.createXULElement("menupopup");
    menu.id = "ol-menu-bouton";
    menu.setAttribute("ol-menu", "");
    menu.append(...remplir());
    menu.addEventListener("popuphidden", event => {
      if (event.target == menu) {
        menu.remove();
        bientot();
      }
    });
    doc.getElementById("mainPopupSet").append(menu);
    menu.openPopup(b, "after_start");
  };
  const { element } = outilsMenu(doc);
  const lignesRadio = l => l.map(([texte, coche, action, eteint]) => {
    const e = element(texte, null, null, action);
    e.setAttribute("type", "checkbox");
    e.setAttribute("autocheck", "false");
    e.toggleAttribute("checked", !!coche);
    eteint && e.setAttribute("disabled", "true");
    return e;
  });

  const choisis = () => {
    if (!tabmail) {
      const mail = doc.getElementById("messageBrowser")?.contentWindow?.gMessage;
      return mail ? [mail] : [];
    }
    const info = tabmail.currentTabInfo;
    const page = liste();
    return page ? page.gDBView?.getSelectedMsgHdrs() ?? [] : info?.message ? [info.message] : [];
  };
  const indesirable = () => choisis().length > 0 && choisis().every(m => m.getStringProperty("junkscore") == Ci.nsIJunkMailPlugin.IS_SPAM_SCORE);
  const unSeul = () => choisis().length == 1;
  const trier = colonne => () => {
    const { sortController, threadPane } = liste();
    if (sortController.sortThreadPane(colonne)) {
      threadPane.restoreSortIndicator();
    }
  };
  const triee = colonne => () => liste()?.gViewWrapper?.primarySortColumnId == colonne;
  const vueMail = () => !!liste()?.gViewWrapper && !!liste().gDBView;
  const tri = (cle, colonne, image, couleur) => bouton(cle, image, couleur, { agir: trier(colonne), actif: vueMail, presse: triee(colonne) });
  const lisible = () => !!win.getBrowser();
  const pref = (nom, defaut) => Services.prefs.getIntPref(nom, defaut);
  const horsLigne = () => Services.io.offline;
  const g = { grand: true };

  /** Comme Outlook : l'expéditeur et les destinataires sont invités, le mail est rappelé dans la description. */
  const repondreParReunion = async mail => {
    const { CalEvent } = ChromeUtils.importESModule("resource:///modules/CalEvent.sys.mjs");
    const { CalAttendee } = ChromeUtils.importESModule("resource:///modules/CalAttendee.sys.mjs");
    const { cal } = principale();
    const e = new CalEvent();
    e.title = mail.mime2DecodedSubject;
    e.calendar = principale().getSelectedCalendar();
    cal.dtz.setDefaultStartEndHour(e);
    cal.alarms.setDefaultValues(e);
    const lire = x => MailServices.headerParser.parseDecodedHeader(MailServices.mimeConverter.decodeMimeHeader(x ?? "", null, false, true) ?? "");
    const vus = new Set(MailServices.accounts.allIdentities.map(i => i.email?.toLowerCase()));
    vus.add(cal.email.removeMailTo(e.calendar.getProperty("organizerId") ?? "").toLowerCase());
    for (const [adresses, role] of [[mail.author, "REQ-PARTICIPANT"], [mail.recipients, "REQ-PARTICIPANT"], [mail.ccList, "OPT-PARTICIPANT"]]) {
      for (const { name, email } of lire(adresses)) {
        if (!email.includes("@") || vus.has(email.toLowerCase())) {
          continue;
        }
        vus.add(email.toLowerCase());
        const p = new CalAttendee();
        Object.assign(p, { id: `mailto:${email}`, commonName: name || null, role, rsvp: "TRUE", participationStatus: "NEEDS-ACTION" });
        e.addAttendee(p);
      }
    }
    const quand = new Date(mail.date / 1000).toLocaleString(Services.locale.appLocaleAsBCP47, { dateStyle: "full", timeStyle: "short" });
    const lignes = [["hFrom", mail.mime2DecodedAuthor], ["hSent", quand], ["hTo", mail.mime2DecodedRecipients], ["hSubject", mail.mime2DecodedSubject]];
    e.descriptionText = `\n\n${lignes.map(([cle, x]) => `${t(cle)} ${x}`).join("\n")}\n\n${await texteDuMail(mail).catch(() => "")}`;
    principale().createEventWithDialog(e.calendar, null, null, null, e);
  };
  const texteDuMail = mail => new Promise((oui, non) => {
    let texte = "";
    const uri = mail.folder.getUriForMsg(mail);
    MailServices.messageServiceFromURI(uri).streamMessage(uri, {
      QueryInterface: ChromeUtils.generateQI(["nsIStreamListener"]),
      onStartRequest() {},
      onDataAvailable(_demande, flux, _debut, combien) {
        texte ||= mail.folder.getMsgTextFromStream(flux, mail.charset, combien, 32768, false, true, {});
      },
      onStopRequest(_demande, etat) {
        texte || Components.isSuccessCode(etat) ? oui(texte.trim()) : non(new Error(etat));
      },
    }, null, null, false, "");
  });
  let resserre = 1; // l'espacement choisi avant « plus étroit »

  // Fenêtre d'un mail : les menus « Déplacer », « Catégorie » et « Marquer » de la fenêtre principale n'y sont pas.
  const deplacerVers = b => {
    doc.getElementById("ol-menu-dossiers")?.remove();
    const menu = doc.createXULElement("menupopup", { is: "folder-menupopup" });
    menu.id = "ol-menu-dossiers";
    for (const [cle, valeur] of Object.entries({ mode: "filing", showFileHereLabel: "true", showRecent: "true", showFavorites: "true" })) {
      menu.setAttribute(cle, valeur);
    }
    menu.addEventListener("command", event => {
      event.stopPropagation();
      win.goDoCommand("cmd_moveMessage", event.target._folder);
    });
    doc.getElementById("mainPopupSet").append(menu);
    menu.openPopup(b, "after_start");
  };
  const categories = () => {
    const [mail] = choisis();
    const siennes = mail.getStringProperty("keywords").split(" ");
    const basculer = (cles, poser) => mail.folder[poser ? "addKeywordsToMessages" : "removeKeywordsFromMessages"]([mail], cles);
    const toutes = MailServices.tags.getAllTags();
    const effacer = element(t("clearCategories"), null, null, () => basculer(toutes.map(x => x.key).join(" "), false));
    effacer.disabled = !toutes.some(x => siennes.includes(x.key));
    return [effacer, doc.createXULElement("menuseparator"), ...toutes.map(({ key, tag, color }) => {
      const e = element(tag, "carre_16", color, () => basculer(key, !siennes.includes(key)));
      e.classList.add("ol-categorie");
      e.setAttribute("type", "checkbox");
      e.toggleAttribute("checked", siennes.includes(key));
      return e;
    })];
  };
  /** « Actions rapides » : les trois premières à portée de clic, toutes dans le menu. */
  const rapides = creer("div", "ol-ruban-colonne ol-rapides");
  const majRapides = () => {
    for (const b of rapides.children) {
      boutons.splice(boutons.indexOf(b.olEtat), 1);
    }
    rapides.replaceChildren(...lireRapides().slice(0, 3).map(a => {
      const b = bouton("quickSteps", "flash_16_regular", AMBRE, {
        libelle: a.nom, agir: () => faireRapide(a, choisis, lancer).catch(console.error), actif: () => !!choisis()[0]?.folder && rapidePossible(a),
      });
      b.olEtat = boutons.at(-1);
      return b;
    }));
  };
  const groupeRapides = () => ["quickSteps", "flash_32_light", [
    rapides, bouton("quickSteps", "flash_32_light", AMBRE, { ...g, menu: deroulant(() => lignesRapides(win, t, choisis, lancer)) }),
  ]];
  const ongletsMail = () => [
    ["tabMessage", [
      ["grpDelete", "delete_32_light", [
        [
          bouton("junk", "shield_16_regular", ROUGE, { agir: event => lancer(indesirable() ? "cmd_markAsNotJunk" : "cmd_markAsJunk", event), actif: () => possible(indesirable() ? "cmd_markAsNotJunk" : "cmd_markAsJunk"), presse: indesirable, muet: true }),
          bouton("undo", "arrow_undo_20_regular", null, { cmd: "cmd_undo", muet: true }),
        ],
        bouton("delete", "delete_32_light", null, { ...g, cmd: "cmd_delete" }),
        bouton("archive", "archive_32_light", VERT, { ...g, cmd: "cmd_archive" }),
      ]],
      ["grpRespond", "arrow_reply_16_regular", [
        [
          bouton("reply", "arrow_reply_16_regular", VIOLET, { cmd: "cmd_reply" }),
          bouton("replyAllLong", "arrow_reply_all_16_regular", VIOLET, { cmd: "cmd_replyall" }),
          bouton("forward", "arrow_forward_16_regular", BLEU, { cmd: "cmd_forward" }),
        ],
        [
          bouton("replyMeeting", "calendar_add_16_regular", null, { agir: () => repondreParReunion(choisis()[0]), actif: unSeul, muet: true }),
          bouton("forwardAttached", "attach_16_regular", null, { cmd: "cmd_forwardAttachment", muet: true }),
          bouton("redirect", "arrow_forward_16_regular", null, { cmd: "cmd_redirect", muet: true }),
        ],
      ]],
      groupeRapides(),
      ["grpMove", "folder_arrow_right_20_regular", [bouton("move", "folder_arrow_right_20_regular", BLEU, { ...g, menu: deplacerVers, actif: () => !!choisis()[0]?.folder })]],
      ["grpFlags", "tag_20_regular", [
        bouton("readUnread", "mail_read_32_light", null, { ...g, agir: event => lancer(choisis().some(m => !m.isRead) ? "cmd_markAsRead" : "cmd_markAsUnread", event), actif: () => !!choisis()[0]?.folder }),
        [
          bouton("category", "categories_16", null, { menu: deroulant(categories), actif: () => !!choisis()[0]?.folder }),
          bouton("followUp", "drapeau_16_duo", ROUGE, { menu: deroulant(() => lignesSuivi(doc, t, choisis)), actif: () => possible("cmd_markAsFlagged") }),
        ],
      ]],
      ["grpFind", "print_16_regular", [bouton("print", "print_16_regular", null, { ...g, cmd: "cmd_print" })]],
      ["grpZoom", "zoom_in_32_light", [[
        bouton("zoomIn", "add_16_regular", null, { agir: () => win.ZoomManager.enlarge(), actif: lisible }),
        bouton("zoomOut", "zoom_out_16_regular", null, { agir: () => win.ZoomManager.reduce(), actif: lisible }),
        bouton("zoomReset", "search_16_regular", null, { agir: () => win.ZoomManager.reset(), actif: lisible }),
      ]]],
    ]],
  ];

  const ONGLETS = !tabmail ? ongletsMail() : [
    ["tabHome", [
      ["grpNew", "mail_add_24_regular", [
        bouton("newMail", "mail_add_24_regular", BLEU, { ...g, agir: event => win.MsgNewMessage(event) }),
        bouton("newItems", "calendar_add_28_regular", null, { ...g, menu: deroulant(() => [
          element(t("newMail"), "mail_16_regular", BLEU, event => win.MsgNewMessage(event)),
          element(t("newEvent"), "calendar_add_16_regular", null, () => win.createEventWithDialog(null, null, null)),
          element(t("newTask"), "clipboard_task_16_regular", null, () => win.createTodoWithDialog()),
          element(t("newContact"), "person_add_16_regular", null, () => win.toAddressBook({ action: "create" })),
        ]) }),
      ]],
      ["grpDelete", "delete_32_light", [
        [
          bouton("ignore", "mail_prohibited_16_regular", ROUGE, { cmd: "cmd_killThread", muet: true }),
          bouton("clearFolder", "delete_16_regular", null, { cmd: "cmd_emptyTrash", muet: true }),
          bouton("undo", "arrow_undo_20_regular", null, { cmd: "cmd_undo", muet: true }),
        ],
        bouton("delete", "delete_32_light", null, { ...g, cmd: "cmd_delete" }),
        bouton("archive", "archive_32_light", VERT, { ...g, cmd: "cmd_archive" }),
      ]],
      ["grpReport", "shield_error_32_light", [bouton("junk", "shield_error_32_light", ROUGE, { ...g, agir: event => lancer(indesirable() ? "cmd_markAsNotJunk" : "cmd_markAsJunk", event), actif: () => possible(indesirable() ? "cmd_markAsNotJunk" : "cmd_markAsJunk"), presse: indesirable })]],
      ["grpRespond", "arrow_reply_16_regular", [
        [
          bouton("reply", "arrow_reply_16_regular", VIOLET, { cmd: "cmd_reply" }),
          bouton("replyAllLong", "arrow_reply_all_16_regular", VIOLET, { cmd: "cmd_replyall" }),
          bouton("forward", "arrow_forward_16_regular", BLEU, { cmd: "cmd_forward" }),
        ],
        [
          bouton("replyMeeting", "calendar_add_16_regular", null, { agir: () => repondreParReunion(choisis()[0]), actif: unSeul, muet: true }),
          bouton("forwardAttached", "attach_16_regular", null, { cmd: "cmd_forwardAttachment", muet: true }),
          bouton("redirect", "arrow_forward_16_regular", null, { cmd: "cmd_redirect", muet: true }),
        ],
      ]],
      groupeRapides(),
      ["grpMove", "folder_arrow_right_20_regular", [[
        bouton("move", "folder_arrow_right_16_regular", BLEU, { menu: natif("toolbarMoveToPopup"), actif: () => choisis().length > 0 }),
        bouton("rules", "filter_16_regular", null, { menu: deroulant(() => {
          const adresse = MailServices.headerParser.parseEncodedHeader(choisis()[0]?.author ?? "")[0]?.email;
          const creerRegle = element(t("createRule"), null, null, () => principale().MsgFilters(adresse, choisis()[0].folder));
          creerRegle.disabled = !adresse;
          return [ligneBloquer(win, t, choisis), doc.createXULElement("menuseparator"), creerRegle, element(t("manageRules"), "settings_16_regular", null, () => principale().MsgFilters())];
        }) }),
        bouton("moveAgain", "folder_16_regular", null, { cmd: "cmd_moveToFolderAgain" }),
      ]]],
      ["grpFlags", "tag_20_regular", [
        bouton("readUnread", "mail_read_32_light", null, { ...g, agir: event => lancer(choisis().some(m => !m.isRead) ? "cmd_markAsRead" : "cmd_markAsUnread", event), actif: () => choisis().length > 0 }),
        [
          bouton("category", "categories_16", null, { menu: natif("toolbarTagPopup"), actif: () => choisis().length > 0 }),
          bouton("followUp", "drapeau_16_duo", ROUGE, { menu: deroulant(() => lignesSuivi(doc, t, choisis)), actif: () => possible("cmd_markAsFlagged") }),
          bouton("markMenu", "mail_unread_16_regular", null, { menu: natif("toolbarMarkPopup"), actif: () => !!liste()?.gFolder }),
        ],
      ]],
      ["grpFind", "search_16_regular", [[
        bouton("filterMail", "filter_16_regular", null, { cmd: "cmd_toggleQuickFilterBar", presse: () => liste()?.document.getElementById("quick-filter-bar")?.hidden === false }),
        bouton("addressBook", "book_contacts_16_regular", null, { agir: () => win.toAddressBook() }),
        bouton("print", "print_16_regular", null, { cmd: "cmd_print" }),
      ]]],
      ["grpSendReceive", "arrow_sync_24_regular", [bouton("getAll", "arrow_sync_24_regular", BLEU, { ...g, cmd: "cmd_getMsgsForAuthAccounts" })]],
    ]],
    ["tabSendReceive", [
      ["grpSendReceive", "arrow_sync_24_regular", [
        bouton("getAll", "arrow_sync_24_regular", BLEU, { ...g, cmd: "cmd_getMsgsForAuthAccounts" }),
        [
          bouton("getAccount", "cloud_arrow_down_16_regular", BLEU, { cmd: "cmd_getNewMessages" }),
          bouton("sendUnsent", "send_16_regular", BLEU, { cmd: "cmd_sendUnsentMsgs" }),
          bouton("markAllRead", "mail_read_16_regular", null, { cmd: "cmd_markAllRead" }),
        ],
      ]],
      ["grpConnection", "cloud_off_28_regular", [bouton("workOffline", "cloud_off_28_regular", null, { ...g, agir: () => win.MailOfflineMgr.toggleOfflineStatus(), presse: horsLigne })]],
    ]],
    ["tabFolder", [
      ["grpNew", "folder_add_28_regular", [
        bouton("newFolder", "folder_add_28_regular", AMBRE, { ...g, cmd: "cmd_newFolder" }),
        bouton("newSearchFolder", "folder_search_24_regular", null, { ...g, cmd: "cmd_newVirtualFolder" }),
      ]],
      ["grpActions", "folder_28_regular", [
        [
          bouton("renameFolder", "edit_16_regular", null, { cmd: "cmd_renameFolder" }),
          bouton("deleteFolder", "delete_16_regular", ROUGE, { cmd: "cmd_deleteFolder" }),
          bouton("compactFolder", "archive_16_regular", null, { cmd: "cmd_compactFolder" }),
        ],
        [
          bouton("markAllRead", "mail_read_16_regular", null, { cmd: "cmd_markAllRead" }),
          bouton("clearFolder", "delete_16_regular", null, { cmd: "cmd_emptyTrash" }),
        ],
      ]],
      ["grpProperties", "settings_32_light", [bouton("folderProperties", "settings_32_light", null, { ...g, cmd: "cmd_properties" })]],
    ]],
    ["tabView", [
      ["grpMessages", "comment_multiple_16_regular", [[
        bouton("showConversations", "comment_multiple_16_regular", null, {
          agir: () => liste().olAffichage.conversations()[0][1][liste().gViewWrapper.showThreaded ? 1 : 0][2](),
          actif: vueMail, presse: () => liste().gViewWrapper.showThreaded,
        }),
        bouton("conversationSettings", "settings_16_regular", null, { menu: deroulant(() => lignesRadio(liste().olAffichage.conversations()[1][1])), actif: () => !!liste()?.olAffichage }),
      ]]],
      ["grpArrange", "arrow_down_20_regular", [
        [tri("byDate", "dateCol", "calendar_ltr_16_regular"), tri("bySubject", "subjectCol", "mail_16_regular"), tri("bySize", "sizeCol", "attach_16_regular")],
        [tri("bySender", "senderCol", "person_16_regular"), tri("byCategory", "tagsCol", "categories_16"), tri("byFlag", "flaggedCol", "flag_16_regular", ROUGE)],
        [
          bouton("reverseSort", "arrow_down_20_regular", null, { agir: () => { liste().sortController.reverseSortThreadPane(); liste().threadPane.restoreSortIndicator(); }, actif: vueMail }),
          bouton("expandAll", "chevron_down_16_regular", null, { cmd: "cmd_expandAllThreads" }),
          bouton("collapseAll", "chevron_up_16_regular", null, { cmd: "cmd_collapseAllThreads" }),
        ],
      ]],
      ["grpLayout", "panel_left_28_regular", [
        bouton("tighter", "text_line_spacing_24_regular", null, { ...g, agir: () => {
          const actuel = pref("mail.uidensity", 1);
          resserre = actuel || resserre;
          Services.prefs.setIntPref("mail.uidensity", actuel ? 0 : resserre);
        }, presse: () => !pref("mail.uidensity", 1) }),
        bouton("folderPane", "panel_left_28_regular", BLEU, { ...g, actif: () => !!liste(), menu: deroulant(() => {
          const coupe = liste().paneLayout.folderPaneSplitter;
          const ouvert = !coupe.isCollapsed;
          const actifs = liste().folderPane.activeModes;
          const titreDensite = element(t("density"));
          titreDensite.className = "ol-menu-titre";
          titreDensite.setAttribute("disabled", "true");
          return [
            ...lignesRadio([[t("paneNormal"), ouvert, () => coupe.expand()], [t("paneOff"), !ouvert, () => coupe.collapse()]]),
            doc.createXULElement("menuseparator"),
            // La dernière partie affichée ne se cache pas : le volet serait vide.
            ...lignesRadio([["favorites", "favorite"], ["allAccounts", "smart"], ["eachAccount", "all"]].map(([cle, mode]) => [
              t(cle), actifs.includes(mode), () => basculerSection(liste(), mode), !ouvert || (actifs.length == 1 && actifs[0] == mode),
            ])),
            doc.createXULElement("menuseparator"),
            titreDensite,
            ...lignesRadio([["sameDensity", -1], ["roomy", 2], ["cozy", 1], ["compact", 0]].map(([cle, valeur]) => [
              t(cle), lireDensiteDossiers() == valeur, () => ecrireDensiteDossiers(valeur), !ouvert,
            ])),
          ];
        }) }),
        bouton("readingPane", "panel_right_28_regular", BLEU, { ...g, actif: () => !!liste(), menu: deroulant(() => {
          const coupe = liste().paneLayout.messagePaneSplitter;
          const ouvert = !coupe.isCollapsed;
          const mode = pref("mail.pane_config.dynamic", 2);
          const poser = m => () => {
            Services.prefs.setIntPref("mail.pane_config.dynamic", m);
            coupe.expand();
          };
          return lignesRadio([[t("paneRight"), ouvert && mode == 2, poser(2)], [t("paneBottom"), ouvert && mode != 2, poser(0)], [t("paneOff"), !ouvert, () => coupe.collapse()]]);
        }) }),
        bouton("todayPane", "calendar_today_28_regular", null, { ...g, agir: event => win.TodayPane.toggleVisibility(event), presse: () => doc.getElementById("today-pane-panel")?.isVisible() }),
        bouton("optColors", "color_28_regular", BLEU, { ...g, agir: () => ouvrirCouleurs(win, t) }),
      ]],
      ["grpZoom", "zoom_in_32_light", [[
        bouton("zoomIn", "add_16_regular", null, { agir: () => win.ZoomManager.enlarge(), actif: lisible }),
        bouton("zoomOut", "zoom_out_16_regular", null, { agir: () => win.ZoomManager.reduce(), actif: lisible }),
        bouton("zoomReset", "search_16_regular", null, { agir: () => win.ZoomManager.reset(), actif: lisible }),
      ]]],
    ]],
  ];

  // ---- Assemblage
  const ruban = creer("div");
  ruban.id = "ol-ruban";
  const onglets = creer("div", "ol-ruban-onglets");
  onglets.setAttribute("role", "tablist");
  const corps = creer("div", "ol-ruban-corps");
  const fleche = () => {
    const b = creer("button", "ol-ruban-fleche");
    b.type = "button";
    b.id = "ol-ruban-fleche-principale";
    b.title = t("ribbonOptions");
    b.setAttribute("aria-label", t("ribbonOptions"));
    b.setAttribute("aria-haspopup", "menu");
    b.addEventListener("mousedown", event => event.preventDefault());
    b.addEventListener("click", () => ouvrirMenuRuban(b, [
      choixDisposition(t, classique(), oui => Services.prefs.setStringPref(PREF_RUBAN, oui ? "classique" : "simplifie")),
      [t("ribbonShow"), [
        [t("ribbonFullScreen"), win.fullScreen, () => (win.fullScreen = !win.fullScreen)],
        [t("ribbonTabsOnly"), seuls(), () => Services.prefs.setBoolPref(PREF_ONGLETS_SEULS, true)],
        [t("ribbonAlways"), !seuls(), () => Services.prefs.setBoolPref(PREF_ONGLETS_SEULS, false)],
      ]],
    ]));
    return b;
  };
  const classique = () => Services.prefs.getStringPref(PREF_RUBAN, "classique") != "simplifie";
  const seuls = () => Services.prefs.getBoolPref(PREF_ONGLETS_SEULS, false);
  let deplie = false; // « onglets uniquement » : ouvert le temps d'une action
  const panneaux = ONGLETS.map(([cle, groupes], i) => {
    const o = creer("button", "ol-ruban-onglet", t(cle));
    o.dataset.texte = t(cle); // place du gras, réservée d'avance
    o.type = "button";
    o.id = `ol-onglet-${cle}`;
    o.setAttribute("role", "tab");
    o.setAttribute("aria-controls", `ol-panneau-${cle}`);
    o.addEventListener("mousedown", event => event.preventDefault());
    o.addEventListener("click", () => {
      deplie = !(deplie && choisi == i);
      montrer(i);
    });
    o.addEventListener("dblclick", () => Services.prefs.setBoolPref(PREF_ONGLETS_SEULS, !seuls()));
    onglets.append(o);
    const p = creer("div", "ol-ruban-panneau");
    p.id = `ol-panneau-${cle}`;
    p.setAttribute("role", "tabpanel");
    p.setAttribute("aria-labelledby", o.id);
    const blocs = groupes.map(([titre, image, contenu]) => {
      const bloc = creer("div", "ol-ruban-groupe");
      bloc.setAttribute("role", "group");
      bloc.setAttribute("aria-label", t(titre));
      const dedans = creer("div", "ol-ruban-dedans");
      for (const x of contenu) {
        if (Array.isArray(x)) {
          const colonne = creer("div", "ol-ruban-colonne");
          colonne.append(...x);
          dedans.append(colonne);
        } else {
          dedans.append(x);
        }
      }
      const resume = bouton(titre, image, null, { ...g, menu: b => ouvrirGroupe(b, dedans, bloc) });
      resume.classList.add("ol-ruban-resume");
      bloc.append(resume, dedans, creer("span", "ol-ruban-titre", t(titre)));
      return bloc;
    });
    p.append(...blocs);
    corps.append(p);
    return { o, p, blocs };
  });
  ruban.append(onglets, corps, fleche());
  conteneur.after(ruban);

  /** Groupe replié faute de place : son contenu s'ouvre dessous, le temps d'un clic. */
  const volet = doc.createXULElement("panel");
  volet.id = "ol-ruban-volet";
  volet.setAttribute("type", "autocomplete-richlistbox"); // sans flèche
  volet.setAttribute("noautofocus", "true");
  doc.getElementById("mainPopupSet").append(volet);
  let rendre = null;
  function ouvrirGroupe(ancre, dedans, bloc) {
    rendre?.();
    volet.append(dedans);
    rendre = () => {
      bloc.querySelector(".ol-ruban-titre").before(dedans);
      rendre = null;
    };
    volet.openPopup(ancre, "after_start");
  }
  volet.addEventListener("popuphidden", event => event.target == volet && rendre?.());
  volet.addEventListener("click", event => event.target.closest(".ol-b:not(.ol-b-menu)") && volet.hidePopup());

  let choisi = 0;
  const montrer = i => {
    choisi = i;
    panneaux.forEach(({ o, p }, n) => {
      o.setAttribute("aria-selected", String(n == i));
      o.tabIndex = n == i ? 0 : -1;
      p.hidden = n != i;
    });
    corps.hidden = seuls() && !deplie;
    ruban.toggleAttribute("ol-seuls", seuls());
    actualiser();
    ajuster();
  };
  onglets.addEventListener("keydown", event => {
    const pas = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    const bout = { Home: 0, End: panneaux.length - 1 }[event.key];
    if (pas || bout !== undefined) {
      const suivant = bout ?? (choisi + pas * (win.getComputedStyle(onglets).direction == "rtl" ? -1 : 1) + panneaux.length) % panneaux.length;
      deplie = true;
      montrer(suivant);
      panneaux[suivant].o.focus();
      event.preventDefault();
    }
  });
  /** « Onglets uniquement » : une fois l'action faite, ou au clic ailleurs, le ruban se referme. */
  function fini() {
    if (seuls() && deplie) {
      deplie = false;
      montrer(choisi);
    }
  }
  const ailleurs = event => !ruban.contains(event.target) && fini();
  win.addEventListener("mousedown", ailleurs, true);

  // ---- Place : on allège les groupes, du dernier au premier, tant que ça dépasse.
  const ajuster = () => {
    const { p, blocs } = panneaux[choisi];
    if (!ruban.getClientRects().length || corps.hidden) {
      return;
    }
    blocs.forEach(b => b.classList.remove("serre", "replie"));
    // D'abord les petits boutons sans leur texte, puis le groupe entier derrière un seul bouton.
    for (const [palier, b] of ["serre", "replie"].flatMap(x => blocs.toReversed().map(b => [x, b]))) {
      if (p.scrollWidth <= p.clientWidth + 1) {
        break;
      }
      const avant = b.offsetWidth;
      b.classList.add(palier);
      if (b.offsetWidth >= avant) {
        b.classList.remove(palier); // un groupe déjà étroit ne gagne rien à être replié
      }
    }
  };

  // ---- État des boutons
  const actualiser = () => {
    if (!racine.hasAttribute("ol-mail")) {
      return;
    }
    for (const f of boutons) {
      try {
        f();
      } catch (e) {
        // Onglet en train de changer : le prochain passage le verra.
      }
    }
  };
  let prevu = 0;
  function bientot() {
    prevu ||= win.setTimeout(() => {
      prevu = 0;
      actualiser();
    }, 60);
  }
  win.olRubanMaj = bientot; // appelé par la liste des mails
  const surOnglet = () => win.setTimeout(() => {
    racine.toggleAttribute("ol-mail", !tabmail || ["mail3PaneTab", "mailMessageTab"].includes(tabmail.currentTabInfo?.mode.name));
    actualiser();
    ajuster();
  }, 0);
  const appliquer = () => {
    racine.setAttribute("ol-ruban", classique() ? "classique" : "simplifie");
    deplie = false;
    montrer(choisi);
  };
  const guetteur = new win.MutationObserver(bientot);
  for (const c of suivies) {
    const e = doc.getElementById(c);
    e && guetteur.observe(e, { attributes: true, attributeFilter: ["disabled"] });
  }
  const mesure = new win.ResizeObserver(() => ajuster());
  mesure.observe(ruban);
  const obs = {
    observe(_s, _t, nom) {
      nom == PREF_RAPIDES && majRapides();
      nom.startsWith("extensions.") ? appliquer() : bientot();
      nom == "mail.uifontsize" && win.setTimeout(ajuster, 100);
    },
  };
  const PREFS_SUIVIES = [PREF_RUBAN, PREF_ONGLETS_SEULS, PREF_RAPIDES, "mail.uidensity", "mail.uifontsize", "mail.pane_config.dynamic"];
  PREFS_SUIVIES.forEach(p => Services.prefs.addObserver(p, obs));
  Services.obs.addObserver(bientot, "network:offline-status-changed");
  const surPage = () => bientot();
  win.addEventListener("commandstate", surPage);
  win.addEventListener("command", surPage); // un menu de Thunderbird a pu changer un tri, un volet…
  const panneauJour = doc.getElementById("today-pane-panel");
  panneauJour && guetteur.observe(panneauJour, { attributes: true, attributeFilter: ["collapsed"] });
  tabmail?.tabContainer.addEventListener("TabSelect", surOnglet);
  const message = !tabmail && doc.getElementById("messageBrowser");
  message && message.addEventListener("MsgLoaded", surPage, true);
  const guetteurMails = {
    QueryInterface: ChromeUtils.generateQI(["nsIFolderListener"]),
    onFolderPropertyFlagChanged: bientot,
  };
  tabmail || MailServices.mailSession.AddFolderListener(guetteurMails, Ci.nsIFolderListener.propertyFlagChanged);
  majRapides();
  surOnglet();
  appliquer();
  creerTouches(win, {
    annuler,
    onglets: () => panneaux.map(x => x.o),
    contenu: () => [...panneaux[choisi].p.querySelectorAll(".ol-b"), doc.getElementById("ol-ruban-fleche-principale")],
    ouvert: () => ruban.getClientRects().length > 0 && !menus?.sert(),
    menus,
  });

  annuler.push(() => {
    win.clearTimeout(prevu);
    volet.hidePopup();
    rendre?.();
    PREFS_SUIVIES.forEach(p => Services.prefs.removeObserver(p, obs));
    Services.obs.removeObserver(bientot, "network:offline-status-changed");
    win.removeEventListener("commandstate", surPage);
    win.removeEventListener("command", surPage);
    win.removeEventListener("mousedown", ailleurs, true);
    tabmail?.tabContainer.removeEventListener("TabSelect", surOnglet);
    message && message.removeEventListener("MsgLoaded", surPage, true);
    tabmail || MailServices.mailSession.RemoveFolderListener(guetteurMails);
    guetteur.disconnect();
    mesure.disconnect();
    delete win.olRubanMaj;
    ["ol-ruban", "ol-mail"].forEach(a => racine.removeAttribute(a));
    ["ol-menu-ruban", "ol-menu-bouton", "ol-menu-dossiers"].forEach(id => doc.getElementById(id)?.remove());
    volet.remove();
    ruban.remove();
  });
}
