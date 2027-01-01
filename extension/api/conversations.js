/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Conversations : ligne repliée présentée par son message le plus récent, mails empilés dans le
 * volet de lecture, et choix du mode. Chaque mail ouvert est affiché par la page « about:message »
 * de Thunderbird, comme un mail seul : mêmes protections, mêmes boutons. */

/* global Services, Ci, ChromeUtils */

const PREF_GROUPER = "extensions.modernribbon.conversations"; // « 1:123 » par conversation, « 0:123 » un par un, « 2:123 » par critère de tri ; 123 = moment du choix
const PREF_NATIF = "mailnews.default_view_flags"; // le même choix, dans Paramètres > Apparence
const PREF_PILE = "extensions.modernribbon.conversationLecture"; // recent, ancien, separe
const XHTML = "http://www.w3.org/1999/xhtml";
const NOMBRE_MAX = 100; // mails montrés dans une conversation
const HAUTEUR_MAX = 30000;
const REPONSES = new Set(["cmd_reply", "cmd_replySender", "cmd_replyGroup", "cmd_replyall", "cmd_replylist", "cmd_forward", "cmd_forwardInline", "cmd_forwardAttachment"]);

const MODES = ["showUnthreaded", "showThreaded", "showGroupedBySort"];
const modeNatif = () => {
  const drapeaux = Services.prefs.getIntPref(PREF_NATIF, 1);
  return drapeaux & Ci.nsMsgViewFlagsType.kGroupBySort ? 2 : drapeaux & Ci.nsMsgViewFlagsType.kThreadedDisplay ? 1 : 0;
};
const poserNatif = mode => {
  const { kGroupBySort, kThreadedDisplay } = Ci.nsMsgViewFlagsType;
  const autres = Services.prefs.getIntPref(PREF_NATIF, 1) & ~(kGroupBySort | kThreadedDisplay);
  Services.prefs.setIntPref(PREF_NATIF, autres | [0, kThreadedDisplay, kGroupBySort][mode]);
};
/** Le nôtre d'abord : le guetteur n'a alors plus rien à faire. */
function choisirGroupement(mode) {
  Services.prefs.setStringPref(PREF_GROUPER, `${mode}:${Date.now()}`);
  poserNatif(mode);
}
/** Notre menu et les paramètres de Thunderbird disent toujours la même chose, d'où que vienne le choix. */
function guetterGroupement(annuler) {
  const choix = Services.prefs.getStringPref(PREF_GROUPER, "");
  if (choix && Number(choix[0]) != modeNatif()) {
    poserNatif(Number(choix[0]));
  }
  const guetteur = () => {
    if (Services.prefs.getStringPref(PREF_GROUPER, "")[0] != modeNatif()) {
      choisirGroupement(modeNatif());
    }
  };
  Services.prefs.addObserver(PREF_NATIF, guetteur);
  annuler.push(() => Services.prefs.removeObserver(PREF_NATIF, guetteur));
}

/** Les messages de la conversation repliée à cette ligne, du plus ancien au plus récent ; [] si elle est dépliée ou seule. */
function conversationRepliee(vue, index) {
  try {
    const drapeaux = vue.getFlagsAt(index);
    if (!(drapeaux & Ci.nsMsgMessageFlags.Elided) || drapeaux & 0x20000000 /* titre de groupe */) {
      return [];
    }
    return vue.getCollapsedMsgHdrsAt(index).sort((a, b) => a.date - b.date);
  } catch (e) {
    return []; // vue sans conversations, ou en cours de construction
  }
}

function creerConversations(win, t, { annuler, envelopper, nomSeul, initiales, peindre, dateCourte }) {
  const doc = win.document;
  const { DisplayNameUtils } = ChromeUtils.importESModule("resource:///modules/DisplayNameUtils.sys.mjs");
  const { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");
  const { MailUtils } = ChromeUtils.importESModule("resource:///modules/MailUtils.sys.mjs");
  const { MessageArchiver } = ChromeUtils.importESModule("resource:///modules/MessageArchiver.sys.mjs");
  const { Gloda } = ChromeUtils.importESModule("resource:///modules/gloda/GlodaPublic.sys.mjs");
  const html = (nom, classe, texte) => {
    const e = doc.createElementNS(XHTML, nom);
    if (classe) {
      e.className = classe;
    }
    if (texte) {
      e.textContent = texte;
    }
    return e;
  };
  const auteur = message => nomSeul(DisplayNameUtils.formatDisplayNameList(message.mime2DecodedAuthor, "from")) || message.mime2DecodedAuthor;
  const lecture = () => Services.prefs.getStringPref(PREF_PILE, "recent");

  // ---- Le volet
  const volet = html("section", "ol-fil");
  volet.hidden = true;
  const titre = html("h1", "ol-fil-titre");
  const compte = html("span", "ol-fil-nombre");
  const haut = html("header");
  haut.append(titre, compte);
  const pile = html("div", "ol-fil-pile");
  pile.setAttribute("role", "list");
  volet.append(haut, pile);
  win.messagePane.append(volet);

  let racine = null; // la conversation affichée
  let articles = new Map(); // identifiant du mail → { message, article, navigateur, suivi }
  let passage = 0;

  const marquer = ({ message, droite, article }) => {
    try {
      const signes = signesDe([message]);
      poserSignes(droite, signes, t);
      droite.querySelector(".ol-fil-drapeau").hidden = !signes.suivi;
      article.classList.toggle("ol-suivi", signes.suivi);
    } catch (e) {
      // Mail déjà supprimé.
    }
  };
  const fermer = fiche => {
    fiche.suivi?.disconnect();
    fiche.suivi = null;
    const nav = fiche.navigateur;
    fiche.navigateur = null;
    try {
      nav?.contentWindow?.displayMessage?.();
    } catch (e) {
      // Page déjà partie.
    }
    nav?.remove();
    marquer(fiche); // une étiquette ou un drapeau a pu être mis pendant la lecture
    fiche.article.setAttribute("aria-expanded", "false");
    fiche.tete.setAttribute("aria-expanded", "false");
  };
  observerSuivi(annuler, () => articles.forEach(marquer));
  const vider = () => {
    passage++;
    for (const fiche of articles.values()) {
      fermer(fiche);
    }
    articles = new Map();
    pile.replaceChildren();
    racine = null;
    volet.hidden = true;
  };

  /** Donne au mail ouvert la hauteur de son contenu : c'est toute la pile qui défile. */
  const mesurer = fiche => {
    const page = fiche.navigateur?.contentDocument;
    const corps = page?.getElementById("messagepane")?.contentDocument;
    if (!corps?.documentElement || !corps.body) {
      return;
    }
    const f = corps.defaultView;
    const style = f.getComputedStyle(corps.body);
    const texte = Math.max(corps.documentElement.getBoundingClientRect().height, corps.body.getBoundingClientRect().bottom + f.scrollY + parseFloat(style.marginBottom || 0));
    const barre = corps.documentElement.scrollWidth > f.innerWidth + 1 ? 16 : 0; // mail plus large que le volet
    let reste = 0;
    for (const e of page.getElementById("messagepane").parentNode.children) {
      if (e.id != "messagepane" && !["absolute", "fixed"].includes(page.defaultView.getComputedStyle(e).position)) {
        reste += e.getBoundingClientRect().height;
      }
    }
    const zoom = f.devicePixelRatio / page.defaultView.devicePixelRatio || 1; // le texte seul est agrandi
    fiche.navigateur.style.blockSize = `${Math.min(Math.ceil(texte * zoom + barre + reste) + 2, HAUTEUR_MAX)}px`;
  };

  /** Déplie, dans la page du mail, la conversation dont il est le premier : sinon une action les viserait tous. */
  const seul = page => {
    const vue = page.gDBView;
    const [i] = vue?.getIndicesForSelection() ?? [];
    if (i !== undefined && vue.getFlagsAt(i) & Ci.nsMsgMessageFlags.Elided) {
      vue.toggleOpenState(i);
    }
  };

  /**
   * Thunderbird envoie certaines commandes d'un mail affiché (supprimer, archiver, déplacer…) à la
   * liste, donc à toute la conversation choisie. Ici, un bouton d'un mail n'agit que sur ce mail.
   */
  const isoler = (page, message) => {
    const commandes = page.commandController;
    const siSeul = suite => (...args) => {
      const choisis = page.gDBView.getSelectedMsgHdrs();
      if (choisis.length == 1 && choisis[0].messageId == message.messageId) {
        suite(...args);
      } else {
        console.error("LookLikeOutlook: action ignorée, le mail visé n'est pas certain");
      }
    };
    const supprimer = definitif => siSeul(() => {
      if (MailUtils.confirmDelete(definitif, page.gDBView, page.gFolder)) {
        page.gDBView.doCommand(Ci.nsMsgViewCommandType[definitif ? "deleteNoTrash" : "deleteMsg"]);
      }
    });
    const deplacer = siSeul(cible => {
      if (message.folder != cible) {
        MailServices.copy.copyMessages(message.folder, [message], cible, true, null, true, true);
      }
      Services.prefs.setStringPref("mail.last_msg_movecopy_target_uri", cible.URI);
      Services.prefs.setBoolPref("mail.last_msg_movecopy_was_move", true);
    });
    Object.assign(commandes._callbackCommands, {
      cmd_deleteMessage: supprimer(false),
      cmd_shiftDeleteMessage: supprimer(true),
      cmd_moveMessage: deplacer,
      cmd_moveToFolderAgain: siSeul(() => {
        const cible = MailUtils.getOrCreateFolder(Services.prefs.getStringPref("mail.last_msg_movecopy_target_uri"));
        commandes.doCommand(Services.prefs.getBoolPref("mail.last_msg_movecopy_was_move") ? "cmd_moveMessage" : "cmd_copyMessage", cible);
      }),
      cmd_archive: siSeul(() => {
        const archiveur = new MessageArchiver();
        archiveur.interactive = true;
        archiveur.archiveMessages([message]);
      }),
    });
    const avant = page.goDoCommand;
    page.goDoCommand = commande => (commandes.supportsCommand(commande) ? commandes.doCommand(commande) : avant.call(page, commande));
  };

  const ouvrir = fiche => {
    if (fiche.navigateur) {
      return;
    }
    const nav = doc.createXULElement("browser");
    nav.setAttribute("src", "about:message");
    fiche.navigateur = nav;
    fiche.article.setAttribute("aria-expanded", "true");
    fiche.tete.setAttribute("aria-expanded", "true");
    fiche.article.classList.remove("ol-non-lu");
    nav.addEventListener(
      "load",
      event => {
        if (fiche.navigateur != nav || event.target != nav.contentDocument || nav.contentWindow.location.href != "about:message") {
          return;
        }
        nav.docShell.allowDNSPrefetch = false;
        nav.contentDocument.documentElement.setAttribute("ol-dans-fil", "");
        nav.contentWindow.addEventListener("MsgLoaded", () => {
          const page = nav.contentDocument;
          const zone = page?.getElementById("messagepane");
          if (fiche.navigateur != nav || !zone?.contentDocument?.body) {
            return;
          }
          fiche.suivi?.disconnect();
          let prevu = 0;
          const bientot = () => {
            prevu ||= win.setTimeout(() => {
              prevu = 0;
              mesurer(fiche);
            }, 20);
          };
          const suivi = new win.ResizeObserver(bientot);
          suivi.observe(zone.contentDocument.body);
          for (const e of zone.parentNode.children) {
            if (e != zone) {
              suivi.observe(e);
            }
          }
          fiche.suivi = suivi;
          win.top.goUpdateCommand?.("cmd_reply");
          ["cmd_replyall", "cmd_forward", "cmd_replySender"].forEach(c => win.top.goUpdateCommand?.(c));
          win.top.document.commandDispatcher.updateCommands("mail-toolbar");
          zone.contentDocument.addEventListener("load", bientot, true); // images
          let finesse = zone.contentWindow.devicePixelRatio;
          zone.contentWindow.addEventListener("resize", ({ target }) => {
            if (target.devicePixelRatio != finesse) {
              finesse = target.devicePixelRatio;
              bientot(); // zoom
            }
          });
          mesurer(fiche);
        });
        isoler(nav.contentWindow, fiche.message);
        // Un mail d'un autre dossier (réponse envoyée) n'est pas dans la vue de la liste : il lui faut la sienne.
        const ici = win.gDBView.findIndexOfMsgHdr(fiche.message, false) != 0xffffffff || fiche.message.folder.URI == win.gFolder?.URI;
        nav.contentWindow.displayMessage(fiche.message.folder.getUriForMsg(fiche.message), ici ? win.gViewWrapper : undefined);
        seul(nav.contentWindow);
      },
      { capture: true }
    );
    fiche.article.append(nav);
  };

  const creerFiche = message => {
    const article = html("article");
    article.setAttribute("role", "listitem");
    article.setAttribute("aria-expanded", "false");
    article.classList.toggle("ol-non-lu", !message.isRead);
    const tete = html("button", "ol-fil-tete");
    tete.type = "button";
    tete.setAttribute("aria-expanded", "false");
    const nom = auteur(message);
    const pastille = html("span", "ol-pastille", initiales(nom));
    pastille.setAttribute("aria-hidden", "true");
    peindre(pastille, nom);
    const date = new Date(message.date / 1000);
    const quand = html("time", "", dateCourte(date));
    quand.title = date.toLocaleString(Services.locale.regionalPrefsLocales[0]);
    const droite = html("span", "ol-fil-droite");
    droite.append(html("span", "ol-importance"), html("span", "ol-categories"), html("span", "ol-fait"), html("span", "ol-fil-drapeau"), quand);
    const fiche = { message, cle: message.messageKey, article, tete, droite, navigateur: null, suivi: null };
    marquer(fiche);
    fiche.apercu = html("span", "ol-fil-apercu", apercuDe(message));
    const dossier = message.folder.URI == win.gFolder?.URI ? "" : message.folder.localizedName;
    tete.append(pastille, html("span", "ol-fil-nom", nom), html("span", "ol-fil-dossier", dossier), droite, fiche.apercu, html("span", "ol-fil-chevron"));
    tete.addEventListener("click", () => (fiche.navigateur ? fermer(fiche) : ouvrir(fiche)));
    article.append(tete);
    return fiche;
  };

  /** Met la pile à jour : les mails déjà ouverts et la position de lecture ne bougent pas. */
  const ranger = messages => {
    const uniques = new Map();
    for (const m of messages.toSorted((a, b) => a.date - b.date).slice(-NOMBRE_MAX)) {
      if (!uniques.has(m.messageId)) {
        uniques.set(m.messageId, m);
      }
    }
    for (const [id, fiche] of articles) {
      const m = uniques.get(id);
      if (!m || m.messageKey != fiche.cle || m.folder.URI != fiche.message.folder.URI) {
        fermer(fiche); // parti, ou rangé dans un autre dossier : sa ligne est refaite
        fiche.article.remove();
        articles.delete(id);
      }
    }
    for (const [id, m] of uniques) {
      if (!articles.has(id)) {
        articles.set(id, creerFiche(m));
      }
    }
    const ordre = [...uniques.keys()];
    if (lecture() == "recent") {
      ordre.reverse();
    }
    ordre.forEach((id, i) => {
      const { article } = articles.get(id);
      if (pile.children[i] != article) {
        pile.insertBefore(article, pile.children[i] ?? null); // un mail ouvert ne change de place que si l'ordre change
      }
    });
    compte.textContent = ordre.length;
  };

  /** Ajoute ce qui est rangé ailleurs, surtout les réponses envoyées, quand l'index de Thunderbird les connaît. */
  const completer = (messages, jeton) => {
    const EXCLUS = Ci.nsMsgFolderFlags.Trash | Ci.nsMsgFolderFlags.Junk | Ci.nsMsgFolderFlags.Drafts | Ci.nsMsgFolderFlags.Templates | Ci.nsMsgFolderFlags.Queue;
    const ecoute = suite => ({ onItemsAdded() {}, onItemsModified() {}, onItemsRemoved() {}, onQueryCompleted: suite });
    try {
      volet.olRequete = Gloda.getMessageCollectionForHeader(messages[0], ecoute(trouves => {
        const suite = trouves.items.find(x => x.headerMessageID == messages[0].messageId)?.conversation;
        if (jeton != passage || !suite) {
          return;
        }
        volet.olRequete = suite.getMessagesCollection(ecoute(tous => {
          if (jeton != passage) {
            return;
          }
          const autres = tous.items.map(x => x.folderMessage).filter(m => m && !m.folder.isSpecialFolder(EXCLUS, true));
          if (autres.some(m => !articles.has(m.messageId))) {
            ranger([...messages, ...autres]);
          }
        }));
      }));
    } catch (e) {
      // Index désactivé : la conversation du dossier suffit.
    }
  };

  const montrer = messages => {
    const cle = `${messages[0].folder.URI}#${win.gDBView.getThreadContainingMsgHdr(messages[0])?.threadKey}`;
    const meme = cle == racine && !volet.hidden;
    if (!meme) {
      vider();
      racine = cle;
      haut.scrollIntoView();
    }
    const jeton = ++passage;
    titre.textContent = messages[0].mime2DecodedSubject || t("emptySubject");
    volet.hidden = false;
    ranger(messages);
    const dernier = articles.get(messages.at(-1).messageId);
    if (![...articles.values()].some(f => f.navigateur)) {
      ouvrir(dernier);
    }
    if (!meme) {
      if (lecture() == "ancien") {
        win.requestAnimationFrame(() => dernier.article.scrollIntoView({ block: "start" }));
      }
    }
    completer(messages, jeton);
    demanderApercus(messages);
  };
  const demanderApercus = messages => {
    const vides = messages.filter(m => !m.getStringProperty("preview"));
    const remplir = () => {
      for (const { message, apercu } of articles.values()) {
        apercu.textContent ||= apercuDe(message);
      }
    };
    for (const [dossier, liste] of Map.groupBy(vides, m => m.folder)) {
      try {
        dossier.fetchMsgPreviewText(liste.map(m => m.messageKey), { OnStartRunningUrl() {}, OnStopRunningUrl: () => win.setTimeout(remplir, 50) });
        win.setTimeout(remplir, 50);
      } catch (e) {
        // Pas d'aperçu pour ce type de dossier.
      }
    }
  };

  // ---- Quand Thunderbird change de message
  const voletMessage = win.messagePane;
  for (const nom of ["displayMessage", "displayWebPage", "clearAll"]) {
    annuler.push(envelopper(voletMessage, nom, avant => function (...args) {
      vider();
      return avant.apply(this, args);
    }));
  }
  annuler.push(
    envelopper(voletMessage, "displayMessages", avant => function (messages = [], ...reste) {
      let pileVoulue = false;
      try {
        const vue = win.gDBView;
        pileVoulue =
          lecture() != "separe" && messages.length > 1 && vue.selection.count == 1 && !this.classList.contains("collapsed-by-splitter") && conversationRepliee(vue, win.threadTree.selectedIndex).length > 1;
      } catch (e) {
        // Sélection en train de changer.
      }
      if (!pileVoulue) {
        vider();
        return avant.call(this, messages, ...reste);
      }
      avant.call(this, []); // vide les autres volets, met à jour le compteur
      const tries = messages.filter(m => !m.isKilled).sort((a, b) => a.date - b.date);
      return montrer(tries.length ? tries : messages);
    }),
    envelopper(voletMessage, "visibleMessagePaneBrowser", avant => function () {
      const ouvert = !volet.hidden && [...articles.values()].find(f => f.navigateur?.contentWindow?.getMessagePaneBrowser);
      return ouvert ? ouvert.navigateur.contentWindow.getMessagePaneBrowser() : avant.call(this);
    })
  );
  // Clic droit dans un mail empilé : son propre menu, pas celui de la liste.
  annuler.push(
    envelopper(win, "openContextMenu", avant => function (envoi, navigateur, ...reste) {
      const page = [...articles.values()].map(f => f.navigateur?.contentWindow).find(f => f && f == navigateur.ownerDocument.defaultView);
      if (!page || navigateur.id != "messagepane") {
        return avant.call(this, envoi, navigateur, ...reste);
      }
      page.mailContextMenu.setAsMessagePaneContextMenu(envoi.data, envoi.target.browsingContext);
      const { screenXDevPx, screenYDevPx } = envoi.data.context;
      page.document.getElementById("mailContext").openPopupAtScreen(screenXDevPx / page.devicePixelRatio, screenYDevPx / page.devicePixelRatio, true);
      return true;
    }),
    // Répondre et transférer, depuis le ruban ou le clavier : le plus récent des mails ouverts.
    ...["isCommandEnabled", "doCommand"].map(nom => envelopper(win.commandController, nom, avant => function (commande, ...args) {
      const page = REPONSES.has(commande) && !volet.hidden && [...articles.values()].filter(f => f.navigateur?.contentWindow?.gMessage).sort((a, b) => b.message.date - a.message.date)[0]?.navigateur.contentWindow;
      return page ? page.commandController[nom](commande, ...args) : avant.call(this, commande, ...args);
    }))
  );
  const revoir = () => win.threadTree?.selectedIndices.length == 1 && win.gDBView?.getSelectedMsgHdrs().length > 1 && voletMessage.displayMessages(win.gDBView.getSelectedMsgHdrs());

  // ---- Grouper ou non : le choix vaut pour tous les dossiers, à leur prochaine ouverture.
  const appliquer = () => {
    const choix = Services.prefs.getStringPref(PREF_GROUPER, "");
    const vue = win.gViewWrapper;
    if (!choix || !win.gFolder || !vue || vue.isSynthetic || win.gFolder.isServer || win.gFolder.getStringProperty("olConversations") == choix) {
      return;
    }
    // Noté dans le dossier : ensuite, le menu de Thunderbird reste libre de le changer.
    win.gFolder.setStringProperty("olConversations", choix);
    const mode = MODES[choix[0]];
    if (!vue[mode]) {
      vue[mode] = true;
      // La sélection n'a pas forcément changé, mais ce qu'elle désigne, si.
      win.setTimeout(() => win.threadTree.dispatchEvent(new win.CustomEvent("select")), 0);
    }
  };
  const surDossier = () => win.setTimeout(appliquer, 0);
  win.addEventListener("folderURIChanged", surDossier);
  Services.prefs.addObserver(PREF_GROUPER, surDossier);
  annuler.push(() => win.removeEventListener("folderURIChanged", surDossier), () => Services.prefs.removeObserver(PREF_GROUPER, surDossier));
  // « Appliquer l'affichage à… » de Thunderbird : ces dossiers ont leur choix, on n'y revient pas.
  annuler.push(envelopper(win.threadPane, "_applyView", avant => function (dossier, enfants) {
    const choix = Services.prefs.getStringPref(PREF_GROUPER, "");
    const noter = d => d.isServer || d.setStringProperty("olConversations", choix);
    enfants ? MailUtils.takeActionOnFolderAndDescendents(dossier, noter) : noter(dossier);
    return avant.call(this, dossier, enfants);
  }));
  annuler.push(() => {
    const affichee = !volet.hidden;
    vider();
    volet.remove();
    // Rend la conversation choisie au sommaire de Thunderbird, une fois ses fonctions remises.
    if (affichee) {
      win.setTimeout(() => win.threadPane && revoir(), 0);
    }
  });

  return {
    /** Le mail ouvert le plus récent de la conversation : zoom, impression… Rien si elle n'est pas affichée. */
    lecture: () =>
      volet.hidden ? null : [...articles.values()].filter(f => f.navigateur?.contentWindow?.gMessage).sort((a, b) => b.message.date - a.message.date)[0]?.navigateur.contentWindow.getMessagePaneBrowser() ?? null,
    /** Pour le menu d'affichage : [titre, [[texte, coché ?, action], …]] */
    menus: () => [
      [t("convList"), [
        [t("convGroup"), !!win.gViewWrapper?.showThreaded, () => choisirGroupement(1)],
        [t("convSingle"), !!win.gViewWrapper?.showUnthreaded, () => choisirGroupement(0)],
        [t("convBySort"), !!win.gViewWrapper?.showGroupedBySort, () => choisirGroupement(2)],
      ]],
      [t("convPane"), [["convNewestTop", "recent"], ["convNewestBottom", "ancien"], ["convSeparate", "separe"]].map(([cle, valeur]) => [t(cle), lecture() == valeur, () => {
        Services.prefs.setStringPref(PREF_PILE, valeur);
        vider();
        revoir();
      }])],
    ],
  };
}
