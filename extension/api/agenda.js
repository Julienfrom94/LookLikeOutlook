/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Agenda façon Outlook : jours « 28 lundi », bouton « Aujourd'hui », fiche de l'évènement au clic.
 * La fiche est celle de Thunderbird (réglage calendar.dialogs.new.enabled). Couleurs : agenda.css. */

const PREF_AGENDA = "extensions.modernribbon.agendaAllege";
const PREF_VOLETS = "extensions.modernribbon.agendaVolets"; // ce que l'extension a replié
const ITEMS_AGENDA = "calendar-event-box, calendar-month-day-box-item";

/** Rouvre dans une fenêtre les volets que l'extension avait repliés, s'ils le sont encore. */
function rouvrirVolets(win) {
  const replies = Services.prefs.getStringPref(PREF_VOLETS, "").split(",");
  const doc = win.document;
  if (replies.includes("liste") && doc.getElementById("bottom-events-box")?.hidden) {
    win.toggleUnifinder();
  }
  const cote = doc.getElementById("today-pane-panel");
  const modes = (cote?.getAttribute("collapsedinmodes") ?? "").split(",");
  if (replies.includes("jour") && modes.includes("calendar")) {
    if (win.gCurrentMode == "calendar") {
      cote.setVisible(true, true, true);
    } else {
      cote.setAttribute("collapsedinmodes", modes.filter(x => x != "calendar").join(",") || ",");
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
  const fiche = () => doc.getElementById("calendarDialog");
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
        win.openEventDialogForViewing(e.mOccurrence, { target: e });
      }
    }, 250);
  }, true);
  ecouter(zone, "dblclick", event => {
    const e = evenement(event);
    oublier();
    const { cal } = win;
    if (!e || event.button || !cal.acl.isCalendarWritable(e.mOccurrence.calendar) || !cal.acl.userCanModifyItem(e.mOccurrence) || cal.itip.isInvitation(e.mOccurrence)) {
      return;
    }
    event.stopPropagation();
    win.clearTimeout(e.editingTimer);
    e.editingTimer = null;
    fiche()?.close();
    win.modifyEventWithDialog(e.mOccurrence, true);
  }, true);
  ecouter(zone, "dragstart", oublier, true);
  ecouter(doc, "mousedown", event => {
    const f = fiche();
    if (f?.open && !f.contains(event.target) && !event.target.closest?.("menupopup, panel")) {
      f.close();
    }
  }, true);
  annuler.push(oublier, () => fiche()?.close());

  // 4. Une seule fois : la liste des évènements et le panneau « Aujourd'hui » se replient,
  // comme dans Outlook. Le menu Affichage et la barre d'état les rouvrent.
  const alleger = () => {
    if (win.gCurrentMode != "calendar" || Services.prefs.getBoolPref(PREF_AGENDA, false)) {
      return;
    }
    Services.prefs.setBoolPref(PREF_AGENDA, true);
    const replies = [];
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
