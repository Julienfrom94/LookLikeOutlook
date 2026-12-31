/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Fenêtre d'évènement façon Outlook : onglets Réunion, Assistant Planification et Suivi.
 * Les champs restent ceux de Thunderbird (dates, rappel, catégorie, description) : ils sont déplacés, pas refaits.
 * Les participants passent par window.attendees et window.organizer, comme avec sa propre fenêtre. */

var { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");
var { MailUtils } = ChromeUtils.importESModule("resource:///modules/MailUtils.sys.mjs");
var { CalAttendee } = ChromeUtils.importESModule("resource:///modules/CalAttendee.sys.mjs");

const JOURS_AVANT = 3;
const JOURS_GRILLE = 21;
const HEURE = 3600000;
const PAS = HEURE / 2; // un clic dans la grille tombe sur la demi-heure
const PREF_ZOOM = "extensions.modernribbon.planningZoom";
const ETATS_REPONSE = { ACCEPTED: "accepted", DECLINED: "declined", TENTATIVE: "tentative", DELEGATED: "delegated" };
const ROLES = ["req", "opt", "res"];

function creerEvenement(win, t, { annuler, envelopper }) {
  const doc = win.document;
  const racine = doc.documentElement;
  const { cal } = win;
  const dehors = win.parent;
  const $ = id => doc.getElementById(id);
  const XHTML = "http://www.w3.org/1999/xhtml";
  const creer = (nom, classe, texte) => {
    const e = doc.createElementNS(XHTML, nom);
    if (classe) {
      e.className = classe;
    }
    if (texte !== undefined) {
      e.textContent = texte;
    }
    return e;
  };
  const xul = (nom, attributs = {}) => {
    const e = doc.createXULElement(nom);
    for (const [cle, valeur] of Object.entries(attributs)) {
      e.setAttribute(cle, valeur);
    }
    return e;
  };
  let monte = false;
  let occupations = new Map(); // adresse -> [{ de, a, type, titre }], ou null tant que la réponse n'est pas là
  let origine = null; // premier instant de la grille
  let heurePx = Math.round(75 * Services.prefs.getIntPref(PREF_ZOOM, 100) / 100);
  let demande = 0;

  // -------------------------------------------------------------- Participants

  const adresse = p => cal.email.removeMailTo(p.id ?? "").toLowerCase();
  const nomDe = p => p.commonName || cal.email.removeMailTo(p.id ?? "");
  const estOrganisateur = p => !!win.organizer?.id && adresse(p) == adresse(win.organizer);
  const roleDe = p =>
    ["ROOM", "RESOURCE"].includes(p.userType) || p.role == "NON-PARTICIPANT" ? "res" : p.role == "OPT-PARTICIPANT" ? "opt" : "req";
  const invites = () => (win.attendees ?? []).filter(p => !estOrganisateur(p));
  const fige = () => win.gIsReadOnly || !win.calendarItem;

  /** Donne un rôle à un participant (obligatoire, facultatif, ressource). */
  function classer(p, role) {
    p.role = { req: "REQ-PARTICIPANT", opt: "OPT-PARTICIPANT", res: "NON-PARTICIPANT" }[role];
    if (role == "res") {
      p.userType = "ROOM";
    } else if (["ROOM", "RESOURCE"].includes(p.userType)) {
      p.userType = "INDIVIDUAL";
    }
  }

  /** Remplace les invités. L'organisateur suit la règle de Thunderbird : présent seulement s'il y a des invités. */
  function poserInvites(liste) {
    const deja = (win.attendees ?? []).filter(estOrganisateur);
    if (!liste.length) {
      win.attendees = [];
      win.organizer = null;
    } else {
      if (!win.organizer?.id) {
        const agenda = win.getCurrentCalendar();
        const id = agenda.getProperty("organizerId");
        if (id) {
          const organisateur = new CalAttendee();
          organisateur.id = cal.email.removeMailTo(id);
          organisateur.commonName = agenda.getProperty("organizerCN");
          organisateur.isOrganizer = true;
          win.organizer = organisateur;
          const present = new CalAttendee();
          present.id = organisateur.id;
          present.commonName = organisateur.commonName;
          present.role = "REQ-PARTICIPANT";
          present.participationStatus = "ACCEPTED";
          deja.push(present);
          liste = liste.filter(p => !estOrganisateur(p));
        }
      }
      win.attendees = [...deja, ...liste];
    }
    win.updateAttendeeInterface();
    win.updateAccept();
    actualiser();
  }

  /** Lit « Nom <adresse>, autre@… » ; les listes du carnet d'adresses sont dépliées. Rend [participants, reste illisible]. */
  function lireAdresses(texte, role) {
    const trouves = new Map();
    const refuses = [];
    const ranger = (a, vues) => {
      const liste = MailUtils.findListInAddressBooks(a.name);
      if (liste) {
        if (!vues.has(liste.UID)) {
          vues.add(liste.UID);
          for (const fiche of liste.childCards) {
            ranger({ name: fiche.displayName, email: fiche.primaryEmail }, vues);
          }
        }
      } else if (/^[^\s@]+@[^\s@]+$/.test(a.email ?? "")) {
        trouves.set(a.email.toLowerCase(), a);
      } else {
        refuses.push(a.name || a.email);
      }
    };
    for (const a of MailServices.headerParser.makeFromDisplayAddress(texte.replace(/;/g, ","))) {
      ranger(a, new Set());
    }
    return [
      [...trouves.values()].map(a => {
        const p = new CalAttendee();
        p.id = cal.email.prependMailTo(a.email);
        if (a.name && a.name != a.email) {
          p.commonName = a.name;
        }
        p.userType = "INDIVIDUAL";
        p.participationStatus = "NEEDS-ACTION";
        p.rsvp = "TRUE";
        classer(p, role);
        return p;
      }),
      refuses.filter(Boolean).join(", "),
    ];
  }

  function ajouter(texte, role) {
    const [nouveaux, reste] = lireAdresses(texte, role);
    const liste = invites().map(p => p.clone());
    let change = false;
    for (const p of nouveaux) {
      const connu = liste.find(q => adresse(q) == adresse(p));
      if (win.organizer?.id && adresse(p) == adresse(win.organizer)) {
        continue;
      }
      if (!connu) {
        liste.push(p);
        change = true;
      } else if (roleDe(connu) != role) {
        classer(connu, role);
        change = true;
      }
    }
    if (change) {
      poserInvites(liste);
    }
    return reste;
  }
  const retirer = p => poserInvites(invites().filter(q => adresse(q) != adresse(p)));
  const reclasser = (p, role) =>
    poserInvites(
      invites().map(q => {
        const r = q.clone();
        if (adresse(q) == adresse(p)) {
          classer(r, role);
        }
        return r;
      })
    );

  /** Champ de saisie d'adresses, avec les propositions du carnet d'adresses. */
  const champs = [];
  function champ(role, invite) {
    const e = doc.createElement("input", { is: "autocomplete-input" });
    e.className = "ol-ev-saisie plain";
    for (const [cle, valeur] of Object.entries({
      autocompletesearch: "addrbook ldap",
      autocompletesearchparam: "{}",
      timeout: "200",
      completedefaultindex: "true",
      completeselectedindex: "true",
      minresultsforpopup: "1",
      "disable-on-readonly": "true",
    })) {
      e.setAttribute(cle, valeur);
    }
    if (invite) {
      e.placeholder = invite;
    }
    e.valider = () => {
      const texte = e.value.trim();
      if (!texte) {
        e.removeAttribute("ol-faux");
        return;
      }
      e.value = "";
      const reste = ajouter(texte, role);
      e.value = reste;
      e.toggleAttribute("ol-faux", !!reste);
      e.title = reste ? t("badAddress") : "";
    };
    e.addEventListener("change", () => e.valider());
    e.addEventListener("input", () => e.removeAttribute("ol-faux"));
    e.addEventListener("keydown", event => {
      if (event.key == "Enter" && e.value.trim() && !event.isComposing) {
        // Entrée ne doit pas enregistrer l'évènement ; la proposition choisie est posée avant nous.
        event.preventDefault();
        event.stopPropagation();
        win.setTimeout(() => e.valider(), 0);
      } else if ([",", ";"].includes(event.key) && /@[^\s@]+$/.test(e.value.trim())) {
        event.preventDefault();
        e.valider();
      } else if (event.key == "Backspace" && !e.value) {
        const dernier = invites().filter(p => roleDe(p) == role).at(-1);
        if (dernier) {
          event.preventDefault();
          retirer(dernier);
        }
      }
    });
    champs.push(e);
    return e;
  }

  // Menu d'une personne : le même dans les champs, la grille et le suivi.
  let menuPersonne = null;
  function ouvrirMenu(ancre, p) {
    menuPersonne?.remove();
    menuPersonne = xul("menupopup", { id: "ol-ev-menu" });
    const actuel = roleDe(p);
    if (!estOrganisateur(p) && !fige()) {
      for (const role of ROLES) {
        const m = xul("menuitem", { type: "radio", label: t({ req: "required", opt: "optional", res: "resource" }[role]) });
        m.toggleAttribute("checked", role == actuel);
        m.addEventListener("command", () => reclasser(p, role));
        menuPersonne.append(m);
      }
      menuPersonne.append(xul("menuseparator"));
    }
    const ecrire = xul("menuitem", { label: t("emailPerson", nomDe(p)) });
    ecrire.addEventListener("command", () => win.sendMailToAttendees([p]));
    menuPersonne.append(ecrire);
    if (!estOrganisateur(p) && !fige()) {
      const oter = xul("menuitem", { label: t("remove") });
      oter.addEventListener("command", () => retirer(p));
      menuPersonne.append(oter);
    }
    $("event-dialog-popupset").append(menuPersonne);
    menuPersonne.openPopup(ancre, "after_start", 0, 2);
  }

  /** Étiquette d'une personne : pastille de réponse, nom, croix. */
  function etiquette(p) {
    const e = creer("span", "ol-ev-personne");
    const reponse = estOrganisateur(p) ? "ACCEPTED" : p.participationStatus ?? "NEEDS-ACTION";
    const nom = creer("button", "ol-ev-nom");
    nom.type = "button";
    const pastille = creer("span", "ol-ev-pastille");
    pastille.dataset.reponse = reponse;
    nom.append(pastille, creer("span", "", nomDe(p)));
    nom.title = `${cal.email.removeMailTo(p.id)}\n${t(ETATS_REPONSE[reponse] ?? "noResponse")}`;
    nom.addEventListener("click", () => ouvrirMenu(nom, p));
    e.append(nom);
    if (!estOrganisateur(p) && !fige()) {
      const croix = creer("button", "ol-ev-croix");
      croix.type = "button";
      croix.title = t("remove");
      croix.setAttribute("aria-label", `${t("remove")} : ${nomDe(p)}`);
      croix.addEventListener("click", () => retirer(p));
      e.append(croix);
    }
    return e;
  }

  // -------------------------------------------------------------- Dates

  const debut = () => $("event-starttime").value;
  const fin = () => $("event-endtime").value;
  const entiere = () => $("event-all-day").checked;

  /** Change l'horaire par les champs de Thunderbird, sans passer par un état où la fin précède le début. */
  function poserHoraire(de, a) {
    if (fige()) {
      return;
    }
    const garder = $("keepduration-button").getAttribute("keep");
    $("keepduration-button").setAttribute("keep", "false");
    win.gIgnoreUpdate = true;
    $("event-starttime").value = de;
    win.gIgnoreUpdate = false;
    win.dateTimeControls2State(true);
    win.gIgnoreUpdate = true;
    $("event-endtime").value = a;
    win.gIgnoreUpdate = false;
    win.dateTimeControls2State(false);
    $("keepduration-button").setAttribute("keep", garder);
    placerPlage();
  }

  // -------------------------------------------------------------- Disponibilités

  const jsDate = d => cal.dtz.dateTimeToJsDate(d.getInTimezone(cal.dtz.defaultTimezone));
  const finGrille = () => {
    const f = new win.Date(origine);
    f.setDate(f.getDate() + JOURS_GRILLE);
    return f;
  };
  const versCal = d => cal.dtz.jsDateToDateTime(d, cal.dtz.defaultTimezone);

  /** Nos propres agendas : on y connaît aussi le titre et la disponibilité exacte. */
  async function nosOccupations() {
    const trouves = [];
    const moiMeme = win.calendarItem;
    await Promise.all(
      cal.manager.getCalendars().map(async agenda => {
        if (agenda.getProperty("disabled") || !agenda.getProperty("calendar-main-in-composite")) {
          return;
        }
        try {
          const items = await agenda.getItemsAsArray(
            Ci.calICalendar.ITEM_FILTER_TYPE_EVENT | Ci.calICalendar.ITEM_FILTER_CLASS_OCCURRENCES,
            0,
            versCal(origine),
            versCal(finGrille())
          );
          for (const i of items) {
            const type = disponibilite(i);
            const lui = i.id == moiMeme?.id && (!moiMeme.recurrenceId || !i.recurrenceId || !moiMeme.recurrenceId.compare(i.recurrenceId));
            if (type != "FREE" && !lui && i.status != "CANCELLED") {
              trouves.push({ de: jsDate(i.startDate), a: jsDate(i.endDate), type, titre: i.title });
            }
          }
        } catch (e) {
          console.error("LookLikeOutlook:", e); // un agenda injoignable n'empêche pas les autres
        }
      })
    );
    return trouves;
  }

  function leursOccupations(p) {
    return new Promise(finir => {
      const trouves = [];
      let connu = false;
      const secours = win.setTimeout(() => finir(connu ? trouves : "inconnu"), 20000);
      const { FREE, UNKNOWN, BUSY_TENTATIVE, BUSY_UNAVAILABLE, BUSY_ALL } = Ci.calIFreeBusyInterval;
      cal.freeBusyService.getFreeBusyIntervals(cal.email.prependMailTo(adresse(p)), versCal(origine), versCal(finGrille()), BUSY_ALL, {
        onResult(operation, resultats) {
          for (const r of resultats ?? []) {
            const type = Number(r.freeBusyType);
            if (type == UNKNOWN) {
              continue;
            }
            connu = true;
            if (type != FREE) {
              trouves.push({
                de: jsDate(r.interval.start),
                a: jsDate(r.interval.end),
                type: { [BUSY_TENTATIVE]: "TENTATIVE", [BUSY_UNAVAILABLE]: "OOF" }[type] ?? "BUSY",
              });
            }
          }
          if (!operation?.isPending) {
            win.clearTimeout(secours);
            // Le service ne distingue pas « libre tout du long » de « pas de réponse » : on ne promet rien.
            finir(connu ? trouves : "inconnu");
          }
        },
      });
    });
  }

  const cestMoi = p => {
    const id = win.getCurrentCalendar()?.getProperty("organizerId");
    return !p || (!!id && adresse(p) == cal.email.removeMailTo(id).toLowerCase());
  };
  const cleDe = p => (cestMoi(p) ? "" : adresse(p));

  async function chercher(tout) {
    if (!origine || racine.getAttribute("ol-onglet") != "planning") {
      return;
    }
    const tour = tout ? ++demande : demande;
    if (tout) {
      occupations = new Map();
    }
    const gens = [null, ...invites()];
    await Promise.all(
      gens.map(async p => {
        const cle = cleDe(p);
        if (occupations.has(cle)) {
          return;
        }
        occupations.set(cle, null);
        const r = p && cle ? await leursOccupations(p) : await nosOccupations();
        if (tour == demande && !win.closed) {
          occupations.set(cle, r);
          dessinerBlocs();
        }
      })
    );
  }

  /** Prochain (ou précédent) créneau de même durée, aux heures de travail, où personne n'est pris. */
  function trouverCreneau(sens, obligatoires) {
    const duree = Math.max(fin() - debut(), PAS);
    const [h0, h1] = heuresTravail();
    const gens = [null, ...invites().filter(p => !obligatoires || roleDe(p) == "req")];
    const pris = gens.flatMap(p => {
      const o = occupations.get(cleDe(p));
      return Array.isArray(o) ? o.filter(x => x.type != "WORKINGELSEWHERE") : [];
    });
    const limite = sens > 0 ? finGrille() : Math.max(origine, Date.now());
    let d = Math.floor(debut() / PAS) * PAS + sens * PAS;
    for (; sens > 0 ? d + duree <= limite : d >= limite; d += sens * PAS) {
      const de = new win.Date(d);
      const a = new win.Date(d + duree);
      const minutes = x => x.getHours() * 60 + x.getMinutes();
      const dansLaJournee =
        !jourChome(de) && de.toDateString() == new win.Date(a - 1).toDateString() && minutes(de) >= h0 * 60 && minutes(de) + duree / 60000 <= h1 * 60;
      if (dansLaJournee && !pris.some(x => x.de < a && x.a > de)) {
        poserHoraire(de, a);
        montrerPlage();
        return true;
      }
    }
    dire(t("noSlot"));
    return false;
  }

  const heuresTravail = () => [
    Services.prefs.getIntPref("calendar.view.daystarthour", 8),
    Services.prefs.getIntPref("calendar.view.dayendhour", 17),
  ];
  const JOURS_PREF = ["d0sundaysoff", "d1mondaysoff", "d2tuesdaysoff", "d3wednesdaysoff", "d4thursdaysoff", "d5fridaysoff", "d6saturdaysoff"];
  const jourChome = d => Services.prefs.getBoolPref(`calendar.week.${JOURS_PREF[d.getDay()]}`, [0, 6].includes(d.getDay()));

  // -------------------------------------------------------------- Mise en page

  const deplaces = [];
  /** Déplace un élément de Thunderbird ; il retrouve sa place si l'extension est désactivée. */
  function deplacer(e, ou) {
    if (!e) {
      return null;
    }
    const repere = doc.createComment("");
    e.before(repere);
    ou.append(e);
    deplaces.push([e, repere]);
    return e;
  }

  const boutons = {};
  /** Bouton du ruban : grande icône au-dessus du texte, ou petite ligne. */
  function bouton(id, cle, icone, action, { menu = false, bascule = false, petit = false } = {}) {
    const b = creer("button", petit ? "ol-ev-petit" : "ol-ev-grand");
    b.type = "button";
    b.id = `ol-ev-${id}`;
    b.style.setProperty("--ol-ev-icone", `url("resource://modern-ribbon/icons/${icone}.svg")`);
    const texte = creer("span", "ol-ev-texte", t(cle));
    b.append(creer("span", "ol-ev-icone"), texte);
    if (menu) {
      b.setAttribute("aria-haspopup", "menu");
      texte.append(creer("span", "ol-ev-chevron"));
    }
    if (bascule) {
      b.setAttribute("aria-pressed", "false");
    }
    b.addEventListener("click", () => action(b));
    boutons[id] = b;
    return b;
  }
  function groupe(cle, ...contenu) {
    const g = creer("div", "ol-ev-groupe");
    const dedans = creer("div", "ol-ev-dedans");
    dedans.append(...contenu);
    g.append(dedans, creer("div", "ol-ev-legende", t(cle)));
    g.setAttribute("role", "group");
    g.setAttribute("aria-label", t(cle));
    return g;
  }
  function menuBouton(ancre, lignes) {
    menuPersonne?.remove();
    menuPersonne = xul("menupopup", { id: "ol-ev-menu" });
    for (const l of lignes) {
      if (!l) {
        menuPersonne.append(xul("menuseparator"));
        continue;
      }
      const m = xul("menuitem", { label: l.nom });
      if ("coche" in l) {
        m.setAttribute("type", "checkbox");
        m.toggleAttribute("checked", l.coche);
      }
      m.toggleAttribute("disabled", !!l.inactif);
      m.addEventListener("command", l.action);
      menuPersonne.append(m);
    }
    $("event-dialog-popupset").append(menuPersonne);
    menuPersonne.openPopup(ancre, "after_start", 0, 2);
  }

  const commande = id => dehors.document.getElementById(id);
  const agir = id => {
    const c = commande(id);
    if (c && !c.hasAttribute("disabled")) {
      c.doCommand();
    }
  };
  const changer = config => {
    Object.assign(win.gConfig, config);
    win.updateConfigState(config);
  };

  let haut, onglets, envoi, info, grille, suivi, periode, alerte;
  const rubans = {};
  const zones = { req: null, opt: null };

  function construire() {
    haut = creer("div");
    haut.id = "ol-ev-haut";
    onglets = creer("div");
    onglets.id = "ol-ev-onglets";
    onglets.setAttribute("role", "tablist");
    for (const [id, cle] of [["reunion", "meeting"], ["planning", "scheduling"], ["suivi", "tracking"]]) {
      const b = creer("button", "ol-ev-onglet", t(cle));
      b.type = "button";
      b.id = `ol-ev-o-${id}`;
      b.setAttribute("role", "tab");
      b.addEventListener("click", () => ouvrir(id));
      onglets.append(b);
      rubans[id] = creer("div", "ol-ev-ruban");
      rubans[id].setAttribute("role", "toolbar");
      rubans[id].setAttribute("aria-label", t(cle));
    }
    onglets.addEventListener("keydown", event => {
      const pas = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (pas) {
        const liste = [...onglets.children].filter(o => !o.hidden);
        const suivant = liste[(liste.indexOf(doc.activeElement) + pas + liste.length) % liste.length];
        suivant.focus();
        suivant.click();
      }
    });

    // Ruban Réunion
    const reglages = creer("div", "ol-ev-reglages");
    const regler = (cle, e) => {
      if (e) {
        const l = creer("label", "", t(cle));
        const place = creer("div", "ol-ev-reglage");
        reglages.append(l, place);
        deplacer(e, place);
        l.addEventListener("click", () => place.querySelector("menulist")?.focus());
      }
    };
    regler("showAs", $("ol-dispo"));
    regler("reminder", $("event-grid-alarm-picker-box"));
    regler("category", $("item-categories"));
    rubans.reunion.append(
      groupe(
        "actions",
        bouton("supprimer", "delete", "delete_20_regular", () => agir("cmd_item_delete")),
        bouton("enregistrer", "save", "save_20_regular", () => agir("cmd_save"))
      ),
      groupe(
        "attendees",
        bouton("inviter", "invite", "person_add_20_regular", () => zones.req.champ.focus()),
        bouton("contacter", "contact", "mail_20_regular", b =>
          menuBouton(b, [
            { nom: t("emailAll"), action: () => win.sendMailToAttendees(invites()) },
            { nom: t("emailPending"), action: () => win.sendMailToUndecidedAttendees(invites()) },
          ]), { menu: true }),
        bouton("reponses", "responses", "settings_20_regular", b =>
          menuBouton(b, ["notify-attendees-checkbox", "undisclose-attendees-checkbox", "disallow-counter-checkbox"].map(id => ({
            nom: $(id).label,
            coche: $(id).checked,
            inactif: $(id).disabled,
            action: () => {
              $(id).checked = !$(id).checked;
              if (id == "notify-attendees-checkbox") {
                win.changeUndiscloseCheckboxStatus();
              }
              win.updateParentSaveControls();
            },
          }))), { menu: true })
      ),
      groupe("options", reglages, bouton("periodique", "recurrence", "arrow_repeat_all_20_regular", periodicite)),
      groupe(
        "flags",
        bouton("prive", "private", "lock_closed_20_regular", () => changer({ privacy: win.gConfig.privacy == "PRIVATE" ? "PUBLIC" : "PRIVATE" }), { petit: true, bascule: true }),
        bouton("haute", "highImportance", "important_20_regular", () => changer({ priority: estHaute() ? 0 : 1 }), { petit: true, bascule: true }),
        bouton("faible", "lowImportance", "arrow_down_20_regular", () => changer({ priority: win.gConfig.priority > 5 ? 0 : 9 }), { petit: true, bascule: true })
      ),
      groupe("insert", bouton("joindre", "attach", "attach_20_regular", b => {
        // Le menu des pièces jointes appartient à la fenêtre extérieure, qui y ajoute les services en ligne.
        const menu = commande("button-attach-menupopup") ?? commande("options-attachments-menupopup");
        if (menu?.childElementCount > 1) {
          const r = b.getBoundingClientRect();
          menu.openPopupAtScreen(win.mozInnerScreenX + r.left, win.mozInnerScreenY + r.bottom + 2, false);
        } else {
          win.attachURL();
        }
      }))
    );
    rubans.reunion.querySelector("#ol-ev-prive").parentNode.classList.add("ol-ev-colonne");

    // Ruban Assistant Planification
    let obligatoires = false;
    rubans.planning.append(
      groupe(
        "planning",
        bouton("actualiser", "refreshAvail", "arrow_sync_20_regular", () => chercher(true)),
        bouton("auto", "autoPick", "clock_20_regular", b =>
          menuBouton(b, [
            { nom: t("nextSlot"), action: () => trouverCreneau(1, obligatoires) },
            { nom: t("prevSlot"), action: () => trouverCreneau(-1, obligatoires) },
            null,
            { nom: t("requiredOnly"), coche: obligatoires, action: () => (obligatoires = !obligatoires) },
          ]), { menu: true })
      ),
      groupe(
        "attendees",
        bouton("ajoutgens", "addPeople", "person_add_20_regular", () => grille.querySelector(".ol-ev-saisie").focus()),
        bouton("ajoutsalle", "addRooms", "location_20_regular", () => [...grille.querySelectorAll(".ol-ev-saisie")].at(-1).focus())
      )
    );

    // Ruban Suivi
    rubans.suivi.append(groupe("export", bouton("copier", "copyStatus", "copy_20_regular", copierEtat)));

    haut.append(onglets, ...Object.values(rubans));
    doc.body.prepend(haut);

    // Bandeau d'information, bouton Envoyer
    info = creer("div");
    info.id = "ol-ev-info";
    info.setAttribute("role", "status");
    alerte = creer("div");
    alerte.id = "ol-ev-alerte";
    alerte.setAttribute("role", "status");
    alerte.hidden = true;
    envoi = creer("button");
    envoi.type = "button";
    envoi.id = "ol-ev-envoi";
    envoi.append(creer("span", "ol-ev-icone"), creer("span"));
    envoi.addEventListener("click", () => {
      envoi.focus(); // valide la saisie en cours avant d'enregistrer
      agir("cmd_accept");
    });
    const table = $("event-grid");
    table.before(info, alerte);
    table.prepend(envoi);

    // Obligatoire, Facultatif
    const titre = $("event-grid-title-row");
    let apres = titre;
    for (const [role, cle] of [["req", "required"], ["opt", "optional"]]) {
      const rang = creer("tr", "ol-ev-gens");
      rang.id = `ol-ev-${role}`;
      const th = creer("th");
      const td = creer("td");
      const boite = creer("div", "ol-ev-boite");
      const saisie = champ(role);
      saisie.id = `ol-ev-champ-${role}`;
      const nom = creer("label", "", t(cle));
      nom.htmlFor = saisie.id;
      th.append(nom);
      boite.append(saisie);
      boite.addEventListener("mousedown", event => {
        if (event.target == boite) {
          event.preventDefault();
          saisie.focus();
        }
      });
      td.append(boite);
      rang.append(th, td);
      apres.after(rang);
      apres = rang;
      zones[role] = { boite, champ: saisie, rang };
    }

    // Journée entière et périodicité au bout des lignes de dates
    deplacer($("event-all-day"), $("event-grid-startdate-picker-box"));
    const fuseaux = xul("checkbox", { id: "ol-ev-fuseaux", label: t("timeZones"), "disable-on-readonly": "true" });
    fuseaux.addEventListener("command", () => {
      const c = commande("cmd_timezone");
      c?.doCommand();
      fuseaux.checked = win.gTimezonesEnabled;
    });
    $("event-grid-startdate-picker-box").append(fuseaux);
    periode = creer("button", "ol-ev-lien");
    periode.id = "ol-ev-periode";
    periode.type = "button";
    periode.append(creer("span", "ol-ev-icone"), creer("span"));
    periode.addEventListener("click", periodicite);
    $("event-grid-enddate-picker-box").append(periode);

    for (const [e, nom, cle] of [
      [$("event-grid-startdate-label-box").querySelector(".event-only"), "value", "startTime"],
      [$("event-grid-enddate-label-box").querySelector(".event-only"), "value", "endTime"],
      [$("item-location-label"), "value", "place"],
    ]) {
      const avant = e.getAttribute(nom);
      e.setAttribute(nom, t(cle));
      annuler.push(() => e.setAttribute(nom, avant));
    }

    construireGrille();
    suivi = creer("div");
    suivi.id = "ol-ev-suivi";
    table.after(grille, suivi);
    annuler.push(() => {
      for (const e of [haut, info, alerte, envoi, grille, suivi, periode, fuseaux, zones.req.rang, zones.opt.rang, menuPersonne]) {
        e?.remove();
      }
    });
  }

  const estHaute = () => win.gConfig.priority > 0 && win.gConfig.priority < 5;
  const dire = texte => {
    alerte.textContent = texte;
    alerte.hidden = !texte;
  };

  /** Ouvre la fenêtre de périodicité ; Thunderbird remet le choix d'avant si on l'annule. */
  function periodicite() {
    const menu = $("item-repeat");
    if (menu.disabled || fige()) {
      return;
    }
    // La fenêtre est modale : elle rend ici l'horaire choisi, ou la demande de tout retirer.
    const echange = { debut: debut(), fin: fin(), entiere: entiere(), repete: !!win.recurrenceInfo, t };
    win.olPeriodicite = echange;
    menu.value = "custom";
    win.updateRepeat(null, true);
    delete win.olPeriodicite;
    if (echange.retirer) {
      menu.value = "none";
      win.updateRepeat(null, true);
    } else if (echange.horaire) {
      poserHoraire(...echange.horaire);
    }
    actualiser();
  }

  function ouvrir(id) {
    racine.setAttribute("ol-onglet", id);
    dire("");
    for (const o of onglets.children) {
      const choisi = o.id == `ol-ev-o-${id}`;
      o.setAttribute("aria-selected", choisi);
      o.tabIndex = choisi ? 0 : -1;
    }
    for (const [nom, r] of Object.entries(rubans)) {
      r.hidden = nom != id;
    }
    if (id == "planning") {
      caler();
      dessinerGrille();
      montrerPlage();
      chercher(false);
    } else if (id == "suivi") {
      dessinerSuivi();
    }
  }

  // -------------------------------------------------------------- Assistant de planification

  let defile, colonne, entetes, corps, plage, legende;
  function construireGrille() {
    grille = creer("div");
    grille.id = "ol-ev-planning";
    defile = creer("div", "ol-ev-defile");
    defile.tabIndex = 0;
    defile.setAttribute("aria-label", t("scheduling"));
    entetes = creer("div", "ol-ev-entetes");
    corps = creer("div", "ol-ev-corps");
    plage = creer("div", "ol-ev-plage");
    plage.append(creer("span", "ol-ev-bord ol-ev-bord-de"), creer("span", "ol-ev-bord ol-ev-bord-a"));
    defile.append(entetes, corps);
    legende = creer("div", "ol-ev-legendes");
    for (const [type, cle] of [["BUSY", "busy"], ["TENTATIVE", "tentative"], ["OOF", "away"], ["WORKINGELSEWHERE", "elsewhere"], ["inconnu", "noInfo"], ["repos", "offHours"]]) {
      const l = creer("span", "ol-ev-cle");
      const carre = creer("span", "ol-ev-carre");
      carre.dataset.type = type;
      l.append(carre, creer("span", "", t(cle)));
      legende.append(l);
    }
    const zoom = creer("select", "ol-ev-zoom");
    zoom.setAttribute("aria-label", t("zoom"));
    for (const n of [50, 75, 100, 150, 200]) {
      const o = creer("option", "", `${n} %`);
      o.value = n;
      zoom.append(o);
    }
    zoom.value = Services.prefs.getIntPref(PREF_ZOOM, 100);
    zoom.addEventListener("change", () => {
      Services.prefs.setIntPref(PREF_ZOOM, Number(zoom.value));
      heurePx = Math.round(75 * zoom.value / 100);
      dessinerGrille();
      montrerPlage();
    });
    legende.append(zoom);
    grille.append(defile, legende);
    corps.addEventListener("pointerdown", saisirPlage);
  }

  /** Premier jour affiché : la grille est refaite si l'évènement en sort. */
  function caler() {
    const d = debut();
    if (!origine || d < +origine + 12 * HEURE || fin() > +finGrille() - 24 * HEURE) {
      origine = new win.Date(d);
      origine.setHours(0, 0, 0, 0);
      origine.setDate(origine.getDate() - JOURS_AVANT);
      occupations = new Map();
      demande++;
      return true;
    }
    return false;
  }

  const x = d => Math.round(((d - origine) / HEURE) * heurePx);

  function dessinerGrille() {
    const largeur = x(finGrille());
    grille.style.setProperty("--ol-ev-large", `${largeur}px`);
    grille.style.setProperty("--ol-ev-heure", `${heurePx}px`);
    // Jours et heures
    entetes.replaceChildren(creer("div", "ol-ev-coin"));
    const bande = creer("div", "ol-ev-bande");
    const heure = new Services.intl.DateTimeFormat(undefined, { timeStyle: "short" });
    const jour = new Services.intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const pas = heurePx < 50 ? 2 : 1;
    for (let j = 0; j < JOURS_GRILLE; j++) {
      const d = new win.Date(origine);
      d.setDate(d.getDate() + j);
      const f = new win.Date(d);
      f.setDate(f.getDate() + 1);
      const case_ = creer("div", "ol-ev-jour");
      case_.style.insetInlineStart = `${x(d)}px`;
      case_.style.inlineSize = `${x(f) - x(d)}px`;
      case_.append(creer("span", "ol-ev-date", jour.format(d)));
      for (let h = 0; h < 24; h += pas) {
        const quand = new win.Date(d);
        quand.setHours(h);
        const e = creer("span", "ol-ev-h", heure.format(quand));
        e.style.insetInlineStart = `${x(quand) - x(d)}px`;
        case_.append(e);
      }
      bande.append(case_);
    }
    entetes.append(bande);

    // Lignes. Les champs de saisie sont gardés d'un dessin à l'autre : on peut y enchaîner les noms.
    const actif = doc.activeElement;
    const garde = grille.saisies ?? (grille.saisies = Object.fromEntries(ROLES.map(r => [r, champ(r, t({ req: "addRequired", opt: "addOptional", res: "addResource" }[r]))])));
    corps.replaceChildren(plage);
    const ligne = (classe, contenu, cle) => {
      const l = creer("div", `ol-ev-rang ${classe}`);
      const nom = creer("div", "ol-ev-tete");
      nom.append(contenu);
      const piste = creer("div", "ol-ev-piste");
      if (cle !== undefined) {
        piste.dataset.cle = cle;
      }
      l.append(nom, piste);
      corps.append(l);
      return l;
    };
    ligne("ol-ev-tous", creer("strong", "", t("allAttendees")), "*");
    const moi = (win.attendees ?? []).find(estOrganisateur);
    for (const role of ROLES) {
      ligne("ol-ev-titre", creer("strong", "", t({ req: "requiredAttendee", opt: "optionalAttendee", res: "resourceRoom" }[role])));
      const gens = invites().filter(p => roleDe(p) == role);
      if (role == "req") {
        if (moi) {
          ligne("ol-ev-gens", etiquette(moi), cleDe(moi));
        } else {
          ligne("ol-ev-gens", creer("span", "ol-ev-moi", win.getCurrentCalendar()?.getProperty("organizerCN") || t("you")), "");
        }
      }
      for (const p of gens) {
        ligne("ol-ev-gens", etiquette(p), cleDe(p));
      }
      if (!fige()) {
        ligne("ol-ev-ajout", garde[role]);
      }
    }
    if (actif?.isConnected && doc.activeElement != actif) {
      actif.focus();
    }
    dessinerBlocs();
    placerPlage();
  }

  function bloc(o) {
    const e = creer("div", "ol-ev-bloc");
    e.dataset.type = o.type;
    const de = Math.max(0, x(o.de));
    const a = Math.min(x(o.a), x(finGrille()));
    e.style.insetInlineStart = `${de}px`;
    e.style.inlineSize = `${Math.max(3, a - de)}px`;
    if (o.titre) {
      e.textContent = o.titre;
      e.title = o.titre;
    }
    return e;
  }

  function dessinerBlocs() {
    if (racine.getAttribute("ol-onglet") != "planning") {
      return;
    }
    const [h0, h1] = heuresTravail();
    const repos = [];
    let depuis = new win.Date(origine);
    for (let j = 0; j < JOURS_GRILLE; j++) {
      const d = new win.Date(origine);
      d.setDate(d.getDate() + j);
      if (!jourChome(d)) {
        const ouvre = new win.Date(d);
        ouvre.setHours(h0);
        repos.push({ de: depuis, a: ouvre, type: "repos" });
        depuis = new win.Date(d);
        depuis.setHours(h1);
      }
    }
    repos.push({ de: depuis, a: finGrille(), type: "repos" });
    const tous = [];
    const faites = new Set();
    for (const piste of corps.querySelectorAll(".ol-ev-piste[data-cle]")) {
      const { cle } = piste.dataset;
      if (cle == "*") {
        continue;
      }
      const o = occupations.get(cle);
      piste.parentNode.toggleAttribute("ol-cherche", o === null);
      if (Array.isArray(o)) {
        piste.replaceChildren(...repos.map(bloc), ...o.map(bloc));
        if (!faites.has(cle)) {
          faites.add(cle);
          tous.push(...o.filter(b => b.type != "WORKINGELSEWHERE"));
        }
      } else {
        piste.replaceChildren(...(o == "inconnu" ? [bloc({ de: origine, a: finGrille(), type: "inconnu" })] : []));
      }
      piste.title = o == "inconnu" ? t("noInfoTip") : "";
    }
    // « Tous les participants » : l'état le plus fort gagne, les blocs sont fondus.
    const force = { TENTATIVE: 1, BUSY: 2, OOF: 3 };
    const fusion = [];
    for (const type of Object.keys(force)) {
      let dernier = null;
      for (const b of tous.filter(o => o.type == type).sort((p, q) => p.de - q.de)) {
        if (dernier && b.de <= dernier.a) {
          dernier.a = b.a > dernier.a ? b.a : dernier.a;
        } else {
          fusion.push((dernier = { de: b.de, a: b.a, type }));
        }
      }
    }
    corps.querySelector('[data-cle="*"]').replaceChildren(...fusion.map(bloc));
  }

  function bornes() {
    const a = new win.Date(fin());
    if (entiere()) {
      const d = new win.Date(debut());
      d.setHours(0, 0, 0, 0);
      a.setHours(24, 0, 0, 0);
      return [d, a];
    }
    return [debut(), a];
  }
  function placerPlage(de = bornes()[0], a = bornes()[1]) {
    if (!origine || racine.getAttribute("ol-onglet") != "planning") {
      return;
    }
    plage.style.insetInlineStart = `calc(var(--ol-ev-noms) + ${x(de)}px)`;
    plage.style.inlineSize = `${Math.max(4, x(a) - x(de))}px`;
  }
  function montrerPlage() {
    const [d] = bornes();
    const debutVisible = entiere() ? x(d) : x(d) - 2 * heurePx;
    defile.scrollLeft = Math.max(0, debutVisible);
  }

  /** Clic : déplace la réunion. Glisser : choisit la durée. Un bord bleu se tire. */
  function saisirPlage(event) {
    const cible = event.target;
    if (event.button || fige() || !cible.closest(".ol-ev-piste, .ol-ev-bord")) {
      return;
    }
    event.preventDefault();
    const gauche = () => corps.getBoundingClientRect().left + corps.querySelector(".ol-ev-tete").offsetWidth;
    const pas = entiere() ? 24 * HEURE : PAS;
    const instant = (e, arrondi) => new win.Date(+origine + arrondi(((e.clientX - gauche()) / heurePx) * HEURE / pas) * pas);
    const [de, a] = bornes();
    const duree = a - de;
    const bord = cible.classList.contains("ol-ev-bord-de") ? "de" : cible.classList.contains("ol-ev-bord-a") ? "a" : null;
    const premier = instant(event, Math.floor);
    let nouveau = null;
    let glisse = false;
    const bouger = e => {
      if (!glisse && Math.abs(e.clientX - event.clientX) < 4) {
        return;
      }
      glisse = true;
      if (bord) {
        const ici = instant(e, Math.round);
        nouveau = bord == "de" ? [new win.Date(Math.min(ici, a - pas)), a] : [de, new win.Date(Math.max(ici, +de + pas))];
      } else {
        const ici = instant(e, Math.floor);
        nouveau = ici < premier ? [ici, new win.Date(+premier + pas)] : [premier, new win.Date(+ici + pas)];
      }
      placerPlage(...nouveau);
    };
    const lacher = e => {
      win.removeEventListener("pointermove", bouger);
      win.removeEventListener("pointerup", lacher);
      win.removeEventListener("pointercancel", lacher);
      if (e.type == "pointercancel") {
        placerPlage();
        return;
      }
      if (!glisse && !bord) {
        nouveau = [premier, new win.Date(+premier + Math.max(duree, pas))];
      }
      if (nouveau) {
        if (entiere()) {
          nouveau[1] = new win.Date(nouveau[1] - HEURE); // la fin d'une journée entière est son dernier jour
        }
        poserHoraire(...nouveau);
      }
    };
    win.addEventListener("pointermove", bouger);
    win.addEventListener("pointerup", lacher);
    win.addEventListener("pointercancel", lacher);
  }

  // -------------------------------------------------------------- Suivi

  const lignesSuivi = () => {
    const { organizer } = win;
    const liste = organizer?.id ? [[nomDe(organizer), t("organizer"), t("none"), organizer]] : [];
    for (const p of invites()) {
      liste.push([nomDe(p), t({ req: "requiredAttendee", opt: "optionalAttendee", res: "resourceRoom" }[roleDe(p)]), t(ETATS_REPONSE[p.participationStatus] ?? "none"), p]);
    }
    return liste;
  };
  function dessinerSuivi() {
    const table = creer("table");
    const tete = creer("tr");
    for (const cle of ["personName", "attendance", "response"]) {
      const th = creer("th", "", t(cle));
      th.scope = "col";
      tete.append(th);
    }
    table.append(tete);
    for (const [, presence, reponse, p] of lignesSuivi()) {
      const tr = creer("tr");
      const td = creer("td");
      td.append(etiquette(p));
      tr.append(td, creer("td", "", presence), creer("td", "", reponse));
      table.append(tr);
    }
    if (!fige()) {
      const tr = creer("tr");
      const td = creer("td");
      td.colSpan = 3;
      td.append((suivi.saisie ??= champ("req", t("addName"))));
      tr.append(td);
      table.append(tr);
    }
    const actif = doc.activeElement;
    suivi.replaceChildren(creer("p", "", t(compter().total ? "responsesReceived" : "noResponses")), table);
    if (actif == suivi.saisie) {
      actif.focus();
    }
  }
  function copierEtat() {
    const lignes = [[t("personName"), t("attendance"), t("response")], ...lignesSuivi().map(l => l.slice(0, 3))];
    Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(lignes.map(l => l.join("\t")).join("\n"));
    dire(t("statusCopied"));
  }
  const compter = () => {
    const n = { ACCEPTED: 0, TENTATIVE: 0, DECLINED: 0 };
    for (const p of invites()) {
      if (p.participationStatus in n) {
        n[p.participationStatus]++;
      }
    }
    return { ...n, total: n.ACCEPTED + n.TENTATIVE + n.DECLINED };
  };

  // -------------------------------------------------------------- Tout remettre à jour

  function actualiser() {
    if (!monte) {
      return;
    }
    const gens = invites();
    const reunion = gens.length > 0;
    const nouveau = !win.calendarItem.id;
    racine.toggleAttribute("ol-reunion", reunion);
    onglets.firstChild.textContent = t(reunion ? "meeting" : "appointment");
    onglets.lastChild.hidden = !reunion;
    for (const [role, z] of Object.entries(zones)) {
      // Le champ ne bouge pas : retiré puis remis, il perdrait le curseur au milieu de la saisie.
      z.boite.querySelectorAll(".ol-ev-personne").forEach(e => e.remove());
      z.champ.before(...gens.filter(p => (roleDe(p) == "opt") == (role == "opt")).map(etiquette));
      z.champ.hidden = fige();
    }
    const n = compter();
    info.hidden = !reunion || nouveau;
    info.textContent = n.total ? t("responseCount", n.ACCEPTED, n.TENTATIVE, n.DECLINED) : t("noResponses");

    const prevenir = reunion && win.organizer?.id && $("notify-attendees-checkbox").checked && !$("notify-attendees-checkbox").disabled;
    envoi.toggleAttribute("ol-envoyer", !!prevenir);
    envoi.lastChild.textContent = t(!prevenir ? "saveClose" : nouveau ? "send" : "sendUpdate");
    const accepter = commande("cmd_accept");
    envoi.disabled = fige() || !!accepter?.hasAttribute("disabled");
    boutons.supprimer.disabled = nouveau || !!commande("cmd_item_delete")?.hasAttribute("disabled");
    boutons.enregistrer.disabled = envoi.disabled;
    boutons.contacter.disabled = boutons.reponses.disabled = !reunion;
    for (const id of ["inviter", "joindre", "prive", "haute", "faible", "auto", "ajoutgens", "ajoutsalle"]) {
      boutons[id].disabled = fige();
    }
    boutons.prive.setAttribute("aria-pressed", ["PRIVATE", "CONFIDENTIAL"].includes(win.gConfig.privacy));
    boutons.haute.setAttribute("aria-pressed", estHaute());
    boutons.faible.setAttribute("aria-pressed", win.gConfig.priority > 5);
    $("ol-ev-fuseaux").checked = win.gTimezonesEnabled;

    // Périodicité : la phrase de Thunderbird, ou l'invitation à en créer une
    const repete = win.recurrenceInfo;
    let phrase = "";
    if (repete) {
      try {
        const d = cal.dtz.jsDateToDateTime(debut(), cal.dtz.defaultTimezone);
        const f = cal.dtz.jsDateToDateTime(fin(), cal.dtz.defaultTimezone);
        phrase = win.recurrenceRule2String(repete, d, f, entiere())?.replace(/\n/g, " ") || t("recurring");
      } catch (e) {
        phrase = t("recurring");
      }
    }
    periode.lastChild.textContent = phrase || t("makeRecurring");
    periode.title = phrase;
    periode.disabled = boutons.periodique.disabled = $("item-repeat").disabled || fige();
    boutons.periodique.setAttribute("aria-pressed", !!repete);

    // Un seul agenda : la ligne n'apprend rien
    $("item-calendar").closest("tr").toggleAttribute("ol-seul", $("item-calendar").itemCount < 2);
    racine.toggleAttribute("ol-pieces", $("attachment-link").childElementCount > 0);

    const onglet = racine.getAttribute("ol-onglet");
    if (onglet == "suivi" && !reunion) {
      ouvrir("reunion");
    } else if (onglet == "suivi") {
      dessinerSuivi();
    } else if (onglet == "planning") {
      caler();
      dessinerGrille();
      chercher(false);
    }
  }

  let prevu = 0;
  const bientot = () => {
    prevu ||= win.setTimeout(() => {
      prevu = 0;
      actualiser();
    }, 0);
  };

  function monter() {
    if (monte || !win.calendarItem?.isEvent() || !$("event-grid")) {
      return;
    }
    monte = true;
    racine.setAttribute("ol-evenement", "");
    const fenetre = dehors.document.documentElement;
    if (fenetre.getAttribute("windowtype") == "Calendar:EventDialog") {
      fenetre.setAttribute("ol-evenement", "");
      annuler.push(() => fenetre.removeAttribute("ol-evenement"));
      // Thunderbird retient la taille ; celle d'avant est trop étroite pour le ruban.
      if (dehors.outerWidth < 1060 && dehors.windowState == dehors.STATE_NORMAL) {
        dehors.resizeTo(Math.min(1100, dehors.screen.availWidth), Math.min(Math.max(dehors.outerHeight, 760), dehors.screen.availHeight));
      }
    }
    // Défait en dernier : les éléments déplacés reviennent avant que les nôtres soient ôtés.
    construire();
    annuler.push(() => {
      for (const [e, repere] of deplaces.reverse()) {
        repere.replaceWith(e);
      }
      win.updateCategoryMenulist();
      racine.removeAttribute("ol-evenement");
      racine.removeAttribute("ol-reunion");
      racine.removeAttribute("ol-onglet");
      racine.removeAttribute("ol-pieces");
      win.clearTimeout(prevu);
    });
    const pieces = new win.MutationObserver(bientot);
    pieces.observe($("attachment-link"), { childList: true });
    const commandes = new win.MutationObserver(bientot);
    for (const id of ["cmd_accept", "cmd_item_delete"]) {
      if (commande(id)) {
        commandes.observe(commande(id), { attributes: true, attributeFilter: ["disabled"] });
      }
    }
    annuler.push(() => {
      pieces.disconnect();
      commandes.disconnect();
    });
    win.updateCategoryMenulist(); // le menu perd son texte en changeant de place
    ouvrir("reunion");
    actualiser();
  }

  const valider = () => champs.filter(c => c.isConnected && c.value.trim()).forEach(c => c.valider());
  for (const nom of ["updateConfigState", "updateParentSaveControls", "updateRepeatDetails", "updateDateTime", "updateCalendar", "updateTimezone"]) {
    annuler.push(
      envelopper(win, nom, avant => function (...args) {
        const r = avant.apply(this, args);
        bientot();
        return r;
      })
    );
  }
  annuler.push(
    envelopper(win, "onCommandSave", avant => function (...args) {
      valider();
      return avant.apply(this, args);
    }),
    envelopper(win, "loadDialog", avant => function (...args) {
      const r = avant.apply(this, args);
      monter();
      return r;
    }),
    // « Inviter des participants » (menus, raccourcis) ouvre l'assistant au lieu de la fenêtre de Thunderbird.
    envelopper(win, "editAttendees", avant => function (...args) {
      return monte ? ouvrir("planning") : avant.apply(this, args);
    })
  );
  monter();
}

/** Fenêtre de périodicité : l'heure en haut, le rythme en boutons, « Supprimer la périodicité » en bas. */
function creerPeriodicite(win, { annuler }) {
  const echange = win.opener?.olPeriodicite;
  const doc = win.document;
  const $ = id => doc.getElementById(id);
  if (!echange) {
    return; // une tâche : sa fenêtre reste celle de Thunderbird
  }
  const { t } = echange;
  const creer = (nom, texte) => {
    const e = doc.createElementNS("http://www.w3.org/1999/xhtml", nom);
    if (texte) {
      e.textContent = texte;
    }
    return e;
  };
  doc.documentElement.setAttribute("ol-periodicite", "");
  const titre = doc.title;
  doc.title = t("recurrenceTitle");
  const ajouts = [];

  // Heure du rendez-vous
  if (!echange.entiere) {
    const cadre = creer("fieldset");
    const grille = creer("div");
    grille.id = "ol-pe-heure";
    cadre.append(creer("legend", t("appointmentTime")), grille);
    const MINUTE = 60000;
    const jour = new win.Date(echange.debut);
    jour.setHours(0, 0, 0, 0);
    const minutes = d => d.getHours() * 60 + d.getMinutes();
    let de = minutes(echange.debut);
    let duree = Math.round((echange.fin - echange.debut) / MINUTE);
    const heure = new Services.intl.DateTimeFormat(undefined, { timeStyle: "short" });
    const dire = m => {
      const d = new win.Date(jour);
      d.setHours(0, m);
      return heure.format(d);
    };
    const dureeEnMots = m => {
      const morceaux = [[Math.floor(m / 1440), "day"], [Math.floor((m % 1440) / 60), "hour"], [m % 60, "minute"]].filter(([n]) => n);
      return (morceaux.length ? morceaux : [[0, "minute"]])
        .map(([n, unit]) => new Services.intl.NumberFormat(undefined, { style: "unit", unit, unitDisplay: "long" }).format(n))
        .join(" ");
    };
    const choix = {};
    const remplir = (e, valeurs, actuel, mots) => {
      const liste = [...new Set([...valeurs, actuel])].sort((a, b) => a - b);
      e.replaceChildren(
        ...liste.map(v => {
          const o = creer("option", mots(v));
          o.value = v;
          return o;
        })
      );
      e.value = actuel;
    };
    const tout = () => {
      remplir(choix.start, Array.from({ length: 48 }, (_, i) => i * 30), de, dire);
      remplir(choix.end, Array.from({ length: 48 }, (_, i) => de + i * 30), de + duree, dire);
      remplir(choix.duration, [0, 5, 10, 15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 420, 480, 600, 720, 1440, 2880], duree, dureeEnMots);
    };
    for (const cle of ["start", "end", "duration"]) {
      const nom = creer("label", t(cle));
      choix[cle] = creer("select");
      choix[cle].id = nom.htmlFor = `ol-pe-${cle}`;
      choix[cle].addEventListener("change", () => {
        const v = Number(choix[cle].value);
        if (cle == "start") {
          de = v;
        } else {
          duree = cle == "end" ? v - de : v;
        }
        tout();
      });
      const vide = creer("span");
      grille.append(nom, choix[cle], vide);
    }
    tout();
    $("recurrence-pattern-groupbox").before(cadre);
    ajouts.push(cadre);
    doc.addEventListener("dialogaccept", () => {
      const a = new win.Date(jour);
      a.setHours(0, de);
      const b = new win.Date(+a + duree * MINUTE);
      if (+a != +echange.debut || +b != +echange.fin) {
        echange.horaire = [new win.opener.Date(+a), new win.opener.Date(+b)];
      }
    });
  }

  // Rythme : des boutons à la place du menu, qui reste la référence de Thunderbird
  const types = creer("div");
  types.id = "ol-pe-types";
  types.setAttribute("role", "radiogroup");
  types.setAttribute("aria-label", t("recurrence"));
  const boutons = ["daily", "weekly", "monthly", "yearly"].map((cle, i) => {
    const l = creer("label");
    const r = creer("input");
    r.type = "radio";
    r.name = "ol-pe-type";
    r.addEventListener("change", () => {
      $("period-list").selectedIndex = i;
      win.updateRecurrenceBox();
      win.updateRecurrenceControls();
    });
    l.append(r, creer("span", t(cle)));
    types.append(l);
    return r;
  });
  $("recurrence-pattern-hbox").prepend(types);
  ajouts.push(types);
  for (const [id, cle] of [["recurrence-pattern-caption", "recurrence"], ["recurrence-range-caption", "recurrenceRange"]]) {
    const avant = $(id).textContent;
    $(id).textContent = t(cle);
    annuler.push(() => ($(id).textContent = avant));
  }
  const debut = creer("div");
  debut.id = "ol-pe-debut";
  debut.append(creer("span", t("start")), creer("strong", new Services.intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "numeric", year: "numeric" }).format(echange.debut)));
  $("recurrence-duration").before(debut);
  ajouts.push(debut);

  const suivre = () => boutons.forEach((b, i) => (b.checked = $("period-list").selectedIndex == i));
  // Le <dialog> de Thunderbird et ses boutons n'existent qu'une fois la fenêtre chargée.
  const pret = () => win.setTimeout(() => {
    const dialogue = doc.querySelector("dialog");
    const oter = dialogue.getButton("extra1");
    if (oter) {
      oter.label = t("removeRecurrence");
      oter.hidden = false;
      oter.disabled = !echange.repete;
      oter.addEventListener("command", () => {
        echange.retirer = true;
        dialogue.cancelDialog();
      });
    }
    suivre();
    if (!echange.repete) {
      boutons[1].click(); // Outlook propose « Hebdomadaire » d'office
    }
    win.sizeToContent?.();
  }, 0);
  if (doc.readyState == "complete") {
    pret();
  } else {
    win.addEventListener("load", pret, { once: true });
  }
  annuler.push(() => {
    ajouts.forEach(e => e.remove());
    doc.title = titre;
    doc.documentElement.removeAttribute("ol-periodicite");
  });
}
