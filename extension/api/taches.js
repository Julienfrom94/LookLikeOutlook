/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Onglet Tâches, disposé comme le courrier : filtres à gauche, liste groupée par échéance, détail modifiable à droite.
 * La liste de Thunderbird reste là, invisible : elle charge, filtre, et porte la sélection. Ses commandes
 * (couper, coller, supprimer, clic droit, menus) agissent donc comme avant. Styles : taches.css. */

const PREF_TRI_TACHES = "extensions.modernribbon.tachesTri";
const PREF_TACHES_PLIEES = "extensions.modernribbon.tachesPliees";
const PREF_TACHES_ALLEGE = "extensions.modernribbon.tachesAllege";
const LOT_TACHES = 200; // lignes montrées d'un coup dans un groupe
const FILTRES_TACHES = {
  throughcurrent: ["clipboard_task_16_regular", "taskCurrent"],
  throughtoday: ["weather_sunny_16_regular", "today"],
  throughsevendays: ["calendar_ltr_16_regular", "taskWeek"],
  notstarted: ["circle_16_regular", "taskNotStartedAll"],
  overdue: ["warning_16_regular", "taskOverdue"],
  completed: ["checkmark_circle_16_regular", "taskCompleted"],
  open: ["hourglass_16_regular", "taskOpen"],
  all: ["text_bullet_list_ltr_16_regular", "taskAll"],
};

function creerTaches(win, t, { annuler, envelopper }) {
  const doc = win.document;
  const arbre = doc.getElementById("calendar-task-tree");
  const boite = doc.getElementById("calendar-task-box");
  const recherche = doc.getElementById("task-text-filter-field");
  const filtres = doc.getElementById("task-tree-filtergroup");
  if (!arbre?.mFilter || !boite || !recherche || !filtres) {
    return;
  }
  const { element } = outilsMenu(doc);
  const langue = Services.locale.appLocaleAsBCP47;
  const ecouter = (cible, type, f, options = false) => {
    cible.addEventListener(type, f, options);
    annuler.push(() => cible.removeEventListener(type, f, options));
  };
  const visible = () => win.gCurrentMode == "task";

  // ---------------------------------------------------------------- Petits outils
  const creer = (nom, classe, texte) => {
    const e = doc.createElementNS("http://www.w3.org/1999/xhtml", nom);
    if (classe) {
      e.className = classe;
    }
    if (texte) {
      e.textContent = texte;
    }
    return e;
  };
  const signe = (nom, classe = "") => {
    const e = creer("span", `ol-ta-signe ${classe}`);
    e.style.setProperty("--ol-i", `url("resource://modern-ribbon/icons/${nom}.svg")`);
    return e;
  };
  const bouton = (classe, agir, ...contenu) => {
    const b = creer("button", classe);
    b.type = "button";
    b.append(...contenu);
    b.addEventListener("click", event => agir(b, event));
    return b;
  };
  const icone = (nom, titre, agir, classe = "") => {
    const b = bouton(`ol-ta-icone ${classe}`, agir, signe(nom));
    b.title = titre;
    b.setAttribute("aria-label", titre);
    return b;
  };
  const menu = (ancre, lignes) => {
    doc.getElementById("ol-ta-menu")?.remove();
    const m = doc.createXULElement("menupopup");
    m.id = "ol-ta-menu";
    m.setAttribute("ol-menu", "");
    m.append(...lignes);
    m.addEventListener("popuphidden", event => event.target == m && (m.remove(), reprendre()));
    doc.getElementById("mainPopupSet").append(m);
    m.openPopup(ancre, "after_start");
  };
  annuler.push(() => doc.getElementById("ol-ta-menu")?.remove());
  const coche = (e, oui, type = "radio") => {
    e.setAttribute("type", type);
    e.toggleAttribute("checked", !!oui);
    return e;
  };

  // ---------------------------------------------------------------- Dates
  const enDate = d => (d ? cal.dtz.dateTimeToJsDate(d.isDate ? d : d.getInTimezone(cal.dtz.defaultTimezone)) : null);
  const enAgenda = (date, entiere) => (entiere ? enDateAgenda(date) : cal.dtz.jsDateToDateTime(date, cal.dtz.defaultTimezone));
  const minuit = (n = 0) => dansJours(n).getTime();
  const debutSemaine = n => {
    const premier = Services.prefs.getIntPref("calendar.week.start", 0);
    return minuit(n * 7 - ((new Date().getDay() - premier + 7) % 7));
  };
  const enRetard = item => {
    const fin = !item.isCompleted && enDate(item.dueDate);
    return !!fin && (item.dueDate.isDate ? fin < minuit() : fin < Date.now());
  };
  /** Thunderbird compte en retard une tâche du jour même, et range dans « Aujourd'hui » tout ce qui n'a pas de début. */
  const convient = (nom, item) => {
    const avant = { throughtoday: minuit(1), throughsevendays: minuit(7) }[nom];
    if (nom == "overdue") {
      return enRetard(item);
    }
    return !avant || [item.dueDate, item.entryDate].some(d => d && enDate(d) < avant);
  };
  const direJour = (date, long) => {
    const n = Math.round((new Date(date).setHours(0, 0, 0, 0) - minuit()) / 86400000);
    const mot = { "-1": t("yesterday"), 0: t("today"), 1: t("tomorrow") }[n];
    const autre = date.getFullYear() != new Date().getFullYear();
    const jour = date.toLocaleDateString(langue, { weekday: "short", day: "numeric", month: long ? "long" : "short", year: autre || long ? "numeric" : undefined });
    return !mot ? jour : long ? `${mot} · ${jour}` : mot;
  };
  const dire = (d, long) => {
    const date = enDate(d);
    return direJour(date, long) + (d.isDate ? "" : `${long ? "," : ""} ${date.toLocaleTimeString(langue, { hour: "numeric", minute: "2-digit" })}`);
  };

  // ---------------------------------------------------------------- Écrire dans l'agenda
  const modifiable = item => cal.acl.isCalendarWritable(item.calendar) && cal.acl.userCanModifyItem(item) && !cal.itip.isInvitation(item);
  /** La version enregistrée : celle de la liste peut dater d'avant la modification précédente. */
  const actuelle = async item => {
    const serie = await item.calendar.getItem(item.id);
    return item.recurrenceId ? serie?.recurrenceInfo?.getOccurrenceFor(item.recurrenceId) : serie;
  };
  let file = Promise.resolve();
  const modifier = (item, changer) => {
    file = file.then(async () => {
      const avant = await actuelle(item);
      if (!avant || !modifiable(avant)) {
        return;
      }
      const apres = avant.clone();
      changer(apres, avant);
      const suivie = courante()?.hashId == item.hashId;
      await win.doTransaction("modify", apres, apres.calendar, avant, null);
      // Rendue périodique ou changée d'agenda, Thunderbird la remplace dans sa liste : on la retrouve.
      if (suivie && indice(item) < 0) {
        const neuve = arbre.mTaskArray.find(x => x.id == item.id && x.calendar.id == apres.calendar.id);
        neuve && choisir(neuve);
      }
    }).catch(console.error);
    return file;
  };
  const terminer = item => {
    if (item.recurrenceInfo || !modifiable(item)) {
      return;
    }
    const fait = !item.isCompleted;
    modifier(item, x => (x.isCompleted = fait));
    // Échéance d'un mail : son drapeau suit.
    const lien = /^mid:(.+)/.exec(item.getProperty("URL") ?? "")?.[1];
    if (lien && item.id.startsWith("suivi-")) {
      const { MailUtils } = ChromeUtils.importESModule("resource:///modules/MailUtils.sys.mjs");
      const mail = MailUtils.getMsgHdrForMsgId(lien);
      mail && noterSuivi([mail], fait ? "fait" : item.dueDate ? jour(enDate(item.dueDate)) : "", !fait);
    }
  };
  const importance = item => (item.priority > 0 && item.priority < 5 ? 0 : item.priority > 5 ? 2 : 1); // haute, normale, faible
  const NIVEAUX = [["highImportance", 1, "important_16_filled", "var(--ol-rouge)"], ["taskNormal", 0], ["lowImportance", 9, "arrow_down_16_filled", "var(--ol-bleu)"]];
  const lignesImportance = (actuel, choisir) => NIVEAUX.map(([cle, valeur, image, teinte], i) => coche(element(t(cle), image, teinte, () => choisir(valeur)), i == actuel));
  const lignesCategories = (choisies, choisir) => {
    const effacer = element(t("clearCategories"), null, null, () => choisir([]));
    effacer.toggleAttribute("disabled", !choisies.length);
    return [effacer, doc.createXULElement("menuseparator"), ...categoriesAgenda(choisies).map(c => {
      const e = coche(element(c.nom, "carre_16", c.couleur || "var(--ol-gris)", () => {
        assurerCategorie(c);
        choisir(choisies.includes(c.nom) ? choisies.filter(x => x != c.nom) : [...choisies, c.nom]);
      }), choisies.includes(c.nom), "checkbox");
      e.classList.add("ol-categorie");
      return e;
    })];
  };
  const agendas = () => cal.manager.getCalendars().filter(a => !a.getProperty("disabled") && a.getProperty("capabilities.tasks.supported") !== false && cal.acl.isCalendarWritable(a) && cal.acl.userCanAddItemsToCalendar(a));
  const teinteAgenda = a => a?.getProperty("color") || "var(--ol-gris)";
  const lignesAgendas = (actuel, choisir) => agendas().map(a => coche(element(a.name, "carre_16", teinteAgenda(a), () => choisir(a)), a.id == actuel?.id));
  const point = a => {
    const e = creer("span", "ol-ta-point");
    e.style.setProperty("--ol-teinte", teinteAgenda(a));
    return e;
  };
  const pastilles = noms => {
    const couleurs = new Map(categoriesAgenda(noms).map(c => [c.nom, c.couleur]));
    return noms.map(nom => {
      const e = creer("span", "ol-ta-categorie", nom);
      e.style.setProperty("--ol-c", couleurs.get(nom) || "var(--ol-gris)");
      return e;
    });
  };

  // ---------------------------------------------------------------- Choisir une date
  const volet = doc.createXULElement("panel");
  volet.id = "ol-ta-date";
  volet.setAttribute("type", "arrow");
  volet.setAttribute("noautofocus", "true");
  const corpsDate = creer("div", "ol-ta-date");
  const rapides = creer("div", "ol-ta-rapides");
  const mois = doc.createXULElement("calendar-minimonth");
  mois.id = "ol-ta-mois";
  const heure = creer("input");
  heure.type = "time";
  const ligneHeure = creer("label", "ol-ta-heure", t("taskTime"));
  ligneHeure.append(heure);
  const valider = bouton("ol-ta-plein", () => rendreDate(mois.value), t("ok"));
  const piedDate = creer("div", "ol-ta-pied-date");
  piedDate.append(ligneHeure, valider);
  corpsDate.append(rapides, mois, piedDate);
  volet.append(corpsDate);
  doc.getElementById("mainPopupSet").append(volet);
  annuler.push(() => volet.remove());
  let suite = null; // ce qui attend la date choisie
  let heureExigee = false;
  const rendreDate = (date, sansHeure) => {
    const f = suite;
    const [h, m] = (heure.value || (heureExigee ? "09:00" : "")).split(":").map(Number);
    const entiere = sansHeure || m === undefined;
    const d = new Date(date);
    d.setHours(entiere ? 0 : h, entiere ? 0 : m, 0, 0);
    volet.hidePopup();
    f?.(enAgenda(d, entiere));
  };
  const choisirDate = (ancre, { valeur, avecHeure, agir }) => {
    suite = agir;
    heureExigee = !!avecHeure;
    const date = enDate(valeur);
    heure.value = date && !valeur.isDate ? `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}` : avecHeure ? "09:00" : "";
    const raccourci = (cle, n) => {
      const b = bouton("ol-ta-rapide", () => rendreDate(dansJours(n)), creer("span", "", t(cle)), creer("span", "ol-ta-gris", dansJours(n).toLocaleDateString(langue, { weekday: "short" })));
      return b;
    };
    const lundi = ((8 - new Date().getDay()) % 7) || 7;
    rapides.replaceChildren(raccourci("today", 0), raccourci("tomorrow", 1), raccourci("nextWeek", lundi));
    mois.value = date ?? dansJours(avecHeure ? 1 : 0);
    volet.openPopup(ancre, "after_start");
  };
  // Un clic sur un jour suffit, sauf s'il reste une heure à régler.
  mois.addEventListener("select", () => heureExigee || rendreDate(mois.value));
  heure.addEventListener("keydown", event => event.key == "Enter" && rendreDate(mois.value));

  // ---------------------------------------------------------------- La page
  const racine = creer("div");
  racine.id = "ol-taches";
  const carte = creer("section", "ol-ta-carte ol-ta-liste");
  const tete = creer("header", "ol-ta-tete");
  const titre = creer("h2");
  const nombre = creer("span", "ol-ta-nombre");
  const TRIS = { date: "taskDue", importance: "taskImportance", categorie: "byCategory", titre: "taskTitle", creation: "taskCreated" };
  const tri = () => {
    const x = Services.prefs.getStringPref(PREF_TRI_TACHES, "date");
    return x in TRIS ? x : "date";
  };
  const trier = icone("arrow_sort_16_regular", t("taskSort"), b => menu(b, Object.entries(TRIS).map(([cle, texte]) => coche(element(t(texte), null, null, () => {
    Services.prefs.setStringPref(PREF_TRI_TACHES, cle);
    dessiner();
  }), cle == tri()))));
  const loupe = creer("div", "ol-ta-recherche");
  const placeRecherche = recherche.nextSibling;
  const parentRecherche = recherche.parentNode;
  loupe.append(signe("search_16_regular"), recherche);
  tete.append(titre, nombre, loupe, trier);

  const saisie = creer("div", "ol-ta-saisie");
  const champ = creer("input");
  champ.type = "text";
  champ.id = "ol-ta-nouvelle";
  champ.placeholder = t("taskAdd");
  champ.setAttribute("aria-label", t("taskAdd"));
  const choix = creer("div", "ol-ta-choix");
  const ligneSaisie = creer("div", "ol-ta-champ");
  const envoyer = bouton("ol-ta-plein", () => ajouter(), t("taskAddButton"));
  const enGrand = icone("open_16_regular", t("taskFullForm"), () => {
    const agenda = brouillon.agenda ?? agendaDesTaches();
    const item = preparer(champ.value.trim(), agenda);
    champ.value = "";
    brouillon = vierge();
    fermerSaisie();
    win.createTodoWithDialog(agenda, null, null, item);
  });
  ligneSaisie.append(signe("add_16_regular"), champ, enGrand, envoyer);
  saisie.append(ligneSaisie, choix);

  const liste = creer("div", "ol-ta-lignes");
  liste.id = "ol-ta-lignes";
  liste.tabIndex = 0;
  liste.setAttribute("role", "listbox");
  liste.setAttribute("aria-multiselectable", "true");
  carte.append(tete, saisie, liste);
  const detail = creer("section", "ol-ta-carte ol-ta-detail");
  racine.append(carte, detail);
  boite.append(racine);
  boite.setAttribute("ol-taches", "");
  annuler.push(() => {
    parentRecherche.insertBefore(recherche, placeRecherche);
    racine.remove();
    boite.removeAttribute("ol-taches");
  });

  // ---------------------------------------------------------------- Ajouter une tâche
  const filtre = () => arbre.getAttribute("filterValue") || filtres.value || "all";
  const vierge = () => ({ echeance: filtre() == "throughtoday" ? enDateAgenda(dansJours(0)) : null, categories: [], priorite: 0, agenda: null });
  let brouillon = vierge();
  const ajouter = async () => {
    const nom = champ.value.trim();
    const agenda = brouillon.agenda ?? agendaDesTaches();
    if (!nom || !agenda) {
      champ.focus();
      return;
    }
    const item = preparer(nom, agenda);
    champ.value = "";
    brouillon = { ...vierge(), agenda: brouillon.agenda };
    majSaisie();
    champ.focus();
    await win.doTransaction("add", item, agenda, null, null);
    garderVisible(x => x.title == nom && x.calendar.id == agenda.id);
  };
  /** Le filtre ou la recherche peut cacher ce qu'on vient d'écrire : on passe alors à toutes les tâches à faire. */
  const garderVisible = celle => {
    const voir = () => arbre.mTaskArray.find(x => celle(x) && convient(filtre(), x));
    win.setTimeout(() => {
      if (voir()) {
        return;
      }
      recherche.value = "";
      win.taskViewUpdate("open");
      win.setTimeout(() => voir() && choisir(voir()), 300);
    }, 300);
  };
  const preparer = (nom, agenda) => {
    const { CalTodo } = ChromeUtils.importESModule("resource:///modules/CalTodo.sys.mjs");
    const item = new CalTodo();
    win.setDefaultItemValues(item, agenda);
    item.calendar = agenda;
    item.title = nom;
    if (brouillon.echeance) {
      item.dueDate = brouillon.echeance;
      if (item.entryDate && item.entryDate.compare(item.dueDate) > 0) {
        item.entryDate = null;
      }
    }
    brouillon.priorite && (item.priority = brouillon.priorite);
    brouillon.categories.length && item.setCategories(brouillon.categories);
    return item;
  };
  const majSaisie = () => {
    const puce = (image, texte, actif, agir, effacer) => {
      const b = bouton(`ol-ta-puce${actif ? " actif" : ""}`, agir, typeof image == "string" ? signe(image) : image, creer("span", "", texte));
      if (!actif || !effacer) {
        return b;
      }
      const e = creer("span", "ol-ta-puces");
      e.append(b, icone("dismiss_16_regular", `${t("remove")} : ${texte}`, () => changer(effacer)));
      return e;
    };
    const changer = x => {
      Object.assign(brouillon, x);
      majSaisie();
      champ.focus();
    };
    const { echeance, categories, priorite } = brouillon;
    const agenda = brouillon.agenda ?? agendaDesTaches();
    envoyer.disabled = !champ.value.trim();
    choix.replaceChildren(
      puce("calendar_ltr_16_regular", echeance ? dire(echeance) : t("taskDue"), echeance, b => choisirDate(b, { valeur: echeance, agir: d => changer({ echeance: d }) }), { echeance: null }),
      puce("tag_16_regular", categories.join(", ") || t("category"), categories.length, b => menu(b, lignesCategories(categories, c => changer({ categories: c }))), { categories: [] }),
      puce("important_16_regular", t("highImportance"), priorite == 1, () => changer({ priorite: priorite ? 0 : 1 })),
      ...(agendas().length > 1 && agenda ? [puce(point(agenda), agenda.name, false, b => menu(b, lignesAgendas(agenda, a => changer({ agenda: a }))))] : [])
    );
    champ.disabled = !agenda;
  };
  const fermerSaisie = () => {
    saisie.classList.remove("ouverte");
    majSaisie();
  };
  const ouvrirSaisie = () => {
    saisie.classList.add("ouverte");
    majSaisie();
  };
  champ.addEventListener("focus", ouvrirSaisie);
  champ.addEventListener("input", () => (envoyer.disabled = !champ.value.trim()));
  champ.addEventListener("keydown", event => {
    if (event.key == "Enter" && !event.isComposing) {
      event.preventDefault();
      ajouter();
    } else if (event.key == "Escape") {
      champ.value = "";
      brouillon = vierge();
      fermerSaisie();
      liste.focus();
    }
  });
  ecouter(win, "mousedown", event => {
    if (saisie.classList.contains("ouverte") && !champ.value.trim() && !saisie.contains(event.target) && !event.target.closest?.("menupopup, panel")) {
      brouillon = vierge();
      fermerSaisie();
    }
  }, true);
  // Le bouton bleu « Nouvelle tâche » mène au même champ ; le raccourci et les menus ouvrent toujours la fenêtre.
  ecouter(doc.getElementById("primaryButtonSidePanel"), "click", event => {
    if (event.target.closest("#sidePanelNewTask") && !champ.disabled) {
      event.preventDefault();
      event.stopPropagation();
      ouvrirSaisie();
      champ.focus();
    }
  }, true);

  // ---------------------------------------------------------------- Sélection : celle de Thunderbird
  let ordre = []; // tâches montrées, de haut en bas
  let ancre = null;
  const indice = item => arbre.mHash2Index[item.hashId] ?? -1;
  const choisies = () => (arbre.view ? arbre.selectedTasks : []);
  const courante = () => arbre.currentTask ?? choisies()[0] ?? null;
  const choisir = (item, { ajouter: plus, jusque } = {}) => {
    const s = arbre.view?.selection;
    const i = item ? indice(item) : -1;
    if (!s || i < 0) {
      s?.clearSelection();
      return;
    }
    const de = ordre.findIndex(x => x.hashId == ancre);
    const a = ordre.findIndex(x => x.hashId == item.hashId);
    if (jusque && de >= 0) {
      s.clearSelection();
      for (const x of ordre.slice(Math.min(de, a), Math.max(de, a) + 1)) {
        x != item && s.toggleSelect(indice(x));
      }
      s.toggleSelect(i); // en dernier : c'est elle la tâche courante
      return;
    }
    ancre = item.hashId;
    plus ? s.toggleSelect(i) : s.select(i);
  };
  const majChoix = () => {
    // Ce qu'on ne voit pas ne doit pas être choisi : « Supprimer » l'emporterait.
    const vues = new Set(ordre.map(x => x.hashId));
    choisies().filter(x => !vues.has(x.hashId)).forEach(x => arbre.view.selection.toggleSelect(indice(x)));
    const siennes = new Set(choisies().map(x => x.hashId));
    const c = courante();
    liste.removeAttribute("aria-activedescendant");
    for (const e of liste.querySelectorAll(".ol-ta-ligne")) {
      const oui = siennes.has(e.olItem.hashId);
      e.setAttribute("aria-selected", oui);
      if (c && e.olItem.hashId == c.hashId) {
        liste.setAttribute("aria-activedescendant", e.id);
        e.scrollIntoView({ block: "nearest" });
      }
    }
    montrer();
  };

  // ---------------------------------------------------------------- La liste
  const pliees = () => new Set(Services.prefs.getStringPref(PREF_TACHES_PLIEES, "fait").split(",").filter(Boolean));
  const etendus = new Map(); // groupe -> nombre de lignes montrées
  const grouper = items => {
    const maniere = tri();
    const groupes = new Map();
    const poser = (rang, cle, nom, item) => {
      groupes.has(cle) || groupes.set(cle, { rang, cle, nom, items: [] });
      groupes.get(cle).items.push(item);
    };
    const [demain, apres, semaine, suivante] = [minuit(1), minuit(2), debutSemaine(1), debutSemaine(2)];
    for (const item of items) {
      const fin = enDate(item.dueDate)?.getTime();
      if (item.isCompleted) {
        poser(99, "fait", t("taskCompleted"), item);
      } else if (maniere == "importance") {
        const i = importance(item);
        poser(i, `i${i}`, t(NIVEAUX[i][0]), item);
      } else if (maniere == "categorie") {
        const [c] = item.getCategories();
        poser(c ? 0 : 1, `c${c ?? ""}`, c ?? t("taskNoCategory"), item);
      } else if (maniere != "date") {
        poser(0, "tout", "", item);
      } else if (fin === undefined) {
        poser(7, "sans", t("noDate"), item);
      } else if (fin < minuit()) {
        poser(0, "retard", t("taskOverdue"), item);
      } else if (fin < demain) {
        poser(1, "jour", t("today"), item);
      } else if (fin < apres) {
        poser(2, "demain", t("tomorrow"), item);
      } else if (fin < semaine) {
        poser(3, "semaine", t("thisWeek"), item);
      } else if (fin < suivante) {
        poser(4, "prochaine", t("nextWeek"), item);
      } else {
        poser(5, "tard", t("taskLater"), item);
      }
    }
    const texte = new Intl.Collator(langue, { numeric: true }).compare;
    const fin = x => enDate(x.dueDate)?.getTime() ?? Infinity;
    const ecart = (a, b) => (a == b ? 0 : a < b ? -1 : 1);
    const cree = x => x.creationDate?.nativeTime ?? 0;
    const comparer = (a, b) =>
      (maniere == "creation" ? cree(b) - cree(a) : maniere == "titre" ? texte(a.title ?? "", b.title ?? "") : ecart(fin(a), fin(b)) || importance(a) - importance(b)) || texte(a.title ?? "", b.title ?? "");
    for (const g of groupes.values()) {
      g.items.sort(g.cle == "fait" ? (a, b) => (b.completedDate?.nativeTime ?? 0) - (a.completedDate?.nativeTime ?? 0) : comparer);
    }
    return [...groupes.values()].sort((a, b) => a.rang - b.rang || texte(a.nom, b.nom));
  };
  const rond = item => {
    const fait = item.isCompleted;
    const b = creer("button", "ol-ta-rond");
    b.type = "button";
    b.tabIndex = -1;
    b.setAttribute("role", "checkbox");
    b.setAttribute("aria-checked", fait);
    b.title = item.recurrenceInfo ? t("taskEditSeries") : t(fait ? "taskReopen" : "markComplete");
    b.setAttribute("aria-label", b.title);
    b.disabled = !!item.recurrenceInfo || !modifiable(item);
    b.addEventListener("click", event => {
      event.stopPropagation();
      b.setAttribute("aria-checked", !fait); // sans attendre l'agenda
      terminer(item);
    });
    b.addEventListener("dblclick", event => event.stopPropagation());
    return b;
  };
  let numero = 0;
  const ligne = (item, plusieurs) => {
    const e = creer("div", `ol-ta-ligne${item.isCompleted ? " fait" : ""}`);
    e.olItem = item;
    e.id = `ol-ta-${numero++}`;
    e.draggable = !item.calendar.readOnly;
    e.setAttribute("role", "option");
    const milieu = creer("div", "ol-ta-milieu");
    const nom = creer("div", "ol-ta-nom", item.title?.replace(/\n/g, " ") || t("taskUntitled"));
    nom.title = nom.textContent;
    const infos = creer("div", "ol-ta-infos");
    if (item.isCompleted && item.completedDate) {
      infos.append(creer("span", "", t("taskDoneOn", dire(item.completedDate))));
    } else if (item.dueDate) {
      const d = creer("span", `ol-ta-date-ligne${enRetard(item) ? " retard" : enDate(item.dueDate) < minuit(1) ? " jour" : ""}`);
      d.append(signe("calendar_ltr_16_regular"), dire(item.dueDate));
      infos.append(d);
    }
    if (item.percentComplete > 0 && !item.isCompleted) {
      infos.append(creer("span", "", `${item.percentComplete} %`));
    }
    const marque = (image, titre) => {
      const s = signe(image);
      s.title = titre;
      infos.append(s);
    };
    (item.recurrenceInfo || item.parentItem != item) && marque("arrow_repeat_all_16_regular", t("recurring"));
    item.getAlarms().length && !item.isCompleted && marque("alert_16_regular", t("reminder"));
    item.getProperty("DESCRIPTION")?.trim() && marque("note_16_regular", t("taskNotes"));
    item.getAttachments().length && marque("attach_16_regular", t("attach"));
    /^mid:/.test(item.getProperty("URL") ?? "") && marque("mail_16_regular", t("taskFromMail"));
    infos.append(...pastilles(item.getCategories()));
    if (plusieurs) {
      const a = creer("span", "ol-ta-agenda");
      a.append(point(item.calendar), item.calendar.name);
      infos.append(a);
    }
    milieu.append(nom);
    infos.childNodes.length && milieu.append(infos);
    const actions = creer("div", "ol-ta-actions");
    if (modifiable(item)) {
      const haute = importance(item) == 0;
      const i = icone(haute ? "important_16_filled" : "important_16_regular", t("highImportance"), () => modifier(item, x => (x.priority = haute ? 0 : 1)), haute ? "haute fixe" : "");
      i.setAttribute("aria-pressed", haute);
      const s = icone("delete_16_regular", t("delete"), () => win.calendarViewController.deleteOccurrences([item], false, false));
      actions.append(s, i);
      actions.querySelectorAll("button").forEach(b => {
        b.tabIndex = -1;
        b.addEventListener("click", event => event.stopPropagation());
        b.addEventListener("dblclick", event => event.stopPropagation());
      });
    }
    e.append(rond(item), milieu, actions);
    return e;
  };

  const dessiner = () => {
    const f = filtre();
    const items = arbre.mTaskArray.filter(x => convient(f, x));
    titre.textContent = t(FILTRES_TACHES[f]?.[1] ?? "taskAll");
    const restant = items.filter(x => f == "completed" || !x.isCompleted).length;
    nombre.textContent = restant ? restant.toLocaleString(langue) : "";
    liste.setAttribute("aria-label", titre.textContent);
    recherche.placeholder ||= recherche.getAttribute("aria-label") ?? ""; // Thunderbird oublie parfois de le remplir
    const groupes = grouper(items);
    const plis = pliees();
    const plusieurs = agendas().length > 1;
    const haut = liste.scrollTop;
    ordre = [];
    const blocs = groupes.map(({ cle, nom, items: siens }) => {
      const bloc = creer("div", "ol-ta-groupe");
      bloc.setAttribute("role", "group");
      bloc.dataset.cle = cle;
      const seul = cle == "tout" ? groupes.length == 1 : cle == "fait" && f == "completed"; // « Terminées » : le titre de la page le dit déjà
      const plie = !seul && plis.has(cle);
      if (nom && !seul) {
        bloc.setAttribute("aria-label", nom);
        const b = bouton("ol-ta-titre", () => {
          plie ? plis.delete(cle) : plis.add(cle);
          Services.prefs.setStringPref(PREF_TACHES_PLIEES, [...plis].join() || ",");
          dessiner();
        }, signe(plie ? "chevron_right_16_regular" : "chevron_down_16_regular"), creer("span", "", nom), creer("span", "ol-ta-nombre", siens.length.toLocaleString(langue)));
        b.setAttribute("aria-expanded", !plie);
        bloc.append(b);
      }
      if (!plie) {
        const combien = etendus.get(cle) ?? LOT_TACHES;
        const montrees = siens.slice(0, combien);
        ordre.push(...montrees);
        bloc.append(...montrees.map(x => ligne(x, plusieurs)));
        if (siens.length > combien) {
          bloc.append(bouton("ol-ta-plus", () => {
            etendus.set(cle, combien + LOT_TACHES);
            dessiner();
          }, t("taskMore")));
        }
      }
      return bloc;
    });
    if (!items.length) {
      const cherche = recherche.value.trim();
      const vide = creer("div", "ol-ta-rien");
      vide.append(signe(cherche ? "search_16_regular" : "clipboard_task_20_regular"), creer("p", "", t(cherche ? "taskNoResult" : "taskEmpty")));
      blocs.push(vide);
    }
    liste.replaceChildren(...blocs);
    liste.scrollTop = haut;
    majChoix();
  };
  let attente = 0;
  let repos = 0; // pas de nouveau dessin avant cette heure : une synchronisation apporte des centaines de tâches une à une
  const bientot = () => {
    attente ||= win.setTimeout(() => {
      attente = 0;
      if (presse) {
        listeEnRetard = true;
        return;
      }
      const debut = win.performance.now();
      try {
        dessiner();
      } catch (e) {
        console.error("LookLikeOutlook:", e);
      }
      const fin = win.performance.now();
      repos = fin + Math.min(1000, 6 * (fin - debut));
    }, Math.max(0, repos - win.performance.now()));
  };
  annuler.push(() => win.clearTimeout(attente));

  // Quitter une note l'enregistre, et tout se redessine : pas entre l'appui et le relâchement de la souris, le clic serait perdu,
  // ni sous le panneau ou le menu qu'un bouton du détail vient d'ouvrir, il se fermerait.
  let presse = false;
  let listeEnRetard = false;
  let detailEnRetard = false;
  const detailOccupe = () => presse || [volet, doc.getElementById("ol-ta-menu")].some(x => x && x.state != "closed" && detail.contains(x.anchorNode));
  const reprendre = () => win.setTimeout(() => {
    if (listeEnRetard && !presse) {
      listeEnRetard = false;
      bientot();
    }
    if (detailEnRetard && !detailOccupe()) {
      detailEnRetard = false;
      montrer();
    }
  }, 0);
  const relacher = () => {
    if (presse) {
      presse = false;
      reprendre();
    }
  };
  racine.addEventListener("mousedown", event => (presse = event.button == 0 && !event.ctrlKey), true); // le clic droit ouvre un menu, qui garde le relâchement
  racine.addEventListener("mousemove", event => event.buttons || relacher());
  ecouter(win, "mouseup", relacher, true);
  ecouter(win, "dragend", relacher, true);
  volet.addEventListener("popuphidden", reprendre);
  annuler.push(() => (presse = listeEnRetard = detailEnRetard = false));

  /** La fenêtre complète part de la version enregistrée : une note tout juste écrite y manquerait, et serait effacée. */
  const ouvrirFenetre = async (item, occurrence = true) => {
    montree?.titre.olGarder();
    montree?.notes.olGarder();
    await file;
    win.modifyEventWithDialog((await actuelle(item)) ?? item, occurrence);
  };
  const deLigne = event => event.target.closest?.(".ol-ta-ligne");
  liste.addEventListener("click", event => {
    const e = deLigne(event);
    if (e) {
      choisir(e.olItem, { ajouter: event.ctrlKey || event.metaKey, jusque: event.shiftKey });
    }
  });
  liste.addEventListener("mousedown", event => event.shiftKey && event.preventDefault());
  liste.addEventListener("dblclick", event => {
    const e = deLigne(event);
    e && ouvrirFenetre(e.olItem);
  });
  liste.addEventListener("dragstart", event => {
    const e = deLigne(event);
    e && win.invokeEventDragSession(event, e.olItem);
  });
  liste.addEventListener("keydown", event => {
    const c = courante();
    const ici = c ? ordre.findIndex(x => x.hashId == c.hashId) : -1;
    const vers = { ArrowDown: Math.min(ici + 1, ordre.length - 1), ArrowUp: Math.max(ici - 1, 0), Home: 0, End: ordre.length - 1 }[event.key];
    if (vers !== undefined && !event.altKey) {
      ordre[vers] && choisir(ordre[vers], { jusque: event.shiftKey });
    } else if (event.key == " ") {
      choisies().forEach(terminer);
    } else if (event.key == "Enter" && c) {
      ouvrirFenetre(c);
    } else if (event.key == "Delete" || event.key == "Backspace") {
      choisies().length && win.calendarViewController.deleteOccurrences(choisies(), false, false);
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  });
  // Le menu de Thunderbird demande de quelle liste il vient : le clic lui est présenté comme fait sur la sienne.
  liste.addEventListener("contextmenu", event => {
    event.preventDefault();
    const e = deLigne(event);
    liste.focus();
    if (e && e.getAttribute("aria-selected") != "true") {
      choisir(e.olItem);
    } else if (!e && event.button == 2) {
      choisir(null);
    }
    const origine = !e && event.button != 2 ? liste.querySelector('[aria-selected="true"]')?.getBoundingClientRect() : null;
    const [x, y] = origine ? [win.mozInnerScreenX + origine.left + 40, win.mozInnerScreenY + origine.bottom] : [event.screenX, event.screenY];
    const relais = new win.MouseEvent("contextmenu", { bubbles: false, cancelable: true });
    arbre.addEventListener("contextmenu", r => {
      r.preventDefault();
      doc.getElementById("taskitem-context-menu").openPopupAtScreen(x, y, true, r);
    }, { once: true });
    arbre.dispatchEvent(relais);
  });
  annuler.push(envelopper(arbre, "updateFocus", avant => function () {
    const ouvert = ["open", "showing"].includes(doc.getElementById("taskitem-context-menu").state);
    if (!ouvert && !liste.contains(doc.activeElement)) {
      return avant.call(this);
    }
    win.calendarController.todo_tasktree_focused = true;
    return win.calendarController.onSelectionChanged({ detail: this.selectedTasks });
  }));
  liste.addEventListener("focus", () => arbre.updateFocus());
  liste.addEventListener("blur", () => arbre.updateFocus());

  // ---------------------------------------------------------------- Le détail
  let montree = null; // { cle, item, titre, notes, lignes, ... }
  const simple = item => !/<(?!\/?(p|br|div|body|html|head|span)\s*\/?>|\/?a[\s>])/i.test(item.descriptionHTML ?? ""); // rien à perdre en texte brut
  const hauteur = e => {
    e.style.blockSize = "auto";
    e.style.blockSize = `${e.scrollHeight + 2}px`;
  };
  const texteLibre = (classe, aide, ecrire) => {
    const e = creer("textarea", classe);
    e.rows = 1;
    e.placeholder = aide;
    e.setAttribute("aria-label", aide);
    let minuterie = 0;
    const garder = () => {
      win.clearTimeout(minuterie);
      if (e.olTouche) {
        e.olTouche = false;
        ecrire(e.value);
      }
    };
    e.addEventListener("input", () => {
      e.olTouche = true;
      hauteur(e);
      win.clearTimeout(minuterie);
      minuterie = win.setTimeout(garder, 2000);
    });
    e.addEventListener("blur", garder);
    e.olGarder = garder;
    return e;
  };
  const construire = item => {
    montree?.titre.olGarder();
    montree?.notes.olGarder();
    const m = { cle: item.hashId, item };
    m.tete = creer("div", "ol-ta-detail-tete");
    m.titre = texteLibre("ol-ta-detail-titre", t("taskTitle"), v => v.trim() && modifier(m.item, x => (x.title = v.trim().replace(/\n/g, " "))));
    m.titre.addEventListener("keydown", event => {
      if (event.key == "Enter") {
        event.preventDefault();
        m.titre.blur();
        liste.focus();
      }
    });
    m.notes = texteLibre("ol-ta-notes", t("taskAddNote"), v => modifier(m.item, x => (x.descriptionText = v)));
    m.lignes = creer("div", "ol-ta-champs");
    m.sous = creer("div", "ol-ta-sous");
    m.pied = creer("footer", "ol-ta-detail-pied");
    const corps = creer("div", "ol-ta-detail-corps");
    corps.append(m.tete, m.lignes, m.notes, m.sous);
    detail.replaceChildren(corps, m.pied);
    montree = m;
  };
  const remplir = m => {
    const { item } = m;
    const libre = modifiable(item);
    const serie = !!item.recurrenceInfo; // la série entière : ses dates se règlent dans la fenêtre
    const occurrence = item.parentItem != item;
    const fenetre = () => ouvrirFenetre(item);
    const present = doc.activeElement?.closest?.("[data-nom]")?.dataset.nom;

    const r = rond(item);
    r.tabIndex = 0;
    const outils = creer("div", "ol-ta-outils");
    libre && outils.append(icone("open_16_regular", t("taskFullForm"), fenetre), icone("delete_16_regular", t("delete"), () => win.calendarViewController.deleteOccurrences([item], false, false)));
    outils.append(icone("dismiss_16_regular", t("close"), () => choisir(null), "ol-ta-fermer"));
    m.tete.contains(m.titre) ? (m.tete.firstChild.replaceWith(r), m.tete.lastChild.replaceWith(outils)) : m.tete.append(r, m.titre, outils);
    m.titre.classList.toggle("fait", item.isCompleted);
    for (const [e, v] of [[m.titre, item.title ?? ""], [m.notes, item.descriptionText ?? ""]]) {
      if (!e.olTouche && e.value != v) {
        e.value = v;
      }
    }
    m.titre.readOnly = !libre;
    const riche = !simple(item);
    m.notes.readOnly = !libre || riche;

    const champDe = (nom, image, texte, valeur, agir, { effacer, classe = "" } = {}) => {
      const e = creer("div", "ol-ta-champ-ligne");
      const contenu = Array.isArray(valeur) ? valeur : [valeur || t(libre && agir ? "taskAddButton" : "none")];
      const b = bouton(`ol-ta-valeur ${classe}${valeur?.length ? "" : " ol-ta-gris"}`, agir, ...contenu);
      b.dataset.nom = nom;
      b.disabled = !libre || !agir;
      b.setAttribute("aria-label", `${texte} : ${b.textContent}`);
      e.append(signe(image), creer("span", "ol-ta-etiquette", texte), b);
      effacer && libre && valeur && e.append(icone("dismiss_16_regular", `${t("remove")} : ${texte}`, effacer));
      return e;
    };
    const lignes = [];
    const date = (nom, image, texte, propriete) =>
      champDe(nom, image, texte, item[propriete] && dire(item[propriete], true), serie ? fenetre : b => choisirDate(b, {
        valeur: item[propriete],
        agir: d => modifier(item, x => {
          x[propriete] = d;
          // Le début ne peut pas suivre la fin.
          if (x.entryDate && x.dueDate && x.entryDate.compare(x.dueDate) > 0) {
            x[propriete == "dueDate" ? "entryDate" : "dueDate"] = x.recurrenceId || propriete == "entryDate" ? d.clone() : null;
          }
        }),
      }), { effacer: serie || occurrence ? null : () => modifier(item, x => (x[propriete] = null)), classe: propriete == "dueDate" && enRetard(item) ? "retard" : "" });
    lignes.push(date("echeance", "calendar_ltr_16_regular", t("taskDue"), "dueDate"));
    item.entryDate && lignes.push(date("debut", "clock_16_regular", t("start"), "entryDate"));

    const rappels = item.getAlarms();
    const [rappel] = rappels;
    const quand = rappel && (rappel.related == Ci.calIAlarm.ALARM_RELATED_ABSOLUTE ? dire(rappel.alarmDate.getInTimezone(cal.dtz.defaultTimezone), true) : texteRappel(rappel, item, t));
    if (item.calendar.getProperty("capabilities.alarms.popup.supported") !== false) {
      lignes.push(champDe("rappel", "alert_16_regular", t("reminder"), quand && quand + (rappels.length > 1 ? ` (+${rappels.length - 1})` : ""), serie ? fenetre : b => {
        let valeur = rappel?.related == Ci.calIAlarm.ALARM_RELATED_ABSOLUTE ? rappel.alarmDate : null;
        if (!valeur && enDate(item.dueDate) > Date.now()) {
          valeur = item.dueDate.isDate ? enAgenda(new Date(enDate(item.dueDate).setHours(9)), false) : item.dueDate;
        }
        choisirDate(b, { valeur, avecHeure: true, agir: d => modifier(item, x => {
          const { CalAlarm } = ChromeUtils.importESModule("resource:///modules/CalAlarm.sys.mjs");
          const alarme = new CalAlarm();
          alarme.action = "DISPLAY";
          alarme.related = Ci.calIAlarm.ALARM_RELATED_ABSOLUTE;
          alarme.alarmDate = d.getInTimezone(cal.dtz.UTC);
          x.clearAlarms();
          x.addAlarm(alarme);
        }) });
      }, { effacer: serie ? null : () => modifier(item, x => x.clearAlarms()) }));
    }

    let regle = "";
    if (serie || occurrence) {
      const { recurrenceRule2String } = ChromeUtils.importESModule("resource:///modules/calendar/calRecurrenceUtils.sys.mjs");
      const s = item.parentItem;
      const debut = s.recurrenceStartDate?.getInTimezone(cal.dtz.defaultTimezone);
      regle = (debut && recurrenceRule2String(s.recurrenceInfo, debut, s.dueDate?.getInTimezone(cal.dtz.defaultTimezone), debut.isDate)?.replace(/\n/g, " ")) || t("recurring");
    }
    lignes.push(champDe("repetition", "arrow_repeat_all_16_regular", t("recurrence"), regle, b => {
      if (regle) {
        ouvrirFenetre(item.parentItem, false);
        return;
      }
      const { CalRecurrenceInfo } = ChromeUtils.importESModule("resource:///modules/CalRecurrenceInfo.sys.mjs");
      const poser = type => modifier(item, x => {
        x.dueDate ??= x.entryDate?.clone() ?? enDateAgenda(dansJours(0));
        x.entryDate ??= x.dueDate.clone();
        const rythme = cal.createRecurrenceRule();
        rythme.type = type;
        rythme.interval = 1;
        rythme.count = -1;
        const infos = new CalRecurrenceInfo(x);
        infos.insertRecurrenceItemAt(rythme, 0);
        x.recurrenceInfo = infos;
      }).then(() => garderVisible(x => x.id == item.id)); // « Tâches en cours » cache ce qui n'a pas commencé
      menu(b, [...[["daily", "DAILY"], ["weekly", "WEEKLY"], ["monthly", "MONTHLY"], ["yearly", "YEARLY"]].map(([cle, type]) => element(t(cle), null, null, () => poser(type))), doc.createXULElement("menuseparator"), element(t("customDate"), null, null, fenetre)]);
    }));

    const categories = item.getCategories();
    lignes.push(champDe("categorie", "tag_16_regular", t("category"), categories.length ? pastilles(categories) : "", b => menu(b, lignesCategories(categories, c => modifier(item, x => x.setCategories(c))))));
    if (item.calendar.getProperty("capabilities.priority.supported") !== false) {
      const i = importance(item);
      const [cle, , image] = NIVEAUX[i];
      lignes.push(champDe("importance", "important_16_regular", t("taskImportance"), image ? [signe(image, ["haute", "", "basse"][i]), t(cle)] : t(cle), b => menu(b, lignesImportance(i, v => modifier(item, x => (x.priority = v))))));
    }
    const avance = item.isCompleted ? 100 : item.percentComplete || 0;
    const jauge = creer("span", "ol-ta-jauge");
    jauge.style.setProperty("--ol-part", `${avance}%`);
    lignes.push(champDe("avancement", "data_pie_16_regular", t("taskProgress"), avance ? [jauge, `${avance} %`] : t("taskNotStarted"), serie ? fenetre : b => menu(b, [0, 25, 50, 75, 100].map(n => coche(element(n ? `${n} %` : t("taskNotStarted"), null, null, () => {
      if (n == 100 || item.isCompleted) {
        (n == 100) != item.isCompleted && terminer(item);
        if (n == 100 || !n) {
          return;
        }
      }
      modifier(item, x => {
        x.isCompleted = false;
        if (n) {
          x.percentComplete = n;
          x.status = "IN-PROCESS";
        }
      });
    }), n == avance)))));
    if (agendas().length > 1 || !libre) {
      lignes.push(champDe("agenda", "calendar_ltr_16_regular", t("calendar"), [point(item.calendar), item.calendar.name], occurrence ? null : b => menu(b, lignesAgendas(item.calendar, a => a.id != item.calendar.id && modifier(item, x => (x.calendar = a))))));
    }
    const lieu = item.getProperty("LOCATION")?.trim();
    lieu && lignes.push(champDe("lieu", "location_16_regular", t("place"), lieu, fenetre));
    m.lignes.replaceChildren(...lignes);
    present && m.lignes.querySelector(`[data-nom="${present}"]`)?.focus();

    // Sous les notes : ce qui s'ouvre.
    const sous = [];
    if (riche && libre) {
      sous.push(bouton("ol-ta-lien", fenetre, signe("edit_16_regular"), creer("span", "", t("taskRichNote"))));
    }
    const lien = (image, texte, adresse) => {
      const b = bouton("ol-ta-lien", (_b, event) => win.launchBrowser(adresse, event), signe(image), creer("span", "", texte));
      b.title = adresse;
      sous.push(b);
    };
    const url = item.getProperty("URL")?.trim();
    /^mid:/i.test(url ?? "") ? lien("mail_16_regular", t("taskOpenMail"), url) : /^https?:/i.test(url ?? "") && lien("link_16_regular", url, url);
    for (const adresse of new Set((item.descriptionText ?? "").match(/https?:\/\/[^\s<>"]*[^\s<>"'.,;:!?)\]]/g)?.slice(0, 5))) {
      adresse != url && lien("link_16_regular", adresse, adresse);
    }
    for (const piece of item.getAttachments()) {
      const adresse = piece.uri?.spec;
      if (/^(https?|file):/i.test(adresse ?? "")) {
        lien("attach_16_regular", piece.getParameter("FILENAME") || decodeURIComponent(adresse.split("/").pop()) || adresse, adresse);
      }
    }
    m.sous.replaceChildren(...sous);

    const cree = item.creationDate ?? item.stampTime;
    m.pied.replaceChildren(creer("span", "", occurrence && libre ? t("taskSeriesNote") : item.isCompleted && item.completedDate ? t("taskDoneOn", dire(item.completedDate)) : cree ? t("taskCreatedOn", dire(cree)) : ""));
    win.requestAnimationFrame(() => [m.titre, m.notes].forEach(hauteur));
    hauteur(m.titre);
    hauteur(m.notes);
  };
  const montrer = () => {
    const siennes = choisies();
    racine.toggleAttribute("ol-detail", siennes.length == 1);
    if (siennes.length != 1) {
      montree?.titre.olGarder();
      montree?.notes.olGarder();
      montree = null;
      const vide = creer("div", "ol-ta-rien");
      vide.append(signe("clipboard_task_20_regular"), creer("p", "", siennes.length ? t("taskSelected", String(siennes.length)) : t("taskSelect")));
      detail.replaceChildren(vide);
      return;
    }
    const [item] = siennes;
    if (montree?.cle != item.hashId) {
      construire(item);
    } else if (detailOccupe()) {
      montree.item = item;
      detailEnRetard = true;
      return;
    }
    montree.item = item;
    remplir(montree);
  };
  new win.ResizeObserver(() => montree && [montree.titre, montree.notes].forEach(hauteur)).observe(detail);

  // ---------------------------------------------------------------- Filtres : icônes et compteurs
  for (const r of filtres.querySelectorAll("radio")) {
    const [image, nom] = FILTRES_TACHES[r.value] ?? FILTRES_TACHES.all;
    r.style.setProperty("--ol-i", `url("resource://modern-ribbon/icons/${image}.svg")`);
    // Des noms courts : « Les tâches dont l'échéance est dépassée » élargirait toute la colonne.
    const cle = r.getAttribute("data-l10n-id");
    r.removeAttribute("data-l10n-id");
    const remettre = renommerLibelle(r, "label", t(nom));
    annuler.push(() => {
      remettre();
      r.style.removeProperty("--ol-i");
      r.removeAttribute("ol-compte");
      cle && doc.l10n.setAttributes(r, cle);
    });
  }
  const compter = async () => {
    const ouverts = cal.view.getCompositeCalendar(win).getCalendars().filter(a => !a.getProperty("disabled"));
    for (const nom of ["throughtoday", "overdue"]) {
      const f = new win.calFilter();
      f.itemType = Ci.calICalendar.ITEM_FILTER_TYPE_TODO;
      f.applyFilter(nom);
      let n = 0;
      for (const a of ouverts) {
        for await (const items of cal.iterate.streamValues(f.getItems(a))) {
          n += items.filter(x => !x.isCompleted && convient(nom, x)).length;
        }
      }
      const r = filtres.querySelector(`[value="${nom}"]`);
      n ? r?.setAttribute("ol-compte", n.toLocaleString(langue)) : r?.removeAttribute("ol-compte");
    }
  };
  let comptage = 0;
  const bientotCompter = () => {
    win.clearTimeout(comptage);
    comptage = win.setTimeout(() => visible() && compter().catch(console.error), 300);
  };
  annuler.push(() => win.clearTimeout(comptage));

  // ---------------------------------------------------------------- Suivre la liste de Thunderbird
  annuler.push(
    envelopper(arbre, "recreateHashTable", avant => function () {
      avant.call(this);
      bientot();
      bientotCompter();
    }),
    envelopper(arbre, "updateFilter", avant => function (...args) {
      const change = liste.olFiltre != filtre();
      liste.olFiltre = filtre();
      avant.apply(this, args);
      if (change) {
        etendus.clear();
        liste.scrollTop = 0;
        brouillon = vierge();
        majSaisie();
      }
      bientot();
    })
  );
  let choixAttendu = 0;
  ecouter(arbre, "select", () => {
    choixAttendu ||= win.setTimeout(() => {
      choixAttendu = 0;
      attente || majChoix();
    }, 0);
  });
  annuler.push(() => win.clearTimeout(choixAttendu));
  const agendaChange = (_agenda, nom) => {
    if (["readOnly", "disabled", "color", "name"].includes(nom)) {
      bientot();
      majSaisie();
    }
  };
  const observateur = { QueryInterface: ChromeUtils.generateQI(["calIObserver"]), onPropertyChanged: agendaChange, onPropertyDeleting: agendaChange };
  for (const nom of ["onStartBatch", "onEndBatch", "onLoad", "onAddItem", "onModifyItem", "onDeleteItem", "onError"]) {
    observateur[nom] = () => {};
  }
  cal.manager.addCalendarObserver(observateur);
  annuler.push(() => cal.manager.removeCalendarObserver(observateur));
  // L'heure passe : une tâche devient en retard, « demain » devient « aujourd'hui ».
  const horloge = win.setInterval(() => visible() && !volet.state.startsWith("open") && bientot(), 60000);
  annuler.push(() => win.clearInterval(horloge));

  // Une seule fois, comme dans l'agenda : le panneau « Aujourd'hui » se replie.
  const arriver = () => {
    if (!visible()) {
      return;
    }
    bientot();
    bientotCompter();
    if (!Services.prefs.getBoolPref(PREF_TACHES_ALLEGE, false)) {
      Services.prefs.setBoolPref(PREF_TACHES_ALLEGE, true);
      const cote = doc.getElementById("today-pane-panel");
      if (cote.isVisible()) {
        cote.setVisible(false, true, true);
        const replies = Services.prefs.getStringPref(PREF_VOLETS, "").split(",").filter(Boolean);
        Services.prefs.setStringPref(PREF_VOLETS, [...replies, "taches"].join());
      }
    }
  };
  ecouter(doc.getElementById("tabmail").tabContainer, "TabSelect", () => win.setTimeout(arriver, 0));
  majSaisie();
  dessiner();
  arriver();
}
