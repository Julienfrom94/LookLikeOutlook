/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Agenda façon Outlook : jours « 28 lundi », bouton « Aujourd'hui », fiche de l'évènement au clic (fiche.js).
 * Couleurs : agenda.css. */

const PREF_AGENDA = "extensions.modernribbon.agendaAllege";
const PREF_VOLETS = "extensions.modernribbon.agendaVolets"; // ce que l'extension a replié
const ITEMS_AGENDA = "calendar-event-box, calendar-month-day-box-item";

// Disponibilités d'Outlook. TRANSP et STATUS sont standard ; la dernière propriété est celle d'Outlook et d'Exchange,
// seule à connaître « absent » et « travail ailleurs ».
const PROP_DISPO = "X-MICROSOFT-CDO-BUSYSTATUS";
const DISPOS = {
  FREE: ["free", "TRANSPARENT"],
  WORKINGELSEWHERE: ["elsewhere", "TRANSPARENT"],
  TENTATIVE: ["tentative", "OPAQUE"],
  BUSY: ["busy", "OPAQUE"],
  OOF: ["away", "OPAQUE"],
};
function estInvite(evenement) {
  const agenda = evenement.calendar;
  return !!agenda?.supportsScheduling && agenda.getSchedulingSupport().isInvitation(evenement);
}
function disponibilite(evenement, transp = evenement.getProperty("TRANSP"), statut = evenement.getProperty("STATUS")) {
  const simple = transp == "TRANSPARENT" ? "FREE" : statut == "TENTATIVE" ? "TENTATIVE" : "BUSY";
  const outlook = evenement.getProperty(PROP_DISPO)?.toUpperCase();
  // Réunion qu'on organise : « provisoire » ne vaut que pour soi (voir saveDialog). Dans une invitation reçue, Outlook
  // écrit toujours « provisoire », avec la disponibilité prévue à côté.
  if (outlook == "TENTATIVE" && simple == "BUSY" && statut != "CONFIRMED" && !evenement.getProperty("X-MICROSOFT-CDO-INTENDEDSTATUS") && !estInvite(evenement)) {
    return "TENTATIVE";
  }
  // La valeur d'Outlook ne compte que si elle dit la même chose que les deux propriétés standard.
  return { OOF: "BUSY", WORKINGELSEWHERE: "FREE" }[outlook] == simple ? outlook : simple;
}

/** Fenêtre d'évènement : ligne « Afficher comme ». */
function creerDisponibilite(win, t, { annuler, envelopper }) {
  const doc = win.document;
  const XHTML = "http://www.w3.org/1999/xhtml";
  let menu = null;
  let nous = false;
  const lire = () => disponibilite(win.calendarItem, win.gConfig.showTimeAs, win.gConfig.status);
  const installer = () => {
    const rappel = doc.getElementById("event-grid-alarm-row");
    if (menu || !rappel || !win.calendarItem?.isEvent()) {
      return;
    }
    const rang = doc.createElementNS(XHTML, "tr");
    rang.id = "ol-dispo-rang";
    const titre = doc.createXULElement("label");
    titre.setAttribute("value", t("showAs"));
    titre.setAttribute("control", "ol-dispo");
    menu = doc.createXULElement("menulist");
    menu.id = "ol-dispo";
    const liste = doc.createXULElement("menupopup");
    for (const [valeur, [cle]] of Object.entries(DISPOS)) {
      const m = doc.createXULElement("menuitem");
      m.setAttribute("value", valeur);
      m.setAttribute("label", t(cle));
      liste.append(m);
    }
    menu.append(liste);
    for (const [nom, e] of [["th", titre], ["td", menu]]) {
      e.setAttribute("disable-on-readonly", "true");
      const cellule = doc.createElementNS(XHTML, nom);
      cellule.append(e);
      rang.append(cellule);
    }
    rappel.after(rang);
    menu.value = lire();
    menu.addEventListener("command", () => {
      const { gConfig } = win;
      gConfig.showTimeAs = DISPOS[menu.value][1];
      if (menu.value == "TENTATIVE") {
        gConfig.status = "TENTATIVE";
      } else if (gConfig.status == "TENTATIVE") {
        gConfig.status = "NONE";
      }
      nous = true;
      win.updateConfigState({ showTimeAs: gConfig.showTimeAs, status: gConfig.status });
      nous = false;
    });
    annuler.push(() => rang.remove());
  };
  annuler.push(
    envelopper(win, "loadDialog", avant => function (...args) {
      const r = avant.apply(this, args);
      installer();
      return r;
    }),
    // Changé par un menu de Thunderbird, ou par « Journée entière » : la ligne suit.
    envelopper(win, "updateConfigState", avant => function (arg) {
      const concerne = "showTimeAs" in arg || "status" in arg;
      const r = avant.call(this, arg);
      if (menu && !nous && concerne) {
        menu.value = lire();
      }
      return r;
    }),
    envelopper(win, "saveDialog", avant => function (item) {
      const r = avant.call(this, item);
      if (!menu || !item.isEvent()) {
        return r;
      }
      // STATUS:TENTATIVE annoncerait aux invités une réunion incertaine.
      const pourSoi = menu.value == "TENTATIVE" && win.attendees?.length && !estInvite(item);
      if (pourSoi) {
        item.deleteProperty("STATUS");
      }
      if (pourSoi || item.hasProperty(PROP_DISPO) || ["OOF", "WORKINGELSEWHERE"].includes(menu.value)) {
        item.setProperty(PROP_DISPO, menu.value);
      }
      return r;
    })
  );
  installer();
}

/** Rouvre dans une fenêtre les volets que l'extension avait repliés, s'ils le sont encore. */
function rouvrirVolets(win) {
  const replies = Services.prefs.getStringPref(PREF_VOLETS, "").split(",");
  const doc = win.document;
  if (replies.includes("liste") && doc.getElementById("bottom-events-box")?.hidden) {
    win.toggleUnifinder();
  }
  const cote = doc.getElementById("today-pane-panel");
  const modes = (cote?.getAttribute("collapsedinmodes") ?? "").split(",");
  for (const [replie, mode] of [["jour", "calendar"], ["taches", "task"]]) {
    if (!replies.includes(replie) || !modes.includes(mode)) {
      continue;
    }
    if (win.gCurrentMode == mode) {
      cote.setVisible(true, true, true);
    } else {
      const reste = (cote.getAttribute("collapsedinmodes") ?? "").split(",").filter(x => x != mode);
      cote.setAttribute("collapsedinmodes", reste.join(",") || ",");
      Services.xulStore.persist(cote, "collapsedinmodes");
    }
  }
}

function creerAgenda(win, t, envelopper) {
  const doc = win.document;
  const annuler = [];
  const ecouter = (cible, type, f, capture = false) => {
    cible.addEventListener(type, f, capture);
    annuler.push(() => cible.removeEventListener(type, f, capture));
  };

  // 1. En-têtes de jour : le numéro d'abord, dans un rond pour aujourd'hui.
  const vues = () => ["day-view", "week-view"].map(id => doc.getElementById(id)).filter(v => v?.dayColumns);
  const titres = vue => {
    const noms = win.cal.dtz.formatter;
    for (const { date, longHeading, shortHeading } of vue.dayColumns) {
      for (const [e, liste] of [[longHeading, noms.weekdayNames], [shortHeading, noms.shortWeekdayNames]]) {
        if (!e.querySelector(".ol-jour")) {
          e.olAvant = e.textContent;
          const jour = doc.createElementNS("http://www.w3.org/1999/xhtml", "span");
          jour.className = "ol-jour";
          jour.textContent = date.day;
          e.replaceChildren(jour, liste[date.weekday]);
        }
      }
    }
  };
  const remesurer = vue => {
    vue.headingDatesChanged = true;
    vue.readjustView(true, true, vue.scrollMinute);
  };
  const classe = win.customElements.get("calendar-week-view");
  const base = classe && Object.getPrototypeOf(classe.prototype);
  if (base && Object.hasOwn(base, "readjustView")) {
    annuler.push(
      envelopper(base, "readjustView", avant => function (...args) {
        if (this.headingDatesChanged) {
          titres(this);
        }
        return avant.apply(this, args);
      })
    );
    vues().forEach(remesurer);
    // En tête de liste, donc défait en dernier : readjustView doit déjà être celui d'origine.
    annuler.unshift(() => {
      for (const vue of vues()) {
        for (const { longHeading, shortHeading } of vue.dayColumns) {
          for (const e of [longHeading, shortHeading]) {
            if (e.querySelector(".ol-jour")) {
              e.textContent = e.olAvant;
            }
          }
        }
        remesurer(vue);
      }
    });
  }

  // 2. « Aujourd'hui » en toutes lettres.
  const bouton = doc.getElementById("todayViewButton");
  bouton?.setAttribute("ol-texte", t("today"));
  bouton?.classList.remove("icon-only"); // cette classe ignore la largeur du texte
  annuler.push(() => {
    bouton?.removeAttribute("ol-texte");
    bouton?.classList.add("icon-only");
  });

  // 3. Un clic ouvre la fiche, un double-clic la fenêtre complète.
  const zone = doc.getElementById("view-box");
  const fiche = poserFiche(win, t, annuler);
  let attente = 0;
  const oublier = () => {
    win.clearTimeout(attente);
    attente = 0;
  };
  const evenement = event => {
    const e = event.target.closest?.(ITEMS_AGENDA);
    return e?.mOccurrence?.isEvent?.() && !e.mEditing ? e : null;
  };
  ecouter(zone, "click", event => {
    const e = evenement(event);
    oublier();
    if (!e || event.button || event.detail > 1 || event.ctrlKey || event.metaKey || event.shiftKey) {
      return;
    }
    attente = win.setTimeout(() => {
      // Sans cela, Thunderbird passerait à la modification du titre sur place.
      win.clearTimeout(e.editingTimer);
      e.editingTimer = null;
      if (e.isConnected && !e.mEditing) {
        fiche.ouvrir(e);
      }
    }, 250);
  }, true);
  ecouter(zone, "keydown", event => {
    const e = evenement(event);
    if (e && (event.key == "Enter" || event.key == " ")) {
      event.preventDefault();
      event.stopPropagation();
      e.select(event);
      fiche.ouvrir(e, true);
    }
  }, true);
  ecouter(zone, "dblclick", event => {
    const e = evenement(event);
    oublier();
    const { cal } = win;
    if (!e || event.button) {
      return;
    }
    event.stopPropagation();
    win.clearTimeout(e.editingTimer);
    e.editingTimer = null;
    if (!cal.acl.isCalendarWritable(e.mOccurrence.calendar) || !cal.acl.userCanModifyItem(e.mOccurrence) || cal.itip.isInvitation(e.mOccurrence)) {
      fiche.ouvrir(e); // rien à modifier : la fiche dit tout, et permet de répondre
      return;
    }
    fiche.fermer();
    win.modifyEventWithDialog(e.mOccurrence, true);
  }, true);
  ecouter(zone, "dragstart", oublier, true);
  annuler.push(oublier);

  // 4. Choisir une plage à la souris ouvre la fenêtre de création, avec ces heures ou ces jours.
  // Rien n'est créé si on la ferme sans enregistrer.
  annuler.push(
    envelopper(win.calendarViewController, "createNewEvent", avant => function (calendrier, debut, fin, ...reste) {
      if (debut && fin && !debut.isDate && !fin.isDate) {
        // Thunderbird demande la saisie du titre dans la grille pour le prochain évènement qui y arrive : plus besoin.
        zone.querySelectorAll("calendar-event-column").forEach(c => (c.newEventNeedsEditing = false));
        return win.createEventWithDialog(calendrier, debut, fin);
      }
      return avant.call(this, calendrier, debut, fin, ...reste);
    })
  );
  // Les vues Mois et Plusieurs semaines n'ont pas ce geste : on le leur donne, de jour en jour.
  let plage = null; // { debut, fin } : cases de départ et d'arrivée
  const caseDe = event => event.target.closest?.("calendar-month-day-box");
  const cases = () => {
    const [a, b] = [plage.debut.date, plage.fin.date].sort((x, y) => x.compare(y));
    return [a, b, [...zone.querySelectorAll("calendar-month-day-box")].filter(c => c.date && c.date.compare(a) >= 0 && c.date.compare(b) <= 0)];
  };
  const marquer = voulues => zone.querySelectorAll("calendar-month-day-box").forEach(c => c.toggleAttribute("ol-choisi", voulues.includes(c)));
  ecouter(zone, "mousedown", event => {
    const c = caseDe(event);
    plage = c?.date && !event.button && !event.ctrlKey && !event.metaKey && !event.target.closest(ITEMS_AGENDA) ? { debut: c, fin: c } : null;
  }, true);
  ecouter(zone, "mousemove", event => {
    const c = plage && caseDe(event);
    if (plage && !(event.buttons & 1)) {
      plage = null;
      marquer([]);
    } else if (c?.date && c != plage.fin) {
      plage.fin = c;
      marquer(cases()[2]);
    }
  }, true);
  ecouter(win, "mouseup", () => {
    if (!plage) {
      return;
    }
    const [debut, fin] = cases();
    const plusieurs = plage.debut != plage.fin;
    plage = null;
    marquer([]);
    if (plusieurs) {
      const [d, f] = [debut.clone(), fin.clone()];
      d.isDate = f.isDate = true;
      f.day++; // la fin d'un évènement sur la journée est le lendemain
      win.createEventWithDialog(null, d, f, null, null, true);
    }
  }, true);
  annuler.push(() => marquer([]));

  // 5. Disponibilité : la bande de l'évènement la montre, comme dans Outlook.
  const Item = win.customElements.get("calendar-editable-item");
  if (Item) {
    annuler.push(envelopper(Item.prototype, "setCSSClasses", avant => function (...args) {
      avant.apply(this, args);
      this.style.setProperty("--ol-teinte", teinteEvenement(this.mOccurrence)); // une catégorie colore toute la réunion
      this.setAttribute("ol-dispo", this.mOccurrence.isEvent() ? disponibilite(this.mOccurrence) : "");
    }));
    for (const e of zone.querySelectorAll(ITEMS_AGENDA)) {
      e.mOccurrence && e.setCSSClasses();
    }
    annuler.push(() => zone.querySelectorAll("[ol-dispo]").forEach(e => {
      e.removeAttribute("ol-dispo");
      e.style.removeProperty("--ol-teinte");
    }));
  }

  // 6. Une seule fois : la liste des évènements et le panneau « Aujourd'hui » se replient,
  // comme dans Outlook. Le menu Affichage et la barre d'état les rouvrent.
  const alleger = () => {
    if (win.gCurrentMode != "calendar" || Services.prefs.getBoolPref(PREF_AGENDA, false)) {
      return;
    }
    Services.prefs.setBoolPref(PREF_AGENDA, true);
    const replies = Services.prefs.getStringPref(PREF_VOLETS, "").split(",").filter(Boolean);
    if (!doc.getElementById("bottom-events-box").hidden) {
      win.toggleUnifinder();
      replies.push("liste");
    }
    const cote = doc.getElementById("today-pane-panel");
    if (cote.isVisible()) {
      cote.setVisible(false, true, true);
      replies.push("jour");
    }
    Services.prefs.setStringPref(PREF_VOLETS, replies.join());
  };
  ecouter(doc.getElementById("tabmail").tabContainer, "TabSelect", () => win.setTimeout(alleger, 0));
  alleger();
  return annuler;
}
