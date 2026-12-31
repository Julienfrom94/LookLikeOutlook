/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Ce qui se pose sur un mail ou une réunion : importance, suivi, catégories ; et les menus du clic droit
 * qui les donnent. Les catégories des mails sont les étiquettes de Thunderbird, le suivi son « étoile » :
 * tout reste lisible sans l'extension. L'échéance est une tâche de l'agenda, liée au mail. */

/* global Services, Ci, ChromeUtils */

var { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");
var { cal } = ChromeUtils.importESModule("resource:///modules/calendar/calUtils.sys.mjs");

const SUIVI = "olSuivi"; // noté sur le mail : « 2027-01-31 » (échéance) ou « fait »
const SUIVI_CHANGE = "looklikeoutlook-suivi";
const DOC_XHTML = "http://www.w3.org/1999/xhtml";
const icone = nom => `url("resource://modern-ribbon/icons/${nom}.svg")`;

// ---------------------------------------------------------------- Lire et montrer

/** Ce qu'un mail, ou une conversation repliée, porte de particulier. */
function signesDe(messages) {
  const { nsMsgPriority: P } = Ci;
  const cles = new Set(messages.toReversed().flatMap(m => m.getStringProperty("keywords").split(" ")));
  const suivis = messages.filter(m => m.isFlagged);
  const dates = suivis.map(m => m.getStringProperty(SUIVI)).filter(d => /^\d/.test(d)).sort();
  return {
    haute: messages.some(m => m.priority >= P.high),
    basse: messages.every(m => m.priority == P.low || m.priority == P.lowest),
    suivi: !!suivis.length,
    echeance: dates[0] ? new Date(`${dates[0]}T00:00`) : null,
    fait: !suivis.length && messages.some(m => m.getStringProperty(SUIVI) == "fait"),
    categories: [...cles].filter(c => c && MailServices.tags.isValidKey(c)).map(c => ({ nom: MailServices.tags.getTagForKey(c), couleur: MailServices.tags.getColorForKey(c) })),
  };
}

var dateLongue = date => date.toLocaleDateString(Services.locale.appLocaleAsBCP47, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** Les zones « ol-importance », « ol-categories » et « ol-fait » d'une ligne ; rend la phrase pour les lecteurs d'écran. */
function poserSignes(zone, signes, t) {
  const { haute, basse, fait, echeance, categories } = signes;
  const importance = zone.querySelector(".ol-importance");
  importance.className = `ol-importance${haute ? " haute" : basse ? " basse" : ""}`;
  importance.title = haute ? t("highImportance") : basse ? t("lowImportance") : "";
  const termine = zone.querySelector(".ol-fait");
  termine.hidden = !fait;
  termine.title = fait ? t("followUpDone") : "";
  const carres = zone.querySelector(".ol-categories");
  carres.replaceChildren(
    ...categories.slice(0, 4).map(({ couleur }) => {
      const e = zone.ownerDocument.createElementNS(DOC_XHTML, "span");
      e.style.setProperty("--ol-teinte", couleur || "currentColor");
      return e;
    })
  );
  carres.title = categories.map(c => c.nom).join(", ");
  return [importance.title, termine.title, echeance ? t("followUpDue", dateLongue(echeance)) : "", ...categories.map(c => c.nom)].filter(Boolean).join(", ");
}

// ---------------------------------------------------------------- Suivi

const principale = () => Services.wm.getMostRecentWindow("mail:3pane");
const jour = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

/** L'agenda qui reçoit les échéances : celui choisi dans Thunderbird, sinon le premier possible. */
function agendaDesTaches() {
  const accepte = a => a && !a.getProperty("disabled") && cal.acl.isCalendarWritable(a) && cal.acl.userCanAddItemsToCalendar(a) && a.getProperty("capabilities.tasks.supported") !== false;
  let choisi = null;
  try {
    choisi = principale().getSelectedCalendar();
  } catch (e) {
    // Agenda pas encore chargé.
  }
  return accepte(choisi) ? choisi : cal.manager.getCalendars().find(accepte) ?? null;
}
const idTache = message => `suivi-${message.messageId.replace(/[^\w.@-]/g, "_")}`;
async function tacheDe(message) {
  for (const agenda of cal.manager.getCalendars()) {
    if (agenda.getProperty("disabled")) {
      continue;
    }
    try {
      const tache = await agenda.getItem(idTache(message));
      if (tache) {
        return tache;
      }
    } catch (e) {
      // Agenda injoignable.
    }
  }
  return null;
}
function nouvelleTache(message) {
  const { CalTodo } = ChromeUtils.importESModule("resource:///modules/CalTodo.sys.mjs");
  const tache = new CalTodo();
  tache.id = idTache(message);
  tache.title = message.mime2DecodedSubject || message.mime2DecodedAuthor;
  tache.setProperty("URL", `mid:${message.messageId}`); // Thunderbird en fait un lien vers le mail
  return tache;
}
const enDateAgenda = date => cal.createDateTime(jour(date).replaceAll("-", ""));

/** Note le suivi sur les mails. L'ordre compte : la note d'abord, l'indicateur ensuite (voir guetterSuivi). */
function noterSuivi(messages, valeur, indicateur) {
  for (const [dossier, liste] of Map.groupBy(messages, m => m.folder)) {
    for (const m of liste) {
      m.setStringProperty(SUIVI, valeur);
    }
    const aChanger = liste.filter(m => m.isFlagged != indicateur);
    if (aChanger.length) {
      dossier.markMessagesFlagged(aChanger, indicateur);
    }
  }
  Services.obs.notifyObservers(null, SUIVI_CHANGE);
}

/** Suivi avec une échéance (tâche créée ou déplacée), ou sans si « date » est nul. */
async function suivre(messages, date) {
  noterSuivi(messages, date ? jour(date) : "", true);
  for (const m of messages) {
    const avant = await tacheDe(m);
    if (!date) {
      if (avant) {
        await avant.calendar.deleteItem(avant);
      }
      continue;
    }
    const tache = avant ? avant.clone() : nouvelleTache(m);
    tache.entryDate = null;
    tache.dueDate = enDateAgenda(date);
    tache.isCompleted = false;
    if (avant) {
      await avant.calendar.modifyItem(tache, avant);
    } else {
      const agenda = agendaDesTaches();
      tache.calendar = agenda;
      await agenda?.addItem(tache);
    }
  }
}
async function terminerSuivi(messages) {
  noterSuivi(messages, "fait", false);
  for (const m of messages) {
    const avant = await tacheDe(m);
    if (avant && !avant.isCompleted) {
      const tache = avant.clone();
      tache.isCompleted = true;
      await avant.calendar.modifyItem(tache, avant);
    }
  }
}
async function effacerSuivi(messages) {
  noterSuivi(messages, "", false);
  for (const m of messages) {
    const avant = await tacheDe(m);
    if (avant) {
      await avant.calendar.deleteItem(avant);
    }
  }
}

/** « Personnalisé » et « Ajouter un rappel » : la fenêtre de tâche de Thunderbird, déjà remplie. */
async function reglerSuivi(messages, rappel) {
  const [message] = messages;
  const avant = await tacheDe(message);
  const tache = avant ? avant.clone() : nouvelleTache(message);
  const agenda = avant?.calendar ?? agendaDesTaches();
  if (!agenda) {
    return;
  }
  tache.calendar = agenda;
  if (!tache.dueDate) {
    const date = cal.dtz.now();
    date.day += 1;
    date.hour = 9;
    date.minute = date.second = 0;
    tache.dueDate = date;
  }
  if (rappel && !tache.getAlarms().length) {
    const { CalAlarm } = ChromeUtils.importESModule("resource:///modules/CalAlarm.sys.mjs");
    const alarme = new CalAlarm();
    alarme.related = Ci.calIAlarm.ALARM_RELATED_END;
    alarme.offset = cal.createDuration("PT0S");
    alarme.action = "DISPLAY";
    tache.addAlarm(alarme);
  }
  let enregistree = avant;
  const enregistrer = async (voulue, cible, _origine, ecoute) => {
    const copie = voulue.clone();
    copie.id = idTache(message);
    copie.calendar = cible;
    if (enregistree && enregistree.calendar.id != cible.id) {
      await enregistree.calendar.deleteItem(enregistree);
      enregistree = null;
    }
    enregistree = enregistree ? await cible.modifyItem(copie, enregistree) : await cible.addItem(copie);
    noterSuivi(messages, copie.dueDate ? jour(cal.dtz.dateTimeToJsDate(copie.dueDate)) : "", true);
    ecoute?.onTransactionComplete?.(enregistree);
  };
  principale().openEventDialog(tache, agenda, avant ? "modify" : "new", enregistrer);
}

/** Un clic sur le drapeau d'un mail qui a une échéance la termine, comme dans Outlook. */
function guetterSuivi(annuler) {
  const guetteur = {
    QueryInterface: ChromeUtils.generateQI(["nsIFolderListener"]),
    onFolderPropertyFlagChanged(message, propriete, avant, apres) {
      const { Marked } = Ci.nsMsgMessageFlags;
      if (propriete != "Flagged" || !(avant & Marked) == !(apres & Marked)) {
        return;
      }
      const note = message.getStringProperty(SUIVI);
      if (apres & Marked) {
        note == "fait" && message.setStringProperty(SUIVI, "");
      } else if (/^\d/.test(note)) {
        terminerSuivi([message]).catch(console.error);
      }
    },
  };
  MailServices.mailSession.AddFolderListener(guetteur, Ci.nsIFolderListener.propertyFlagChanged);
  annuler.push(() => MailServices.mailSession.RemoveFolderListener(guetteur));
}
var observerSuivi = (annuler, suite) => {
  Services.obs.addObserver(suite, SUIVI_CHANGE);
  annuler.push(() => Services.obs.removeObserver(suite, SUIVI_CHANGE));
};

// ---------------------------------------------------------------- Menus

function outilsMenu(doc) {
  const habiller = (e, nom, couleur) => {
    e.setAttribute("ol-icone", "");
    e.style.setProperty("--ol-i", icone(nom));
    couleur && e.style.setProperty("--ol-c", couleur);
    return e;
  };
  const deshabiller = e => {
    e.removeAttribute("ol-icone");
    ["--ol-i", "--ol-c"].forEach(p => e.style.removeProperty(p));
  };
  const element = (texte, nom, couleur, action) => {
    const e = doc.createXULElement("menuitem");
    e.className = "menuitem-iconic ol-ajout";
    e.setAttribute("label", texte);
    nom && habiller(e, nom, couleur);
    action && e.addEventListener("command", action);
    return e;
  };
  const sousMenu = (texte, nom, couleur, ...contenu) => {
    const e = doc.createXULElement("menu");
    e.className = "menu-iconic ol-ajout";
    e.setAttribute("label", texte);
    nom && habiller(e, nom, couleur);
    const popup = doc.createXULElement("menupopup");
    popup.append(...contenu);
    e.append(popup);
    return e;
  };
  const trait = () => {
    const e = doc.createXULElement("menuseparator");
    e.className = "ol-ajout";
    return e;
  };
  return { habiller, deshabiller, element, sousMenu, trait };
}
/** Un trait n'est utile qu'entre deux éléments visibles. */
function rangerTraits(popup) {
  let dernier = null;
  for (const e of popup.children) {
    if (e.localName == "menuseparator") {
      e.hidden = !dernier || dernier.localName == "menuseparator";
    }
    if (!e.hidden && !e.collapsed) {
      dernier = e;
    }
  }
  if (dernier?.localName == "menuseparator") {
    dernier.hidden = true;
  }
}

/**
 * Le menu des étiquettes de Thunderbird, présenté comme « Classer » d'Outlook : effacer, carrés de couleur, gérer.
 * « prefixe » : mailContext- (clic droit) ou button- (barre d'outils).
 */
function presenterCategories(popup) {
  const doc = popup.ownerDocument;
  const { habiller } = outilsMenu(doc);
  const [ajouter, gerer, effacer] = ["addNewTag", "manageTags", "tagRemoveAll"].map(n => popup.querySelector(`[id$="-${n}"]`));
  if (!ajouter || !gerer || !effacer) {
    return null;
  }
  // Seulement ce qui est fixe : les étiquettes, refaites à chaque ouverture, n'ont pas d'identifiant.
  const ordre = [...popup.children].filter(e => e.id || e.localName == "menuseparator");
  const avant = () => {
    popup.prepend(...ordre); // Thunderbird retrouve ses repères avant de refaire la liste
  };
  const apres = () => {
    const etiquettes = [...popup.children].filter(e => e.localName == "menuitem" && !ordre.includes(e));
    const noms = MailServices.tags.getAllTags();
    for (const e of etiquettes) {
      const etiquette = noms.find(n => n.key == e.value) ?? noms.find(n => e.getAttribute("data-l10n-args")?.includes(JSON.stringify(n.tag)));
      e.style.removeProperty("color");
      if (etiquette) {
        habiller(e, "carre_16", etiquette.color);
        e.classList.add("ol-categorie");
      }
    }
    const traits = ordre.filter(e => e.localName == "menuseparator");
    traits.forEach(e => (e.hidden = false));
    popup.prepend(effacer, traits[0]);
    popup.append(traits[1] ?? "", ajouter, gerer);
    habiller(gerer, "categories_16");
  };
  const rendre = () => {
    [...popup.children].filter(e => !ordre.includes(e)).forEach(e => e.remove());
    popup.append(...ordre);
    popup.prepend(...ordre);
    outilsMenu(doc).deshabiller(gerer);
  };
  return { avant, apres, rendre };
}

const dansJours = n => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
};
/** Le vendredi de cette semaine (ou aujourd'hui si la semaine de travail est finie), puis celui d'après. */
const vendredi = semaines => {
  const reste = (5 - dansJours(0).getDay() + 7) % 7;
  const finie = reste == 6; // samedi
  return semaines ? dansJours(finie ? 6 : reste + 7) : dansJours(finie ? 0 : reste);
};

/** Les lignes de « Assurer un suivi », pour le clic droit et pour le ruban. « choisis » : les mails visés. */
function lignesSuivi(doc, t, choisis) {
  const { element, trait } = outilsMenu(doc);
  const lancer = f => () => f(choisis())?.catch?.(console.error);
  const drapeau = (texte, dose, action) => {
    const e = element(t(texte), "drapeau_16_duo", "var(--ol-rouge)", action);
    e.style.setProperty("--ol-f", `color-mix(in srgb, var(--ol-rouge) ${dose}%, transparent)`);
    return e;
  };
  const terminer = element(t("markComplete"), "checkmark_16_filled", "var(--ol-vert)", lancer(terminerSuivi));
  const effacer = element(t("clearFlag"), null, null, lancer(effacerSuivi));
  const personnaliser = drapeau("customDate", 65, lancer(m => reglerSuivi(m, false)));
  const rappeler = element(t("addReminder"), "alert_20_regular", null, lancer(m => reglerSuivi(m, true)));
  const lignes = [
    drapeau("today", 65, lancer(m => suivre(m, dansJours(0)))),
    drapeau("tomorrow", 40, lancer(m => suivre(m, dansJours(1)))),
    drapeau("thisWeek", 22, lancer(m => suivre(m, vendredi(0)))),
    drapeau("nextWeek", 10, lancer(m => suivre(m, vendredi(1)))),
    drapeau("noDate", 65, lancer(m => suivre(m, null))),
    personnaliser, trait(), rappeler, terminer, effacer,
  ];
  lignes.actualiser = messages => {
    const s = messages.length ? signesDe(messages) : null;
    personnaliser.disabled = rappeler.disabled = messages.length != 1 || !agendaDesTaches();
    terminer.disabled = !s?.suivi;
    effacer.disabled = !s?.suivi && !s?.fait;
  };
  lignes.actualiser(choisis());
  return lignes;
}

/** Clic droit sur un mail, dans l'ordre d'Outlook. Les éléments de Thunderbird sont déplacés, pas refaits. */
function creerMenuMessage(win, t, { annuler, envelopper }) {
  const doc = win.document;
  const menu = doc.getElementById("mailContext");
  if (!menu || !win.mailContextMenu) {
    return;
  }
  const { habiller, deshabiller, element, sousMenu, trait } = outilsMenu(doc);
  const $ = id => doc.getElementById(id);
  const ROUGE = "var(--ol-rouge)";
  const VIOLET = "var(--ol-violet)";
  const BLEU = "var(--ol-bleu)";
  const choisis = () => win.gDBView?.getSelectedMsgHdrs() ?? [];

  const places = [...menu.querySelectorAll("*")].filter(e => ["menuitem", "menu", "menuseparator", "menugroup"].includes(e.localName)).map(e => [e, e.parentNode]);
  const miroirs = [];
  /** Un élément à nous qui agit par celui de Thunderbird, dont il suit l'état. */
  const miroir = (id, texte, nom, couleur) => {
    const natif = $(id);
    const e = element(t(texte), nom, couleur, event => {
      if (id == "navContext-delete" && event.shiftKey) {
        win.commandController.doCommand("cmd_shiftDeleteMessage");
      } else {
        natif.doCommand();
      }
    });
    e.setAttribute("ol-pour", id);
    natif && miroirs.push([e, natif]);
    e.hidden = !natif;
    return e;
  };
  const lignes = lignesSuivi(doc, t, choisis);
  const suivi = sousMenu(t("followUp"), "drapeau_16_duo", ROUGE, ...lignes);
  suivi.id = "ol-suivi-menu";
  suivi.style.setProperty("--ol-f", "color-mix(in srgb, var(--ol-rouge) 65%, transparent)");

  // Rechercher un élément du même type, règles
  const adresse = () => MailServices.headerParser.parseEncodedHeader(choisis()[0]?.author ?? "")[0]?.email ?? "";
  const deLExpediteur = element(t("fromSender"), "person_16_regular", null, () => {
    const { Gloda } = ChromeUtils.importESModule("resource:///modules/gloda/GlodaPublic.sys.mjs");
    const { GlodaConstants } = ChromeUtils.importESModule("resource:///modules/gloda/GlodaConstants.sys.mjs");
    const email = adresse();
    const lire = (genre, choix) =>
      new Promise(suite => {
        const requete = Gloda.newQuery(genre);
        choix(requete);
        win.olLecture = requete.getCollection({ onItemsAdded() {}, onItemsModified() {}, onItemsRemoved() {}, onQueryCompleted: c => suite(c.items) });
      });
    // L'index sait qui « prend part » à un mail, pas qui l'a écrit : le tri se fait ici.
    (async () => {
      const [qui] = await lire(GlodaConstants.NOUN_IDENTITY, r => r.kind("email") && r.value(email.toLowerCase()));
      const mails = qui ? await lire(GlodaConstants.NOUN_MESSAGE, r => r.involves(qui).orderBy("-date").limit(1000)) : [];
      if (!win.closed && win.olRechercher) {
        const requete = Gloda.newQuery(GlodaConstants.NOUN_MESSAGE);
        requete.id(...mails.filter(m => m.from?.id == qui.id).map(m => m.id), -1);
        win.olRechercher(requete, email);
      }
      delete win.olLecture;
    })().catch(console.error);
  });
  const chercher = sousMenu(t("findRelated"), "search_16_regular", null, miroir("mailContext-openConversation", "inConversation", "comment_multiple_16_regular"), deLExpediteur);
  const creerRegle = element(t("createRule"), null, null, () => principale().MsgFilters(adresse(), choisis()[0]?.folder));
  const regles = sousMenu(t("rules"), "filter_16_regular", null, creerRegle, element(t("manageRules"), "settings_16_regular", null, () => principale().MsgFilters()));

  const autres = sousMenu(t("otherActions"), "more_horizontal_16_regular", null);
  const REPLIER = ["mailContext-downloadSelected", "mailContext-reply", "mailContext-forwardRedirect", "mailContext-editAsNew", "mailContext-mark", "mailContext-organize", "mailContext-threads", "mailContext-saveAs"];
  const HAUT = ["mailContext-editDraftMsg", "mailContext-newMsgFromTemplate", "mailContext-editTemplateMsg", "mailContext-open", "mailContext-openContainingFolder", "mailContext-print"];
  const [natifCategories, deplacer, copier, encore] = ["mailContext-tags", "mailContext-moveMenu", "mailContext-copyMenu", "mailContext-moveToFolderAgain"].map($);
  const debut = $("mailContext-sep-navigation");
  const icones = [[$("mailContext-print"), "print_16_regular"], [natifCategories, "categories_16"], [deplacer, "folder_arrow_right_16_regular", BLEU], [copier, "copy_16_regular"], [encore, "folder_arrow_right_16_regular", BLEU], [$("mailContext-open"), "mail_16_regular"]].filter(([e]) => e);
  const presenter = natifCategories && presenterCategories(natifCategories.menupopup);

  const fin = [...menu.children].filter(e => e != debut && !e.id.startsWith("mailContext-navigation"));
  const speciaux = fin.slice(0, fin.findIndex(e => HAUT.includes(e.id)));
  const nommes = l => l.map($).filter(Boolean);
  // Plusieurs mails : Outlook propose « Transférer » aussi, ils partent alors en pièces jointes.
  const transfererTous = miroir("mailContext-forwardAsAttachment", "forward", "arrow_forward_16_regular", BLEU);
  const suite = [
    ...speciaux, trait(), ...nommes(HAUT), trait(),
    miroir("navContext-reply", "reply", "arrow_reply_16_regular", VIOLET), miroir("mailContext-replyAll", "replyAllLong", "arrow_reply_all_16_regular", VIOLET), miroir("mailContext-forward", "forward", "arrow_forward_16_regular", BLEU), transfererTous, trait(),
    miroir("navContext-markRead", "markAsRead", "mail_read_16_regular"), miroir("navContext-markUnread", "markAsUnread", "mail_16_regular"), natifCategories, suivi, trait(),
    chercher, trait(), regles, deplacer, copier, encore, trait(),
    miroir("mailContext-ignoreThread", "ignore", "mail_prohibited_16_regular"), miroir("navContext-markAsJunk", "markJunk", "shield_16_regular", ROUGE), miroir("navContext-markAsNotJunk", "markNotJunk", "shield_16_regular"),
    miroir("navContext-delete", "delete", "delete_16_regular"), miroir("navContext-archive", "archive", "archive_16_regular", "var(--ol-vert)"), trait(), autres,
  ].filter(Boolean);
  const reste = fin.filter(e => !suite.includes(e) && !REPLIER.includes(e.id));
  menu.append(...suite, ...reste);
  autres.menupopup.append(...nommes(REPLIER));
  icones.forEach(([e, nom, couleur]) => habiller(e, nom, couleur));
  menu.setAttribute("ol-menu", "");

  annuler.push(
    envelopper(win.mailContextMenu, "_initMessageTags", avant => function (...args) {
      presenter?.avant();
      avant.apply(this, args);
      presenter?.apres();
    }),
    envelopper(win.mailContextMenu, "fillMailContextMenu", avant => function (...args) {
      avant.apply(this, args);
      const groupe = $("mailContext-navigation");
      const surMessage = !groupe.hidden;
      groupe.collapsed = true;
      const doubles = [];
      for (const [e, natif] of miroirs) {
        e.hidden = natif.hidden || (natif.disabled && /mark(Unr|R)ead|Junk/.test(natif.id));
        e.disabled = natif.disabled;
        e.toggleAttribute("checked", natif.hasAttribute("checked"));
        doubles.push(natif);
      }
      doubles.forEach(e => e.closest("#mailContext-navigation") || (e.collapsed = e.parentNode == menu));
      const messages = surMessage ? choisis() : [];
      transfererTous.hidden ||= messages.length < 2;
      suivi.hidden = !messages.length || !win.commandController.isCommandEnabled("cmd_markAsFlagged");
      lignes.actualiser(messages);
      regles.hidden = !messages.length;
      creerRegle.disabled = messages.length != 1 || !adresse();
      deLExpediteur.hidden = !win.olRechercher || messages.length != 1 || !adresse();
      chercher.hidden = !messages.length || [...chercher.menupopup.children].every(e => e.hidden);
      for (const e of autres.menupopup.children) {
        if (e.localName == "menu") {
          e.hidden = [...e.menupopup.children].every(x => x.hidden || x.localName == "menuseparator");
        }
      }
      autres.hidden = [...autres.menupopup.children].every(e => e.hidden);
      rangerTraits(menu);
    }),
    () => {
      presenter?.rendre();
      menu.removeAttribute("ol-menu");
      icones.forEach(([e]) => deshabiller(e));
      for (const [e, parent] of places) {
        e.collapsed = false;
        parent.append(e); // dans l'ordre d'origine
      }
      menu.querySelectorAll(".ol-ajout").forEach(e => e.remove());
    }
  );
}

/** Le bouton « Étiquette » de la barre d'outils. */
function creerMenuBarre(win, { annuler, envelopper }) {
  const popup = win.document.getElementById("button-addNewTag")?.parentNode ?? win.document.getElementById("toolbarTagPopup");
  if (!popup) {
    return;
  }
  const presenter = presenterCategories(popup);
  popup.setAttribute("ol-menu", "");
  annuler.push(
    envelopper(win, "InitMessageTags", avant => function (parent, ...args) {
      if (parent != popup) {
        return avant.call(this, parent, ...args);
      }
      presenter?.avant();
      const r = avant.call(this, parent, ...args);
      presenter?.apres();
      return r;
    }),
    () => {
      presenter?.rendre();
      popup.removeAttribute("ol-menu");
    }
  );
}

// ---------------------------------------------------------------- Catégories de l'agenda

const cssCategorie = nom => cal.view.formatStringForCSSRule(nom);
const reglee = nom => Services.prefs.prefHasUserValue(`calendar.category.color.${cssCategorie(nom)}`);
const couleurAgenda = nom => Services.prefs.getStringPref(`calendar.category.color.${cssCategorie(nom)}`, "");

/** Une seule liste pour les mails et l'agenda, comme dans Outlook : les étiquettes, puis les catégories colorées à la main. */
function categoriesAgenda(presentes = []) {
  const liste = new Map(MailServices.tags.getAllTags().filter(e => !e.ordinal.includes("~AUTOTAG")).map(e => [e.tag, reglee(e.tag) ? couleurAgenda(e.tag) : e.color]));
  // Celles de Paramètres > Agenda, sauf la vingtaine fournie d'office que personne n'a choisie.
  const noms = cal.category.fromPrefs();
  const fournies = cal.category.stringToArray(Services.prefs.getDefaultBranch("").getStringPref("calendar.categories.names", "") || cal.category.setupDefaultCategories());
  for (const nom of noms) {
    if (!liste.has(nom) && (!fournies.includes(nom) || reglee(nom) || presentes.includes(nom))) {
      liste.set(nom, couleurAgenda(nom));
    }
  }
  presentes.forEach(nom => liste.has(nom) || liste.set(nom, couleurAgenda(nom)));
  return [...liste].map(([nom, couleur]) => ({ nom, couleur }));
}
/** Fait connaître la catégorie à l'agenda de Thunderbird, avec sa couleur, la première fois qu'elle sert. */
function assurerCategorie({ nom, couleur }) {
  if (couleur && couleurAgenda(nom).toLowerCase() != couleur.toLowerCase()) {
    Services.prefs.setStringPref(`calendar.category.color.${cssCategorie(nom)}`, couleur);
  }
  const connues = cal.category.fromPrefs();
  if (!connues.includes(nom)) {
    Services.prefs.setStringPref("calendar.categories.names", cal.category.arrayToString([...connues, nom].sort(new Intl.Collator().compare)));
  }
}
/** La couleur que la réunion prend : celle de sa première catégorie qui en a une. */
var teinteEvenement = evenement => {
  const nom = evenement.getCategories().find(couleurAgenda);
  return nom ? `var(--category-${cssCategorie(nom)}-color)` : "";
};

/** Clic droit sur une réunion : ses catégories. */
function creerClasserAgenda(win, t, { annuler }) {
  const doc = win.document;
  const menu = doc.getElementById("calendar-item-context-menu");
  if (!menu) {
    return;
  }
  const { habiller, deshabiller, element, sousMenu, trait } = outilsMenu(doc);
  const classer = sousMenu(t("category"), "categories_16");
  classer.id = "ol-classer-agenda";
  const vus = () => (win.currentView?.()?.getSelectedItems({}) ?? []).filter(e => e.isEvent() && cal.acl.isCalendarWritable(e.calendar) && cal.acl.userCanModifyItem(e));
  const poser = async choix => {
    const faits = new Set();
    for (const evenement of vus()) {
      const [cible] = evenement.parentItem == evenement ? [evenement] : win.promptOccurrenceModification(evenement, false, "edit");
      if (!cible || faits.has(cible.hashId)) {
        continue;
      }
      faits.add(cible.hashId);
      const nouveau = cible.clone();
      nouveau.setCategories(choix(cible.getCategories()));
      // Une occurrence s'enregistre par sa série. Sans invitation : la couleur ne regarde que son propriétaire.
      let voulu = nouveau;
      let ancien = cible;
      if (cible.parentItem != cible) {
        voulu = cible.parentItem.clone();
        voulu.recurrenceInfo.modifyException(nouveau, true);
        ancien = cible.parentItem;
      }
      // Par une transaction : « Annuler » doit savoir revenir en arrière.
      await win.doTransaction("modify", voulu, voulu.calendar, ancien, null, { responseMode: Ci.calIItipItem.NONE });
    }
  };
  const agir = choix => () => poser(choix).catch(console.error);
  const remplir = event => {
    if (event.target != menu) {
      return;
    }
    const evenements = vus();
    classer.hidden = suite.hidden = !evenements.length;
    if (!evenements.length) {
      return;
    }
    const presentes = [...new Set(evenements.flatMap(e => e.getCategories()))];
    classer.menupopup.replaceChildren(
      element(t("clearCategories"), null, null, agir(() => [])),
      trait(),
      ...categoriesAgenda(presentes).map(c => {
        const mise = evenements.every(e => e.getCategories().includes(c.nom));
        const e = element(c.nom, "carre_16", c.couleur || "var(--ol-gris)", () => {
          assurerCategorie(c);
          agir(avant => (mise ? avant.filter(n => n != c.nom) : [c.nom, ...avant.filter(n => n != c.nom)]))();
        });
        e.classList.add("ol-categorie");
        e.setAttribute("type", "checkbox");
        e.setAttribute("autocheck", "false");
        e.toggleAttribute("checked", mise);
        return e;
      }),
      trait(),
      element(t("allCategories"), "categories_16", null, () => win.openPreferencesTab("paneCalendar", "calendarCategoriesCategory"))
    );
    classer.menupopup.firstElementChild.disabled = !presentes.length;
  };
  const repere = doc.getElementById("calendar-item-context-menuseparator-adddeletemodify");
  repere.after(classer);
  const suite = trait();
  classer.after(suite);
  menu.setAttribute("ol-menu", "");
  const icones = [["cut", "cut_16_regular"], ["copy", "copy_16_regular"], ["paste", "clipboard_paste_16_regular"]].map(([n, i]) => [doc.getElementById(`calendar-item-context-menu-${n}-menuitem`), i]);
  icones.push([doc.getElementById("calendar-item-context-menu-modify-menuitem"), "edit_16_regular"], [doc.getElementById("calendar-item-context-menu-delete-menuitem"), "delete_16_regular"], [doc.getElementById("calendar-item-context-menu-newevent-menutitem"), "calendar_add_16_regular"], [doc.getElementById("calendar-item-context-menu-newtodo-menuitem"), "clipboard_task_16_regular"]);
  icones.forEach(([e, i]) => e && habiller(e, i));
  menu.addEventListener("popupshowing", remplir);
  annuler.push(() => {
    menu.removeEventListener("popupshowing", remplir);
    menu.removeAttribute("ol-menu");
    icones.forEach(([e]) => e && deshabiller(e));
    classer.remove();
    suite.remove();
  });
}

/** Fenêtre d'une réunion : les étiquettes en tête de la liste des catégories, avec leur couleur. */
function completerCategories(win, { annuler, envelopper }) {
  const completer = () => {
    const popup = win.document.getElementById("item-categories-popup");
    const natifs = new Map([...popup.querySelectorAll(".calendar-category")].map(e => [e.getAttribute("value"), e]));
    if (!natifs.size || popup.querySelector(".ol-ajout, [ol-etiquette]")) {
      return;
    }
    const premier = popup.querySelector(".calendar-category");
    for (const c of categoriesAgenda()) {
      const e = natifs.get(c.nom) ?? win.document.createXULElement("menuitem");
      if (natifs.has(c.nom)) {
        e.setAttribute("ol-etiquette", "");
      } else {
        e.className = "menuitem-iconic calendar-category ol-ajout";
        e.setAttribute("label", c.nom);
        e.setAttribute("value", c.nom);
        e.setAttribute("type", premier.getAttribute("type"));
      }
      e.style.setProperty("--item-color", c.couleur);
      e.addEventListener("command", () => e.hasAttribute("checked") && assurerCategorie(c));
      e != premier && premier.before(e);
    }
  };
  annuler.push(
    envelopper(win, "loadCategories", avant => function (...args) {
      avant.apply(this, args);
      completer();
      win.updateCategoryMenulist();
    }),
    () => win.document.querySelectorAll("#item-categories-popup .ol-ajout:not([checked])").forEach(e => e.remove())
  );
  completer();
}

/** Aperçu d'un mail ; une invitation sans texte n'a que son fichier d'agenda à montrer, autant ne rien mettre. */
function apercuDe(message) {
  const texte = message.getStringProperty("preview");
  return texte.startsWith("BEGIN:VCALENDAR") ? " " : texte;
}
