/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* La fiche qui s'ouvre d'un clic sur un évènement de l'agenda. Styles : agenda.css (#ol-fiche).
 * Thunderbird en prépare une (calendar.dialogs.new.enabled) : si ce réglage est activé, c'est la sienne qui s'ouvre. */

/** L'adresse de visioconférence d'un évènement, ou undefined. */
function lienVisio(evenement) {
  const { extractJoinLink } = ChromeUtils.importESModule("resource:///modules/calendar/JoinLinkParser.sys.mjs");
  const adresse = texte => /https:\/\/[^\s<>"]+/.exec(texte ?? "")?.[0];
  const p = nom => evenement.getProperty(nom);
  return [p("X-MICROSOFT-SKYPETEAMSMEETINGURL"), p("X-GOOGLE-CONFERENCE"), p("LOCATION"), p("URL")].map(adresse).find(Boolean) ?? extractJoinLink(evenement.descriptionText ?? "") ?? undefined;
}

/** « 3 heures 20 minutes avant le début » : Thunderbird dirait « 200 minutes ». */
function texteRappel(alarme, evenement, t) {
  const minutes = Math.round(-(alarme.offset?.inSeconds ?? 0) / 60);
  if (alarme.related != Ci.calIAlarm.ALARM_RELATED_START || minutes < 61 || !(minutes % 60)) {
    return alarme.toString(evenement);
  }
  const duree = { days: Math.floor(minutes / 1440), hours: Math.floor((minutes % 1440) / 60), minutes: minutes % 60 };
  return t("beforeStart", new Intl.DurationFormat(Services.locale.appLocaleAsBCP47, { style: "long" }).format(duree));
}

function poserFiche(win, t, annuler) {
  const doc = win.document;
  const { cal } = win;
  const native = () => doc.getElementById("calendarDialog");
  let ouverte = null; // { boite, source, item }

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
  const bouton = (texte, classe, agir) => {
    const b = creer("button", classe, texte);
    b.type = "button";
    b.addEventListener("click", agir);
    return b;
  };
  const icone = (nom, titre, agir) => {
    const b = bouton("", "ol-fi-icone", agir);
    b.title = titre;
    b.setAttribute("aria-label", titre);
    b.style.setProperty("--ol-i", `url("resource://modern-ribbon/icons/${nom}.svg")`);
    return b;
  };
  const ligne = (nom, ...contenu) => {
    const e = creer("div", "ol-fi-ligne");
    const i = creer("span", "ol-fi-signe");
    i.style.setProperty("--ol-i", `url("resource://modern-ribbon/icons/${nom}.svg")`);
    const c = creer("div");
    c.append(...contenu);
    e.append(i, c);
    return e;
  };

  const fermer = () => {
    native()?.open && native().close();
    if (ouverte) {
      const { boite } = ouverte;
      ouverte = null;
      const dedans = boite.contains(doc.activeElement);
      boite.remove();
      dedans && win.currentView?.()?.focus?.();
    }
  };

  const nom = p => p.commonName || cal.email.removeMailTo(p.id ?? "");
  const memePersonne = (a, b) => a?.id && b?.id && a.id.toLowerCase() == b.id.toLowerCase();

  const repondre = (item, reponse) => {
    // Une série : même question que pour la modifier, cette occurrence ou toutes.
    let portee = "this-occurrence";
    if (item.parentItem != item) {
      const [choisi, , suite] = win.promptOccurrenceModification(item, true, "edit");
      if (!choisi || !suite) {
        return;
      }
      portee = choisi == item.parentItem || !choisi.recurrenceId ? "all-occurrences" : portee;
    }
    const cible = creer("span");
    cible.setAttribute("respvalue", reponse);
    cible.setAttribute("scope", portee);
    win.setContextPartstat(cible, [item]);
  };

  const remplir = (boite, item) => {
    const ecrivable = cal.acl.isCalendarWritable(item.calendar);
    const invitation = cal.itip.isInvitation(item);
    const modifiable = ecrivable && cal.acl.userCanModifyItem(item) && !invitation;
    const apres = f => () => {
      fermer();
      f();
    };

    const tete = creer("div", "ol-fi-tete");
    if (modifiable) {
      tete.append(icone("edit_16_regular", t("edit"), apres(() => win.modifyEventWithDialog(item, true))));
    }
    if (ecrivable && cal.acl.userCanDeleteItemsFromCalendar(item.calendar)) {
      tete.append(icone("delete_16_regular", t("delete"), apres(() => win.calendarViewController.deleteOccurrences([item], false, false))));
    }
    tete.append(icone("dismiss_16_regular", t("close"), fermer));

    const corps = creer("div", "ol-fi-corps");
    const annulee = item.status == "CANCELLED";
    corps.append(creer("h2", annulee ? "ol-fi-barre" : "", item.title || t(item.organizer ? "meeting" : "appointment")));
    const quand = [cal.dtz.formatter.formatItemInterval(item)];
    if (item.parentItem != item || item.recurrenceInfo) {
      const { recurrenceRule2String } = ChromeUtils.importESModule("resource:///modules/calendar/calRecurrenceUtils.sys.mjs");
      const serie = item.parentItem;
      const debut = serie.startDate.getInTimezone(cal.dtz.defaultTimezone);
      const fin = serie.endDate.getInTimezone(cal.dtz.defaultTimezone);
      const regle = recurrenceRule2String(serie.recurrenceInfo, debut, fin, debut.isDate);
      quand.push(creer("div", "ol-fi-gris", regle || t("recurring")));
    }
    corps.append(ligne(quand.length > 1 ? "arrow_repeat_all_20_regular" : "clock_20_regular", ...quand));

    const lieu = item.getProperty("LOCATION")?.trim();
    const visio = lienVisio(item);
    if (lieu && lieu != visio) {
      corps.append(ligne("location_20_regular", lieu));
    }
    if (visio && !annulee) {
      const b = bouton(t("joinMeeting"), "ol-fi-plein", () => ChromeUtils.importESModule("resource:///modules/LinkHelper.sys.mjs").openLinkExternally(visio));
      b.title = visio;
      corps.append(ligne("link_16_regular", b));
    }

    const { organizer: organisateur } = item;
    const gens = item.getAttendees({}).filter(p => !memePersonne(p, organisateur));
    if (organisateur && (gens.length || invitation)) {
      corps.append(ligne("person_16_regular", nom(organisateur), creer("span", "ol-fi-gris", ` · ${t("organizer")}`)));
    }
    if (gens.length) {
      const etats = { ACCEPTED: t("accepted"), DECLINED: t("declined"), TENTATIVE: t("tentative"), DELEGATED: t("delegated") };
      const liste = creer("ul", "ol-fi-gens");
      for (const p of gens) {
        const li = creer("li", "", nom(p));
        const point = creer("span", "ol-fi-point");
        point.dataset.reponse = p.participationStatus;
        li.prepend(point);
        li.title = `${cal.email.removeMailTo(p.id)} – ${etats[p.participationStatus] ?? t("noResponse")}`;
        liste.append(li);
      }
      corps.append(ligne("people_16_regular", liste));
    }

    const rappels = item.getAlarms().map(r => texteRappel(r, item, t)).filter(Boolean);
    if (rappels.length) {
      corps.append(ligne("alert_20_regular", ...rappels.map(r => creer("div", "", r))));
    }
    const categories = item.getCategories();
    if (categories.length) {
      const couleurs = new Map(categoriesAgenda(categories).map(c => [c.nom, c.couleur]));
      const pastilles = categories.map(c => {
        const e = creer("span", "ol-fi-categorie", c);
        e.style.setProperty("--ol-c", couleurs.get(c) || "var(--ol-gris)");
        return e;
      });
      corps.append(ligne("tag_16_regular", ...pastilles));
    }
    if (win.cal.manager.getCalendars().length > 1) {
      corps.append(ligne("calendar_ltr_16_regular", item.calendar.name));
    }
    const texte = item.descriptionText?.trim();
    if (texte) {
      corps.append(creer("div", "ol-fi-texte", texte));
    }

    boite.replaceChildren(tete, corps);
    boite.style.setProperty("--ol-teinte", teinteEvenement(item) || item.calendar.getProperty("color") || "");
    boite.setAttribute("aria-label", item.title || t("appointment"));

    const moi = invitation && ecrivable && !annulee ? cal.itip.getInvitedAttendee(item) : null;
    if (moi) {
      const pied = creer("div", "ol-fi-pied");
      for (const [reponse, cle] of [["ACCEPTED", "accept"], ["TENTATIVE", "tentative"], ["DECLINED", "decline"]]) {
        const b = bouton(t(cle), "", apres(() => repondre(item, reponse)));
        b.dataset.reponse = reponse;
        b.setAttribute("aria-pressed", moi.participationStatus == reponse);
        pied.append(b);
      }
      boite.append(pied);
    }
  };

  // À côté de l'évènement : à droite s'il y a la place, sinon à gauche, sinon dessus.
  const placer = (boite, source) => {
    const r = source.getBoundingClientRect();
    const { offsetWidth: l, offsetHeight: h } = boite;
    const [largeur, hauteur] = [win.innerWidth, win.innerHeight];
    const x = r.right + 8 + l <= largeur ? r.right + 8 : r.left - 8 - l >= 0 ? r.left - 8 - l : Math.max(8, (largeur - l) / 2);
    boite.style.left = `${x}px`;
    boite.style.top = `${Math.max(8, Math.min(r.top, hauteur - h - 8))}px`;
  };

  const ouvrir = (source, clavier) => {
    const item = source.mOccurrence;
    fermer();
    if (Services.prefs.getBoolPref("calendar.dialogs.new.enabled", false)) {
      win.openEventDialogForViewing(item, { target: source });
      return;
    }
    const boite = creer("div");
    boite.id = "ol-fiche";
    boite.setAttribute("role", "dialog");
    remplir(boite, item);
    doc.body.append(boite);
    ouverte = { boite, source, item };
    placer(boite, source);
    clavier && boite.querySelector("button")?.focus();
  };

  const dehors = event => {
    if (native()?.open || ouverte) {
      const dedans = [native(), ouverte?.boite].some(b => b?.contains(event.target));
      if (!dedans && !event.target.closest?.("menupopup, panel")) {
        fermer();
      }
    }
  };
  const touche = event => {
    if (event.key == "Escape" && ouverte) {
      event.preventDefault();
      event.stopPropagation();
      fermer();
    } else if (event.key == "Tab" && ouverte && !event.shiftKey && !ouverte.boite.contains(event.target)) {
      event.preventDefault(); // la fiche est en fin de page : Tab y entre directement
      ouverte.boite.querySelector("button")?.focus();
    }
  };
  // L'évènement change ou disparaît pendant que sa fiche est ouverte : elle n'est plus à jour.
  const change = item => ouverte && item?.id == ouverte.item.id && fermer();
  const observateur = {
    QueryInterface: ChromeUtils.generateQI(["calIObserver"]),
    onStartBatch() {},
    onEndBatch() {},
    onLoad() {},
    onAddItem() {},
    onModifyItem: change,
    onDeleteItem: change,
    onError() {},
    onPropertyChanged() {},
    onPropertyDeleting() {},
  };
  cal.manager.addCalendarObserver(observateur);
  win.addEventListener("mousedown", dehors, true);
  win.addEventListener("wheel", dehors, { capture: true, passive: true });
  win.addEventListener("keydown", touche, true);
  win.addEventListener("resize", fermer);
  doc.getElementById("tabmail")?.tabContainer?.addEventListener("TabSelect", fermer);
  annuler.push(() => {
    cal.manager.removeCalendarObserver(observateur);
    win.removeEventListener("mousedown", dehors, true);
    win.removeEventListener("wheel", dehors, { capture: true });
    win.removeEventListener("keydown", touche, true);
    win.removeEventListener("resize", fermer);
    doc.getElementById("tabmail")?.tabContainer?.removeEventListener("TabSelect", fermer);
    fermer();
  });
  return { ouvrir, fermer };
}
