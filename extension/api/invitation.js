/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Invitations, réponses et annulations reçues par courrier : une carte à la place du cadre de Thunderbird.
 * Les boutons (Accepter, Mettre à jour…) restent les siens, dans la barre au-dessus. */

/* global Ci, Services */

function creerInvitation(win, t, { annuler, envelopper }) {
  const barre = win.calImipBar;
  const doc = win.document;
  const ancre = doc.getElementById("imip-bar");
  if (!barre || !ancre) {
    return;
  }
  const { cal } = ChromeUtils.importESModule("resource:///modules/calendar/calUtils.sys.mjs");
  const { recurrenceRule2String } = ChromeUtils.importESModule("resource:///modules/calendar/calRecurrenceUtils.sys.mjs");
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
  const carte = creer("section");
  carte.id = "ol-invitation";
  carte.hidden = true;
  ancre.after(carte);

  // Le cadre d'origine reste dans le mail : il sert à l'impression.
  const CACHE = "data:text/css,@media screen { %23imipHTMLDetails { display: none !important } }";
  const messages = new Set();
  const cacherOrigine = () => {
    const page = doc.getElementById("messagepane").contentWindow;
    if (page?.document.getElementById("imipHTMLDetails") && !messages.has(page.document)) {
      messages.clear();
      messages.add(page.document);
      page.windowUtils.loadSheetUsingURIString(CACHE, page.windowUtils.AUTHOR_SHEET);
    }
  };

  const nom = p => p.commonName || cal.email.removeMailTo(p.id ?? "");
  const ouvrir = adresse => ChromeUtils.importESModule("resource:///modules/LinkHelper.sys.mjs").openLinkExternally(adresse);
  const ligne = (icone, ...contenu) => {
    const e = creer("div", "ol-inv-ligne");
    const i = creer("span", "ol-inv-icone");
    i.style.setProperty("--ol-i", `url("resource://modern-ribbon/icons/${icone}.svg")`);
    const c = creer("div");
    c.append(...contenu);
    e.append(i, c);
    return e;
  };

  /** [genre, phrase, icône] du bandeau, ou null. */
  const reponse = (itip, evenement, de) => {
    const qui = de ? nom(de) : cal.email.removeMailTo(itip.sender ?? "");
    switch (itip.receivedMethod) {
      case "REPLY":
        return {
          ACCEPTED: ["oui", t("invAccepted", qui), "checkmark_16_filled"],
          TENTATIVE: ["peutetre", t("invTentative", qui), "question_circle_16_regular"],
          DECLINED: ["non", t("invDeclined", qui), "dismiss_16_regular"],
          DELEGATED: ["peutetre", t("invDelegated", qui), "arrow_forward_16_regular"],
        }[de?.participationStatus] ?? null;
      case "COUNTER":
        return ["peutetre", t("invCounter", qui), "clock_20_regular"];
      case "DECLINECOUNTER":
        return ["non", t("invCounterRefused", evenement.organizer ? nom(evenement.organizer) : qui), "dismiss_16_regular"];
      case "CANCEL":
        return ["non", t("invCancelled"), "dismiss_16_regular"];
      case "REQUEST":
        return evenement.organizer ? ["neutre", t("invRequest", nom(evenement.organizer)), "mail_16_regular"] : null;
    }
    return null;
  };

  const quand = e => {
    const zone = cal.dtz.defaultTimezone;
    if (e.recurrenceInfo) {
      const debut = e.startDate.getInTimezone(zone);
      const phrase = recurrenceRule2String(e.recurrenceInfo, debut, e.endDate?.getInTimezone(zone) ?? debut, debut.isDate);
      if (phrase) {
        return phrase.replace(/\n/g, " ");
      }
    }
    return cal.dtz.formatter.formatItemInterval(e);
  };

  const dessiner = (itip, trouves = []) => {
    const recu = itip?.getItemList()[0];
    if (!recu?.isEvent() || !recu.startDate) {
      return effacer();
    }
    const methode = itip.receivedMethod;
    const de = cal.itip.getAttendeesBySender(recu.getAttendees(), itip.sender)[0];
    // Une réponse peut porter le titre et les détails réécrits par l'autre logiciel : l'évènement de l'agenda fait foi.
    let ref = recu;
    if (methode == "REPLY" && trouves[0]) {
      ref = (recu.recurrenceId && trouves[0].parentItem.recurrenceInfo?.getOccurrenceFor(recu.recurrenceId)) || trouves[0];
    }
    cacherOrigine();

    const pieces = [];
    const b = reponse(itip, recu, de);
    if (b) {
      const bandeau = creer("div", `ol-inv-reponse ${b[0]}`);
      const i = creer("span", "ol-inv-icone");
      i.style.setProperty("--ol-i", `url("resource://modern-ribbon/icons/${b[2]}.svg")`);
      bandeau.append(i, creer("span", "", b[1]));
      pieces.push(bandeau);
    }
    const mot = recu.getProperty("COMMENT")?.trim();
    if (mot) {
      pieces.push(creer("blockquote", "ol-inv-mot", mot));
    }

    const corps = creer("div", "ol-inv-corps");
    const jour = cal.dtz.dateTimeToJsDate(ref.startDate.getInTimezone(cal.dtz.defaultTimezone));
    const date = creer("div", "ol-inv-date");
    date.setAttribute("aria-hidden", "true");
    date.append(
      creer("span", "", new Services.intl.DateTimeFormat(undefined, { month: "short" }).format(jour)),
      creer("strong", "", String(jour.getDate())),
      creer("span", "", new Services.intl.DateTimeFormat(undefined, { weekday: "short" }).format(jour))
    );
    const infos = creer("div", "ol-inv-infos");
    const titre = creer("h2", methode == "CANCEL" ? "ol-inv-barre" : "", ref.title || t("meeting"));
    infos.append(titre);
    if (methode == "COUNTER" && trouves[0]) {
      const avant = creer("span", "ol-inv-barre", quand(trouves[0]));
      infos.append(ligne("clock_20_regular", creer("strong", "", quand(recu)), " ", avant));
    } else {
      infos.append(ligne(ref.recurrenceInfo ? "arrow_repeat_all_20_regular" : "clock_20_regular", quand(ref)));
    }

    const lieu = ref.getProperty("LOCATION")?.trim();
    const visio = lienVisio(ref);
    if (lieu && lieu != visio) {
      infos.append(ligne("location_20_regular", lieu));
    }
    if (visio && methode != "CANCEL") {
      const a = creer("button", "ol-inv-lien", t("joinMeeting"));
      a.type = "button";
      a.title = visio;
      a.addEventListener("click", () => ouvrir(visio));
      infos.append(ligne("link_16_regular", a));
    }

    const etats = { ACCEPTED: t("accepted"), DECLINED: t("declined"), TENTATIVE: t("tentative"), DELEGATED: t("delegated") };
    const organisateur = ref.organizer;
    if (organisateur) {
      infos.append(ligne("person_16_regular", nom(organisateur), creer("span", "ol-inv-gris", ` · ${t("organizer")}`)));
    }
    const gens = ref.getAttendees().filter(p => p.id?.toLowerCase() != organisateur?.id?.toLowerCase());
    if (gens.length) {
      const noms = creer("ul", "ol-inv-gens");
      for (const p of gens) {
        // La réponse qu'on lit est plus récente que l'agenda tant qu'il n'est pas mis à jour.
        const etat = methode == "REPLY" && p.id.toLowerCase() == de?.id.toLowerCase() ? de.participationStatus : p.participationStatus;
        const li = creer("li");
        const pastille = creer("span", "ol-inv-pastille");
        pastille.dataset.reponse = etat;
        li.append(pastille, nom(p));
        li.title = `${cal.email.removeMailTo(p.id)} – ${etats[etat] ?? t("noResponse")}`;
        if (etats[etat]) {
          li.append(creer("span", "ol-inv-gris", ` · ${etats[etat]}`));
        }
        noms.append(li);
      }
      infos.append(ligne("people_16_regular", noms));
    }
    corps.append(date, infos);
    pieces.push(corps);
    carte.setAttribute("aria-label", ref.title || t("meeting"));
    carte.replaceChildren(...pieces);
    carte.hidden = false;
  };
  const effacer = () => {
    carte.hidden = true;
    carte.replaceChildren();
  };
  // Une invitation mal formée ne doit pas empêcher Thunderbird d'afficher la sienne.
  const tenter = (...args) => {
    try {
      dessiner(...args);
    } catch (e) {
      console.error("LookLikeOutlook:", e);
      effacer();
    }
  };

  annuler.push(
    envelopper(barre, "showImipBar", avant => function (itip, methode) {
      const r = avant.call(this, itip, methode);
      tenter(itip, barre.foundItems && barre.itipItem == itip ? barre.foundItems : []);
      return r;
    }),
    envelopper(barre, "setupOptions", avant => function (itip, rc, action, trouves) {
      const r = avant.call(this, itip, rc, action, trouves);
      if (itip === barre.loadingItipItem) {
        tenter(itip, trouves ?? []);
      }
      return r;
    }),
    envelopper(barre, "resetBar", avant => function (...args) {
      effacer();
      return avant.apply(this, args);
    }),
    () => {
      carte.remove();
      const page = doc.getElementById("messagepane")?.contentWindow;
      if (page && messages.has(page.document)) {
        page.windowUtils.removeSheetUsingURIString(CACHE, page.windowUtils.AUTHOR_SHEET);
      }
    }
  );
  if (barre.loadingItipItem ?? barre.itipItem) {
    tenter(barre.loadingItipItem ?? barre.itipItem, barre.foundItems ?? []);
  }
}
