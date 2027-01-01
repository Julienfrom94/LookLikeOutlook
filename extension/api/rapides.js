/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Actions rapides : plusieurs gestes en un clic (lu, catégorie, suivi, puis déplacer, copier, archiver ou supprimer). */

/* global MailServices, Services, Ci, ChromeUtils */

var { FolderUtils } = ChromeUtils.importESModule("resource:///modules/FolderUtils.sys.mjs");
var { MailUtils } = ChromeUtils.importESModule("resource:///modules/MailUtils.sys.mjs");
var { MessageArchiver } = ChromeUtils.importESModule("resource:///modules/MessageArchiver.sys.mjs");

var PREF_RAPIDES = "extensions.modernribbon.actionsRapides"; // [{ nom, lu, etiquette, suivi, fin, dossier }]
const FINS = { deplacer: "cmd_moveMessage", copier: "cmd_copyMessage", archiver: "cmd_archive", supprimer: "cmd_delete" };
const SUIVIS_RAPIDES = { jour: () => dansJours(0), demain: () => dansJours(1), semaine: () => vendredi(0), prochaine: () => vendredi(1) };

/**
 * Une fenêtre à nous par-dessus celle de Thunderbird. Les touches simples y restent : sans cela,
 * « a » ou Suppr agirait sur les messages choisis derrière.
 */
function ouvrirDialogue(win, id, titre) {
  const doc = win.document;
  doc.getElementById(id)?.remove();
  const creer = (nom, classe = "", texte = "") => {
    const e = doc.createElementNS("http://www.w3.org/1999/xhtml", nom);
    if (classe) {
      e.className = classe;
    }
    if (texte) {
      e.textContent = texte;
    }
    if (nom == "button") {
      e.type = "button";
    }
    return e;
  };
  const d = creer("dialog", "ol-dialogue");
  d.id = id;
  const h = creer("h2", "", titre);
  h.id = `${id}-titre`;
  d.setAttribute("aria-labelledby", h.id);
  d.append(h);
  d.addEventListener("keydown", event => {
    const ecrit = event.target.matches("input:not([type=checkbox], [type=radio])");
    if (!ecrit && !event.ctrlKey && !event.metaKey && ((event.key.length == 1 && event.key != " ") || ["Delete", "Backspace"].includes(event.key))) {
      event.preventDefault();
    }
  });
  d.addEventListener("close", () => d.remove());
  doc.body.append(d);
  return { d, creer };
}

const lireRapides = () => {
  try {
    const liste = JSON.parse(Services.prefs.getStringPref(PREF_RAPIDES, "[]"));
    return Array.isArray(liste) ? liste.filter(a => a?.nom) : [];
  } catch (e) {
    return [];
  }
};
const ecrireRapides = liste => Services.prefs.setStringPref(PREF_RAPIDES, JSON.stringify(liste));
const versDossier = a => a.fin == "deplacer" || a.fin == "copier";
/** Un dossier supprimé ou renommé rend l'action inutilisable : mieux vaut ne rien faire qu'en faire la moitié. */
const rapidePossible = a => !versDossier(a) || !!MailUtils.getExistingFolder(a.dossier);

/** « choisis » : les messages choisis ; « lancer » : exécute une commande de Thunderbird sur eux. */
async function faireRapide(a, choisis, lancer) {
  const messages = choisis();
  const dossier = versDossier(a) ? MailUtils.getExistingFolder(a.dossier) : null;
  if (!messages.length || (versDossier(a) && !dossier)) {
    return;
  }
  const cle = m => `${m.folder?.URI}#${m.messageKey}`;
  const avant = messages.map(cle).sort().join();
  const parDossier = f => Map.groupBy(messages, m => m.folder).forEach((lot, d) => d && f(d, lot));
  a.lu && parDossier((d, lot) => d.markMessagesRead(lot, a.lu == "lu"));
  a.etiquette && parDossier((d, lot) => d.addKeywordsToMessages(lot, a.etiquette));
  if (a.suivi == "fait") {
    await terminerSuivi(messages);
  } else if (a.suivi) {
    await suivre(messages, SUIVIS_RAPIDES[a.suivi]?.() ?? null);
  }
  if (!FINS[a.fin]) {
    return;
  }
  // La commande de Thunderbird choisit ensuite le message suivant. Mais elle vise ce qui est choisi maintenant :
  // si la personne a cliqué ailleurs pendant que l'agenda s'enregistrait, on vise nous-mêmes les bons messages.
  if (choisis().map(cle).sort().join() == avant) {
    lancer(FINS[a.fin], dossier ?? undefined);
  } else if (a.fin == "archiver") {
    new MessageArchiver().archiveMessages(messages);
  } else if (a.fin == "supprimer") {
    parDossier((d, lot) => d.deleteMessages(lot, null, false, false, null, true));
  } else {
    parDossier((d, lot) => d != dossier && MailServices.copy.copyMessages(d, lot, dossier, a.fin == "deplacer", null, true, true));
  }
}

/** Les lignes du menu « Actions rapides », pour le clic droit et le ruban. */
function lignesRapides(win, t, choisis, lancer) {
  const { element, trait } = outilsMenu(win.document);
  const liste = lireRapides();
  const lignes = liste.map(a => {
    const e = element(a.nom, "flash_16_regular", "var(--ol-ambre)", () => faireRapide(a, choisis, lancer).catch(console.error));
    e.disabled = !choisis().length || !rapidePossible(a);
    rapidePossible(a) || e.setAttribute("tooltiptext", t("qsMissing"));
    return e;
  });
  const fenetre = () => principale() ?? win.top;
  const gerer = element(t("qsManage"), "settings_16_regular", null, () => gererRapides(fenetre(), t));
  gerer.disabled = !liste.length;
  return [...lignes, ...(lignes.length ? [trait()] : []), element(t("qsNew"), "add_16_regular", null, () => editerRapide(fenetre(), t, -1)), gerer];
}

/** Créer (« rang » -1) ou modifier une action. */
function editerRapide(win, t, rang, suite) {
  const { d, creer } = ouvrirDialogue(win, "ol-rapide", t("quickSteps"));
  win.focus();
  const a = lireRapides()[rang] ?? {};
  const champ = (cle, e) => {
    const l = creer("label", "ol-d-champ");
    l.append(creer("span", "", t(cle)), e);
    return l;
  };
  const liste = (valeur, options) => {
    const s = creer("select");
    for (const [v, texte] of options) {
      const o = creer("option", "", texte);
      o.value = v;
      s.append(o);
    }
    s.value = valeur ?? "";
    s.selectedIndex < 0 && (s.selectedIndex = 0);
    return s;
  };
  const nom = creer("input");
  nom.type = "text";
  nom.maxLength = 60;
  nom.value = a.nom ?? "";
  const rien = ["", t("qsKeep")];
  const lu = liste(a.lu, [rien, ["lu", t("markAsRead")], ["nonlu", t("markAsUnread")]]);
  const etiquette = liste(a.etiquette, [rien, ...MailServices.tags.getAllTags().map(x => [x.key, x.tag])]);
  const suivi = liste(a.suivi, [rien, ["jour", t("today")], ["demain", t("tomorrow")], ["semaine", t("thisWeek")], ["prochaine", t("nextWeek")], ["sans", t("noDate")], ["fait", t("markComplete")]]);
  const fin = liste(a.fin, [["", t("qsStay")], ["deplacer", t("qsMoveTo")], ["copier", t("qsCopyTo")], ["archiver", t("archive")], ["supprimer", t("delete")]]);
  const dossier = creer("select");
  for (const { incomingServer } of MailServices.accounts.accounts) {
    const g = creer("optgroup");
    g.label = incomingServer?.prettyName ?? "";
    const ajouter = (parent, rangee) => {
      for (const f of [...parent.subFolders].sort(FolderUtils.compareFolders)) {
        if (f.canFileMessages && !f.getFlag(Ci.nsMsgFolderFlags.Virtual)) {
          const o = creer("option", "", "\u2003".repeat(rangee) + f.localizedName);
          o.value = f.URI;
          g.append(o);
        }
        ajouter(f, rangee + 1);
      }
    };
    incomingServer && ajouter(incomingServer.rootFolder, 0);
    g.childElementCount && dossier.append(g);
  }
  dossier.value = a.dossier ?? "";
  const ligneDossier = champ("qsFolder", dossier);
  const bas = creer("div", "ol-d-bas");
  const ok = creer("button", "ol-d-ok", t("qsSave"));
  const non = creer("button", "", t("cancel"));
  bas.append(ok, non);
  /** Un nom proposé d'après ce que fait l'action, tant que la personne n'en écrit pas. */
  const proposer = () => {
    const texte = s => s.selectedOptions[0]?.textContent.trim() ?? "";
    const dernier = versDossier({ fin: fin.value }) ? texte(dossier) : fin.value && texte(fin);
    return [lu.value && texte(lu), etiquette.value && texte(etiquette), suivi.value && texte(suivi), dernier].filter(Boolean).join(" + ").slice(0, 60);
  };
  const maj = () => {
    ligneDossier.hidden = !versDossier({ fin: fin.value });
    nom.placeholder = proposer();
    ok.disabled = !(lu.value || etiquette.value || suivi.value || fin.value) || (!ligneDossier.hidden && !dossier.value);
  };
  [lu, etiquette, suivi, fin, dossier].forEach(x => x.addEventListener("change", maj));
  const fermer = () => {
    d.close();
    suite?.();
  };
  const enregistrer = () => {
    if (ok.disabled) {
      return;
    }
    const neuve = { nom: nom.value.trim() || nom.placeholder, lu: lu.value, etiquette: etiquette.value, suivi: suivi.value, fin: fin.value, dossier: ligneDossier.hidden ? "" : dossier.value };
    const toutes = lireRapides();
    toutes[rang] ? (toutes[rang] = neuve) : toutes.push(neuve);
    ecrireRapides(toutes);
    fermer();
  };
  ok.addEventListener("click", enregistrer);
  non.addEventListener("click", fermer);
  nom.addEventListener("keydown", event => event.key == "Enter" && !event.isComposing && enregistrer());
  d.addEventListener("cancel", event => {
    event.preventDefault();
    fermer();
  });
  d.append(creer("p", "ol-d-note", t("qsIntro")), champ("qsName", nom), champ("qsRead", lu), champ("category", etiquette), champ("followUp", suivi), champ("qsThen", fin), ligneDossier, bas);
  maj();
  d.showModal();
  nom.focus();
}

function gererRapides(win, t) {
  const { d, creer } = ouvrirDialogue(win, "ol-rapides", t("quickSteps"));
  const revenir = () => gererRapides(win, t);
  const zone = creer("div", "ol-d-liste");
  const icone16 = (image, titre, agir) => {
    const b = creer("button", "ol-d-icone");
    b.style.setProperty("--ol-i", `url("resource://modern-ribbon/icons/${image}_16_regular.svg")`);
    b.title = titre;
    b.setAttribute("aria-label", titre);
    b.addEventListener("click", agir);
    return b;
  };
  const remplir = () => {
    const liste = lireRapides();
    const changer = f => () => {
      f(liste);
      ecrireRapides(liste);
      remplir();
      (zone.querySelector("button:not(:disabled)") ?? neuve).focus();
    };
    zone.replaceChildren(...liste.map((a, i) => {
      const ligne = creer("div", "ol-d-ligne");
      const nom = creer("span", "", a.nom);
      if (!rapidePossible(a)) {
        nom.classList.add("ol-d-faux");
        nom.title = t("qsMissing");
      }
      const monter = icone16("arrow_up", `${t("qsUp")} : ${a.nom}`, changer(l => l.splice(i - 1, 2, l[i], l[i - 1])));
      monter.disabled = !i;
      ligne.append(nom, monter, icone16("edit", `${t("qsEdit")} : ${a.nom}`, () => {
        d.close();
        editerRapide(win, t, i, revenir);
      }), icone16("delete", `${t("delete")} : ${a.nom}`, changer(l => l.splice(i, 1))));
      return ligne;
    }));
    liste.length || zone.append(creer("p", "ol-d-note", t("qsEmpty")));
  };
  const bas = creer("div", "ol-d-bas");
  const neuve = creer("button", "", t("qsNew"));
  neuve.addEventListener("click", () => {
    d.close();
    editerRapide(win, t, -1, revenir);
  });
  const fermer = creer("button", "ol-d-ok", t("qsClose"));
  fermer.addEventListener("click", () => d.close());
  bas.append(neuve, fermer);
  remplir();
  d.append(zone, bas);
  d.showModal();
  fermer.focus();
}
