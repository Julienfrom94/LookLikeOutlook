/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* La recherche du bandeau : elle lit les en-têtes de tous les dossiers, affiche les résultats à la place de la liste
 * et dit en clair ce qui a été cherché. La langue (« de:julien à:marie ») est dans requete.js.
 *
 * L'index de Thunderbird mélange À, Cc et Cci, ne trouve que des débuts de mots et s'arrête à 1000 résultats :
 * il ne sert ici que pour ce que les en-têtes ne contiennent pas, le texte des messages et le nom des pièces jointes. */

/* global Services, ChromeUtils, Ci, lireRequete, criteres, sansCritere, ecrireRequete, requeteAvancee, roleDossier, plier, conditions, champVise,
 * changerConditions, ecrireValeur, lireJour, ecrireJour, MOTS */

var { MailServices } = ChromeUtils.importESModule("resource:///modules/MailServices.sys.mjs");
var { MailUtils } = ChromeUtils.importESModule("resource:///modules/MailUtils.sys.mjs");
var { DBViewWrapper } = ChromeUtils.importESModule("resource:///modules/DBViewWrapper.sys.mjs");
var { GlodaSyntheticView } = ChromeUtils.importESModule("resource:///modules/gloda/GlodaSyntheticView.sys.mjs");
var { GlodaDatastore } = ChromeUtils.importESModule("resource:///modules/gloda/GlodaDatastore.sys.mjs");

const DRAPEAUX = Ci.nsMsgFolderFlags;
const MARQUES = Ci.nsMsgMessageFlags;
const PRIORITES = Ci.nsMsgPriority;
const ASIE = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
const TRANCHE = 16; // ms de travail d'affilée, puis on rend la main

// ---------------------------------------------------------------- Lecture d'un message

const decoder = texte => (texte.includes("=?") ? MailServices.mimeConverter.decodeMimeHeader(texte, null, false, true) : texte);
const LIRE = {
  de: m => m.mime2DecodedAuthor,
  a: m => m.mime2DecodedRecipients,
  cc: m => decoder(m.ccList),
  cci: m => decoder(m.bccList),
  objet: m => m.mime2DecodedSubject,
};
const PARTICIPANTS = ["de", "a", "cc", "cci"];

/** Un message, dont chaque en-tête n'est lu et mis à plat qu'une fois. */
class Lu {
  constructor(message) {
    this.message = message;
    this.textes = {};
  }
  lire(champ) {
    return (this.textes[champ] ??= plier(LIRE[champ](this.message) ?? ""));
  }
}

const adressesDe = texte => texte.match(/[^\s<>,;:"]+@[^\s<>,;:"]+/g) ?? [];

const mesAdresses = () => new Set(MailServices.accounts.allIdentities.map(i => plier(i.email ?? "")).filter(Boolean));

/** Les adresses dont le nom, dans le carnet d'adresses, contient le texte : c'est ce nom que la liste affiche. */
function adressesDuCarnet(contient) {
  const sortie = new Set();
  for (const carnet of MailServices.ab.directories) {
    try {
      for (const fiche of carnet.childCards) {
        if (!fiche.isMailList && contient(plier(fiche.displayName))) {
          fiche.emailAddresses.forEach(a => sortie.add(plier(a)));
        }
      }
    } catch (e) {
      // Carnet illisible ou distant : les noms écrits dans les messages suffisent.
    }
  }
  return sortie;
}

/** Cherche dans l'index ; renvoie les Message-ID. */
function lireIndex(colonne, { pli, exact }) {
  const mot = pli.replaceAll('"', " ").trim();
  if (!/[\p{L}\p{N}]/u.test(mot) || (mot.length < 3 && !ASIE.test(mot))) {
    return new Set();
  }
  let expression = `"${mot}"`;
  if (ASIE.test(mot) && mot.length == 1) {
    expression = `${mot}*`;
  } else if (!exact && /^\p{L}+$/u.test(mot) && !ASIE.test(mot)) {
    expression += ` OR ${mot}*`; // « factu » trouve « facture »
  }
  return new Promise(suite => {
    const trouves = new Set();
    try {
      const demande = GlodaDatastore.asyncConnection.createAsyncStatement(
        `SELECT messages.headerMessageID FROM messagesText JOIN messages ON messages.id = messagesText.docid WHERE ${colonne} MATCH ?1`
      );
      demande.bindByIndex(0, expression);
      demande.executeAsync({
        handleResult(lot) {
          for (let ligne; (ligne = lot.getNextRow()); ) {
            trouves.add(ligne.getString(0));
          }
        },
        handleError: e => console.error("LookLikeOutlook:", e.message),
        handleCompletion: () => suite(trouves),
      });
      demande.finalize();
    } catch (e) {
      console.error("LookLikeOutlook:", e);
      suite(trouves);
    }
  });
}

// ---------------------------------------------------------------- Critères

/** « contient », ou pour une expression entre guillemets, « contient le mot entier ». */
function comparer({ pli, exact }) {
  if (!exact || ASIE.test(pli)) {
    return texte => texte.includes(pli);
  }
  const mot = new RegExp(`(?<![\\p{L}\\p{N}])${pli.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u");
  return texte => mot.test(texte);
}

const ETATS_LUS = {
  nonlu: m => !m.isRead,
  lu: m => m.isRead,
  suivi: m => m.isFlagged,
  repondu: m => !!(m.flags & MARQUES.Replied),
  transfere: m => !!(m.flags & MARQUES.Forwarded),
  pj: m => !!(m.flags & MARQUES.Attachment),
  haute: m => m.priority >= PRIORITES.high,
  basse: m => m.priority == PRIORITES.low || m.priority == PRIORITES.lowest,
  normale: m => m.priority < PRIORITES.lowest || m.priority == PRIORITES.normal,
};

const cheminDe = dossier => (dossier.isServer ? "" : `${cheminDe(dossier.parent)}/${plier(dossier.localizedName)}`);

/** Le dossier répond-il à « dans:… » ou « compte:… » ? Indéfini pour les autres critères. */
function selonDossier(f, dossier) {
  if (f.champ == "dossier") {
    if (f.rempli) {
      return true;
    }
    const contient = comparer(f);
    const role = !f.exact && roleDossier(f.valeur);
    return role
      ? dossier.isSpecialFolder(DRAPEAUX[role], role != "Inbox") || contient(plier(dossier.localizedName))
      : contient(cheminDe(dossier));
  }
  if (f.champ == "compte") {
    const serveur = dossier.server;
    const identites = MailServices.accounts.getIdentitiesForServer(serveur).map(i => i.email);
    const contient = comparer(f);
    return !!f.rempli || [serveur.prettyName, serveur.username, serveur.hostName, ...identites].some(x => contient(plier(x ?? "")));
  }
  return undefined;
}

/** L'arbre réduit à ce qui dépend encore du message, dans ce dossier : vrai, faux, ou un arbre plus court. */
function reduire(nœud, dossier) {
  if (nœud.non) {
    const x = reduire(nœud.non, dossier);
    return typeof x == "boolean" ? !x : { non: x };
  }
  const cle = nœud.et ? "et" : nœud.ou ? "ou" : null;
  if (!cle) {
    return selonDossier(nœud, dossier) ?? nœud;
  }
  const decisif = cle == "ou";
  const reste = nœud[cle].map(x => reduire(x, dossier)).filter(x => x !== !decisif);
  return reste.includes(decisif) ? decisif : reste.length ? { [cle]: reste } : !decisif;
}

/** Prépare un critère : le coût (les plus rapides passent d'abord) et la fonction qui juge un message. */
async function preparerCritere(f) {
  const autre = {
    date: () => {
      const [debut, fin] = [f.debut ? f.debut.getTime() * 1000 : -Infinity, f.fin ? f.fin.getTime() * 1000 : Infinity];
      return [0, m => m.message.date >= debut && m.message.date < fin];
    },
    taille: () => [0, m => (f.min != null ? m.message.messageSize >= f.min : m.message.messageSize < f.max)],
    est: () => {
      if (f.etat != "etiquete") {
        return [0, m => ETATS_LUS[f.etat](m.message)];
      }
      const cles = new Set(MailServices.tags.getAllTags().map(x => x.key));
      return [1, m => m.message.getStringProperty("keywords").split(" ").some(k => cles.has(k))];
    },
    etiquette: () => {
      const contient = comparer(f);
      const cles = new Set(MailServices.tags.getAllTags().filter(x => contient(plier(x.tag))).map(x => x.key));
      return [1, m => cles.size > 0 && m.message.getStringProperty("keywords").split(" ").some(k => cles.has(k))];
    },
    corps: async () => {
      const ids = f.rempli ? null : await lireIndex("body", f);
      return [1, m => !ids || ids.has(m.message.messageId)];
    },
    pj: async () => {
      const ids = await lireIndex("attachmentNames", f);
      return [1, m => ids.has(m.message.messageId)];
    },
  }[f.champ];
  if (autre) {
    return autre();
  }

  const champs = f.champ == "avec" ? PARTICIPANTS : f.champ == "texte" ? ["objet", ...PARTICIPANTS] : [f.champ];
  if (f.rempli) {
    return [2, m => champs.some(c => m.lire(c).trim())];
  }
  const contient = f.moi ? () => false : comparer(f);
  const adresses = f.moi ? mesAdresses() : f.champ == "objet" ? new Set() : adressesDuCarnet(contient);
  const ids = f.champ == "texte" ? await lireIndex("messagesText", f) : null;
  return [
    champs.length + 1,
    m =>
      champs.some(c => {
        const texte = m.lire(c);
        return contient(texte) || (c != "objet" && adresses.size > 0 && adressesDe(texte).some(a => adresses.has(a)));
      }) || !!ids?.has(m.message.messageId),
  ];
}

/** Assemble les critères préparés en une seule fonction. */
function assemblerTest(nœud, prets) {
  if (nœud.non) {
    const [cout, juge] = assemblerTest(nœud.non, prets);
    return [cout, m => !juge(m)];
  }
  const liste = nœud.et ?? nœud.ou;
  if (!liste) {
    return prets.get(nœud);
  }
  const tests = liste.map(x => assemblerTest(x, prets)).sort((a, b) => a[0] - b[0]);
  const juges = tests.map(x => x[1]);
  const cout = tests.reduce((s, x) => s + x[0], 0);
  return [cout, nœud.et ? m => juges.every(j => j(m)) : m => juges.some(j => j(m))];
}

// ---------------------------------------------------------------- Parcours des dossiers

const estRebut = dossier => dossier.isSpecialFolder(DRAPEAUX.Trash, true) || dossier.isSpecialFolder(DRAPEAUX.Junk, true);

/** Les dossiers à parcourir, avec ce qui reste à vérifier dans chacun. Corbeille et indésirables : seulement sur demande. */
function dossiersPour({ arbre, partout }) {
  const sortie = [];
  const demandes = criteres(arbre).filter(f => f.champ == "dossier");
  for (const serveur of MailServices.accounts.allServers) {
    if (serveur.type == "im" || serveur.type == "nntp") {
      continue;
    }
    const gmail = serveur.type == "imap" && serveur.QueryInterface(Ci.nsIImapIncomingServer).isGMailServer;
    const vus = gmail ? new Set() : null; // Gmail montre le même message dans plusieurs dossiers
    // « Tous les messages » en dernier : le message est présenté dans son vrai dossier.
    const rang = d => (d.getFlag(DRAPEAUX.Inbox) ? 0 : gmail && d.getFlag(DRAPEAUX.Archive) ? 2 : 1);
    const dossiers = serveur.rootFolder.descendants.filter(d => !d.getFlag(DRAPEAUX.Virtual) && d.getTotalMessages(false) != 0);
    for (const dossier of dossiers.sort((a, b) => rang(a) - rang(b))) {
      if (!partout && estRebut(dossier) && !demandes.some(f => selonDossier(f, dossier))) {
        continue;
      }
      const reste = reduire(arbre, dossier);
      if (reste !== false) {
        sortie.push({ dossier, reste, vus, rang: rang(dossier) });
      }
    }
  }
  return sortie.sort((a, b) => a.rang - b.rang); // les boîtes de réception d'abord
}

/** Les résultats, dans la forme que Thunderbird attend d'une vue sans dossier. */
class VueRecherche extends GlodaSyntheticView {
  constructor(win, requete, surAvance) {
    super({ collection: { items: [] } });
    Object.assign(this, { win, requete, surAvance, trouves: [], finie: false, arretee: false, commencee: false });
  }

  search(ecouteur, suite) {
    this.searchListener = ecouteur;
    this.completionCallback = suite;
    ecouteur.onNewSearch();
    // Changer de regroupement refait la vue : on redonne ce qui est déjà trouvé, sauf ce qui a été supprimé depuis.
    for (const m of this.trouves) {
      try {
        m.folder?.msgDatabase.containsKey(m.messageKey) && ecouteur.onSearchHit(m, m.folder);
      } catch (e) {
        // Dossier supprimé.
      }
    }
    if (this.finie) {
      this.abortSearch();
    } else if (!this.commencee) {
      this.commencee = true;
      this.parcourir()
        .catch(e => console.error("LookLikeOutlook:", e))
        .finally(() => {
          this.finie = true;
          if (!this.arretee) {
            this.abortSearch();
            this.surAvance();
          }
        });
    }
  }

  arreter() {
    this.arretee = true;
  }

  async parcourir() {
    const { arbre } = this.requete;
    if (!arbre) {
      return;
    }
    const prets = new Map();
    await Promise.all(criteres(arbre).filter(f => !["dossier", "compte"].includes(f.champ)).map(async f => prets.set(f, await preparerCritere(f))));
    const { performance } = this.win;
    let limite = performance.now() + TRANCHE;
    let annonce = 0;
    const souffler = async () => {
      if (this.arretee || performance.now() < limite) {
        return;
      }
      if (performance.now() > annonce) {
        annonce = performance.now() + 200;
        this.surAvance();
      }
      await new Promise(suite => this.win.setTimeout(suite, 0));
      limite = performance.now() + TRANCHE;
    };
    for (const { dossier, reste, vus } of dossiersPour(this.requete)) {
      const juge = reste === true ? () => true : assemblerTest(reste, prets)[1];
      let cles;
      try {
        cles = dossier.msgDatabase.listAllKeys();
      } catch (e) {
        continue; // dossier jamais ouvert : Thunderbird n'en connaît pas encore les messages
      }
      for (let i = cles.length - 1; i >= 0; i--) {
        if (i % 32 == 0) {
          await souffler();
          if (this.arretee) {
            return;
          }
        }
        let message;
        try {
          message = dossier.msgDatabase.getMsgHdrForKey(cles[i]);
        } catch (e) {
          continue; // supprimé entre-temps
        }
        if (message.flags & (MARQUES.Expunged | MARQUES.IMAPDeleted) || vus?.has(message.messageId) || !juge(new Lu(message))) {
          continue;
        }
        vus?.add(message.messageId);
        this.trouves.push(message);
        this.searchListener?.onSearchHit(message, dossier);
      }
    }
  }
}

// ---------------------------------------------------------------- Dire la recherche en clair

const NOMS = { de: "srFrom", a: "srTo", cc: "srCc", cci: "srBcc", avec: "srWith", objet: "srSubject", corps: "srBody", pj: "srFile", etiquette: "srTag", dossier: "srFolder", compte: "srAccount" };
const NOMS_ETATS = { nonlu: "srUnread", lu: "srRead", suivi: "srFlagged", repondu: "srReplied", transfere: "srForwarded", pj: "srHasFile", etiquete: "srTagged", haute: "highImportance", basse: "lowImportance", normale: "srNormal" };

function direCritere(f, t, langue) {
  if (f.champ == "est") {
    return t(NOMS_ETATS[f.etat]);
  }
  if (f.champ == "date") {
    const jour = d => d.toLocaleDateString(langue, { day: "numeric", month: "short", year: "numeric" });
    const dernier = f.fin && new Date(f.fin.getFullYear(), f.fin.getMonth(), f.fin.getDate() - 1);
    if (!f.fin) {
      return t("srSince", jour(f.debut));
    }
    return !f.debut ? t("srBefore", jour(f.fin)) : dernier <= f.debut ? t("srOn", jour(f.debut)) : t("srBetween", jour(f.debut), jour(dernier));
  }
  if (f.champ == "taille") {
    const taille = MailUtils.formatFileSize(f.min ?? f.max);
    return t(f.min != null ? "srAtLeast" : "srLess", taille);
  }
  if (f.champ == "texte") {
    return t(f.exact ? "srAnythingExactly" : "srAnything", f.valeur);
  }
  const nom = t(NOMS[f.champ]);
  return f.moi ? t("srMe", nom) : f.rempli ? t("srFilled", nom) : t(f.exact ? "srExactly" : "srContains", nom, f.valeur);
}

// ---------------------------------------------------------------- Les résultats, à la place de la liste

var creerResultats = (win, t, { annuler, langueDates, langue }) => {
  const doc = win.document;
  const creer = (nom, classe, texte = "") => {
    const e = doc.createElement(nom);
    e.className = classe;
    e.textContent = texte;
    if (nom == "button") {
      e.type = "button";
    }
    return e;
  };
  const mots = MOTS[langue];
  const entete = doc.getElementById("threadPaneHeaderBar");
  const quitter = creer("button", "ol-quitter", t("leaveSearch"));
  quitter.hidden = true;
  quitter.title = t("leaveSearchTitle");
  entete.querySelector(".list-header-bar-container-start").append(quitter);
  const bandeau = creer("div", "ol-requete");
  bandeau.id = "ol-requete";
  bandeau.hidden = true;
  bandeau.setAttribute("role", "group");
  bandeau.setAttribute("aria-label", t("searchResults"));
  entete.after(bandeau);

  let dossierAvant = null;
  let vue = null;
  const fermerVue = () => {
    vue?.arreter?.();
    vue = null;
    win.gViewWrapper?.close();
    win.gViewWrapper = null;
    win.threadTree.view = null;
    quitter.hidden = true;
    bandeau.hidden = true;
    doc.body.classList.remove("ol-recherche");
    dossierAvant = null;
    win.top.document.dispatchEvent(new win.top.CustomEvent("ol-fin-recherche"));
  };
  const quitterRecherche = () => {
    if (!dossierAvant) {
      return;
    }
    fermerVue();
    win.folderTree.dispatchEvent(new win.CustomEvent("select"));
  };
  quitter.addEventListener("click", quitterRecherche);

  /** Un critère, et la croix qui relance la recherche sans lui. */
  const pastille = (texte, sans, classe = "") => {
    const e = creer("span", `ol-critere ${classe}`);
    const croix = creer("button", "ol-critere-croix");
    croix.title = t("srRemove");
    croix.setAttribute("aria-label", `${t("srRemove")} : ${texte}`);
    croix.addEventListener("click", () => {
      const reste = sans();
      reste ? win.olRechercher(reste) : quitterRecherche();
    });
    e.append(creer("span", "", texte), croix);
    return e;
  };
  const montrer = ({ arbre, ignores, partout }) => {
    const lien = texte => creer("span", "ol-critere-lien", texte);
    const ecrire = (x, avecRebut) => [ecrireRequete(x, mots), x && avecRebut ? `${mots.dossier}:${mots.partout}` : ""].filter(Boolean).join(" ");
    const dessiner = (x, non = false, dedans = false) => {
      if (x.non) {
        return dessiner(x.non, true, true);
      }
      const liste = x.et ?? x.ou;
      if (!liste) {
        const texte = direCritere(x, t, langueDates());
        return [pastille(non ? t("srExcept", texte) : texte, () => ecrire(sansCritere(arbre, x), partout), non ? "non" : "")];
      }
      // « Expéditeur… sauf Lu » : devant une exclusion, « et » n'ajoute rien.
      const suite = liste.flatMap((y, i) => [...(i && !(x.et && y.non) ? [lien(t(x.et ? "srAnd" : "srOr"))] : []), ...dessiner(y, false, true)]);
      if (!dedans) {
        return suite;
      }
      // Ce qui était entre parenthèses reste dans un même cadre.
      const groupe = creer("span", `ol-critere-groupe ${non ? "non" : ""}`);
      groupe.append(...(non ? [lien(t("srNot"))] : []), ...suite);
      return [groupe];
    };
    bandeau.replaceChildren(...(arbre ? dessiner(arbre) : []));
    for (const morceau of ignores) {
      const e = creer("span", "ol-critere ignore", t("srNotUnderstood", morceau));
      e.title = t("srNotUnderstoodTip");
      bandeau.append(e);
    }
    if (arbre && partout) {
      bandeau.append(pastille(t("srTrashOn"), () => ecrire(arbre, false)));
    } else if (arbre && !criteres(arbre).some(f => f.champ == "dossier")) {
      const aussi = creer("button", "ol-critere-rebut", t("srTrash"));
      aussi.addEventListener("click", () => win.olRechercher(ecrire(arbre, true)));
      bandeau.append(aussi);
    }
    bandeau.hidden = false;
  };

  /** Lance une recherche tapée, ou à défaut une requête toute faite de Thunderbird. */
  win.olRechercher = (texte, toutePrete = null) => {
    dossierAvant ??= win.gFolder?.URI ?? win.folderTree.selectedRow?.uri;
    win.threadPane.saveSelection();
    win.messagePane.clearAll();
    vue?.arreter?.();
    win.gViewWrapper?.close({ leavingFolder: true });
    win.gFolder = null;
    const titre = doc.getElementById("threadPaneFolderName");
    const nouvelle = { avance: () => {} };
    if (toutePrete) {
      bandeau.hidden = true;
      vue = new GlodaSyntheticView({ query: toutePrete });
    } else {
      const requete = lireRequete(texte, langueDates());
      montrer(requete);
      nouvelle.avance = () => {
        titre.textContent = t(vue.finie ? "srTitle" : "srRunning");
        win.threadPaneHeader.updateMessageCount(vue.trouves.length);
      };
      vue = new VueRecherche(win, requete, nouvelle.avance);
    }
    win.threadPane.restoreDefaultColumns();
    doc.title = texte ? t("resultsFor", texte) : t("searchResults");
    doc.body.classList.remove("account-central");
    doc.getElementById("accountCentralBrowser").hidden = true;
    doc.body.classList.add("ol-recherche");
    win.gViewWrapper = new DBViewWrapper(win.dbViewWrapperListener);
    win.gViewWrapper.openSynthetic(vue);
    win.threadPane.restoreSortIndicator();
    win.threadPaneHeader.onFolderSelected();
    nouvelle.avance();
    quitter.hidden = false;
    win.dispatchEvent(new win.CustomEvent("folderURIChanged", { bubbles: true }));
    win.top.document.dispatchEvent(new win.top.CustomEvent("ol-recherche", { detail: texte }));
  };
  win.olRechercherDe = adresse => win.olRechercher(`${mots.de}:${adresse}`);
  win.olQuitterRecherche = quitterRecherche;

  // En phase de capture sur le document : avant le code de Thunderbird.
  const surChoix = event => event.target == win.folderTree && dossierAvant && fermerVue();
  const surClicDossier = event => {
    // Clic sur le dossier déjà choisi : il n'y a pas de changement de sélection.
    if (dossierAvant && event.target.closest("li") == win.folderTree.selectedRow) {
      quitterRecherche();
    }
  };
  doc.addEventListener("select", surChoix, true);
  win.folderTree.addEventListener("click", surClicDossier);
  annuler.push(() => {
    quitterRecherche();
    doc.removeEventListener("select", surChoix, true);
    win.folderTree.removeEventListener("click", surClicDossier);
    quitter.remove();
    bandeau.remove();
    delete win.olRechercher;
    delete win.olRechercherDe;
    delete win.olQuitterRecherche;
  });
};

// ---------------------------------------------------------------- Le champ du bandeau et son aide

/** Une suggestion choisie dans la liste de Thunderbird (un contact, une étiquette) s'écrit comme les autres recherches. */
function ecrireSuggestion(requete, mots) {
  const contrainte = requete?._constraints?.length == 1 ? requete._constraints[0] : null;
  const [, attribut, valeur] = contrainte ?? [];
  if (contrainte?.length != 3) {
    return null;
  }
  if (attribut?.attributeName == "involves" && valeur?.value) {
    return `${mots.avec}:${valeur.value}`;
  }
  return attribut?.attributeName == "tags" && valeur?.tag ? `${mots.etiquette}:"${valeur.tag}"` : null;
}

/** Les rubriques de l'aide : [titre, [[à ajouter, explication, texte montré]…]]. */
function rubriquesAide(t, m, langue) {
  const avec = (champ, valeur) => `${m[champ]}:${valeur}`;
  const ce = new Date();
  const jour = (mois, n) =>
    new Intl.DateTimeFormat(langue, { day: "2-digit", month: "2-digit" })
      .formatToParts(new Date(ce.getFullYear(), ce.getMonth() + mois, n))
      .reduce((s, p) => s + p.value, "")
      .replace(/\D+$/, "");
  const passe = new Date(ce.getFullYear(), ce.getMonth() - 1, 1);
  const mois = m == MOTS.zh ? `${passe.getFullYear()}-${String(passe.getMonth() + 1).padStart(2, "0")}` : `${passe.toLocaleDateString(langue, { month: "long" })} ${passe.getFullYear()}`;
  return [
    ["shPeople", [[avec("de", m.nom), "shFrom"], [avec("a", m.nom2), "shTo"], [avec("cc", m.nom), "shCc"], [avec("cci", m.nom), "shBcc"], [avec("avec", m.nom), "shWith"], [avec("de", m.moi), "shMe"]]],
    ["shContent", [[m.mot, "shAny"], [`"${m.phrase}"`, "shPhrase"], [avec("objet", m.mot), "shSubject"], [avec("corps", m.mot), "shBody"], [avec("pj", m.mot), "shFileName"]]],
    ["shState", [[avec("est", m.nonlu), "srUnread"], [avec("est", m.lu), "srRead"], [avec("est", m.suivi), "srFlagged"], [avec("est", m.haute), "highImportance"], [avec("est", m.repondu), "srReplied"], [avec("est", m.transfere), "srForwarded"], [avec("pj", m.oui), "srHasFile"], [avec("etiquette", m.etiq), "shTag"]]],
    ["shDate", [[avec("date", m.hier), "shYesterday"], [avec("date", mois), "shMonth"], [avec("date", `${jour(-1, 1)}..${jour(-1, 15)}`), "shRange"], [avec("depuis", m.jours), "shSince"], [avec("apres", jour(-1, 15)), "shAfter"], [avec("avant", jour(-1, 15)), "shBefore"], [avec("taille", `>${m.mo}`), "shBigger"]]],
    ["shWhere", [[avec("dossier", m.envoyes), "shIn"], [avec("compte", m.comp), "shAccount"], [avec("dossier", m.partout), "srTrashOn"]]],
    ["shCombine", [[`${avec("de", m.nom)} ${avec("a", m.nom2)}`, "shSpace"], [`${m.mot} ${m.OU} ${m.mot2}`, "shOr"], [`${avec("de", m.nom)} ${m.NON} ${avec("est", m.lu)}`, "shNot"], [`${avec("de", m.nom)} -${m.mot}`, "shMinus"], [`${m.de}:(${m.nom} ${m.OU} ${m.nom2})`, "shGroup"], [`(${m.mot} ${m.OU} ${m.mot2}) ${avec("date", m.semaine)}`, "shParens"]]],
  ];
}

// ---------------------------------------------------------------- Le panneau qui se déplie sous le champ

var PREF_RECENTES = "extensions.modernribbon.recherches";
const recentes = () => {
  try {
    return JSON.parse(Services.prefs.getStringPref(PREF_RECENTES, "[]")).filter(x => typeof x == "string");
  } catch (e) {
    return [];
  }
};
const noterRecente = texte => Services.prefs.setStringPref(PREF_RECENTES, JSON.stringify([texte, ...recentes().filter(x => x != texte)].slice(0, 4)));

/** Cases, dates, personnes, dossier, recherches récentes. Chaque réglage s'écrit dans le champ : c'est lui seul qui dit la recherche. */
var creerPanneauRecherche = (win, t, { html, barre, champ, mots, langueDates }) => {
  const doc = win.document;
  const panneau = doc.createXULElement("panel");
  panneau.id = "ol-options-recherche";
  panneau.className = "ol-palette";
  panneau.setAttribute("type", "arrow");
  panneau.setAttribute("noautofocus", "true"); // on continue à écrire dans le champ
  panneau.setAttribute("consumeoutsideclicks", "false"); // un clic ailleurs agit tout de suite
  panneau.setAttribute("norolluponanchor", "true");
  panneau.setAttribute("aria-label", t("spPanel"));
  doc.getElementById("mainPopupSet").append(panneau);

  const reglages = []; // un par commande : la met d'accord avec le champ
  const peindre = () => {
    const { arbre, partout } = lireRequete(champ().value, langueDates());
    const liste = [...conditions(arbre), ...(partout ? [{ champ: "partout" }] : [])];
    reglages.forEach(f => f(liste));
  };
  const changer = (retirer, ajout) => {
    champ().value = changerConditions(champ().value, langueDates(), mots, retirer, ajout);
    peindre();
  };
  const lancer = () => {
    doc.activeElement?.closest?.("#ol-options-recherche") && doc.activeElement.blur(); // une date tapée compte sans attendre qu'on quitte sa case
    if (champ().value.trim() && !panneau.querySelector("[ol-faux]")) {
      panneau.hidePopup();
      barre().shadowRoot.querySelector("form").requestSubmit();
    }
  };

  const caseACocher = (texte, est, ajout) => {
    const l = html("label", "ol-f-case");
    const x = html("input", "");
    x.type = "checkbox";
    x.addEventListener("change", () => changer(est, x.checked ? ajout : ""));
    reglages.push(liste => (x.checked = liste.some(est)));
    l.append(x, html("span", "", texte));
    return l;
  };
  const choix = (texte, est, agir) => {
    const b = html("button", "ol-choix", texte);
    b.addEventListener("click", () => agir(b.getAttribute("aria-pressed") == "true"));
    reglages.push(liste => b.setAttribute("aria-pressed", est(liste)));
    return b;
  };
  const groupe = (titre, ...contenu) => {
    const s = html("section", "ol-options-groupe");
    s.setAttribute("role", "group");
    s.setAttribute("aria-label", titre);
    s.append(html("div", "ol-palette-titre", titre), ...contenu);
    return s;
  };
  const rangee = (...contenu) => {
    const e = html("div", "ol-options-rangee");
    e.append(...contenu);
    return e;
  };

  // Dates : des périodes toutes prêtes, ou deux bornes que l'on tape ou que l'on choisit dans le calendrier.
  const estDate = x => x.champ == "date";
  const periode = (texte, ajout) => {
    const meme = x => {
      const voulu = lireRequete(ajout, langueDates()).arbre;
      return estDate(x) && +(x.debut ?? 0) == +voulu.debut && +(x.fin ?? 0) == +(voulu.fin ?? 0);
    };
    return choix(texte, liste => liste.some(meme), deja => changer(estDate, deja ? "" : ajout));
  };
  const calendrier = doc.createXULElement("calendar-minimonth");
  calendrier.id = "ol-options-mois";
  calendrier.hidden = true;
  let bornee = null; // la case que le calendrier remplit
  const bornes = ["spFromDate", "spToDate"].map(cle => {
    const l = html("label", "ol-options-borne");
    const x = html("input", "ol-champ");
    x.addEventListener("focus", () => {
      bornee = x;
      calendrier.hidden = false;
      calendrier.value = lireJour(x.value, langueDates()) ?? new Date();
    });
    x.addEventListener("input", () => x.removeAttribute("ol-faux"));
    x.addEventListener("change", () => ecrireBornes());
    l.append(html("span", "", t(cle)), x);
    return l;
  });
  const [du, au] = bornes.map(l => l.querySelector("input"));
  const ecrireBornes = () => {
    const jours = [du, au].map(x => {
      const jour = x.value.trim() ? lireJour(x.value, langueDates()) : null;
      x.toggleAttribute("ol-faux", !!x.value.trim() && !jour);
      return jour;
    });
    if ([du, au].some(x => x.hasAttribute("ol-faux"))) {
      return;
    }
    if (jours[0] && jours[1] && jours[0] > jours[1]) {
      jours.reverse();
    }
    const [a, b] = jours.map(j => (j ? ecrireJour(j, langueDates()) : ""));
    changer(estDate, b ? `${mots.date}:${a}..${b}` : a && `${mots.depuis}:${a}`);
  };
  reglages.push(liste => {
    const x = liste.find(estDate);
    const veille = x?.fin && new Date(x.fin.getFullYear(), x.fin.getMonth(), x.fin.getDate() - 1);
    du.value = x?.debut ? ecrireJour(x.debut, langueDates()) : "";
    au.value = veille ? ecrireJour(veille, langueDates()) : "";
    [du, au].forEach(y => y.removeAttribute("ol-faux"));
  });
  calendrier.addEventListener("select", () => {
    bornee.value = ecrireJour(new Date(calendrier.value.getFullYear(), calendrier.value.getMonth(), calendrier.value.getDate()), langueDates());
    calendrier.hidden = true;
    ecrireBornes();
  });

  const personne = (cle, texte) => {
    const l = html("label", "ol-options-borne");
    const x = html("input", "ol-champ");
    x.placeholder = t("spName");
    const est = n => champVise(n) == cle && !n.moi; // « moi » a sa case
    x.addEventListener("input", () => changer(est, ecrireValeur(mots[cle], x.value)));
    reglages.push(liste => {
      if (doc.activeElement != x) {
        x.value = liste.filter(est).map(n => ecrireRequete(n, mots, true).replace(/^[^:]*:/, "").replace(/^\((.*)\)$/, "$1")).join(" ");
      }
    });
    l.append(html("span", "", t(texte)), x);
    return l;
  };

  const estDossier = x => champVise(x) == "dossier";
  const ici = choix("", liste => !!ici.textContent && liste.some(x => estDossier(x) && x.pli == plier(ici.textContent)), deja => changer(estDossier, deja ? "" : `${mots.dossier}:"${ici.textContent}"`));
  const boiteRecentes = groupe(t("spRecent"));
  const oublier = html("button", "ol-options-lien", t("spForget"));
  oublier.addEventListener("click", () => {
    Services.prefs.clearUserPref(PREF_RECENTES);
    boiteRecentes.hidden = true;
  });
  boiteRecentes.firstChild.append(oublier);
  const lesRecentes = html("div", "ol-recentes");
  boiteRecentes.append(lesRecentes);

  const valider = html("button", "ol-valider", t("spGo"));
  valider.addEventListener("click", lancer);
  const vider = html("button", "ol-secondaire", t("spReset"));
  vider.addEventListener("click", () => {
    champ().focus(); // d'abord : une case où l'on écrit encore n'est pas repeinte
    champ().value = "";
    peindre();
  });
  reglages.push(() => (valider.disabled = vider.disabled = !champ().value.trim()));

  const cases = html("div", "ol-options-cases");
  const etat = e => x => x.etat == e;
  const moi = cle => x => x.champ == cle && x.moi;
  const pieceJointe = caseACocher(t("srHasFile"), etat("pj"), `${mots.pj}:${mots.oui}`);
  pieceJointe.classList.add("ol-avec-trombone");
  cases.append(
    caseACocher(t("spUnread"), etat("nonlu"), `${mots.est}:${mots.nonlu}`),
    pieceJointe,
    caseACocher(t("spFlagged"), etat("suivi"), `${mots.est}:${mots.suivi}`),
    caseACocher(t("highImportance"), etat("haute"), `${mots.est}:${mots.haute}`),
    caseACocher(t("spToMe"), moi("a"), `${mots.a}:${mots.moi}`),
    caseACocher(t("spFromMe"), moi("de"), `${mots.de}:${mots.moi}`)
  );
  const boite = html("div", "ol-palette-boite");
  const pied = html("div", "ol-palette-bas");
  pied.append(vider, valider);
  boite.append(
    groupe(t("shPeople"), rangee(personne("de", "bySender"), personne("a", "to"))),
    groupe(
      t("byDate"),
      rangee(
        periode(t("today"), `${mots.date}:${mots.auj}`),
        periode(t("yesterday"), `${mots.date}:${mots.hier}`),
        periode(t("sp7Days"), `${mots.depuis}:${mots.jours}`),
        periode(t("sp30Days"), `${mots.depuis}:${mots.jours.replace("7", "30")}`),
        periode(t("spYear"), `${mots.date}:${new Date().getFullYear()}`)
      ),
      rangee(...bornes),
      calendrier
    ),
    groupe(t("spOnly"), cases),
    groupe(
      t("shWhere"),
      rangee(choix(t("spAllFolders"), liste => !liste.some(estDossier), () => changer(estDossier)), ici),
      caseACocher(t("srTrash"), x => x.champ == "partout", `${mots.dossier}:${mots.partout}`)
    ),
    boiteRecentes,
    pied
  );
  panneau.append(boite);

  // Le calendrier se replie dès que l'on passe à autre chose.
  boite.addEventListener("focusin", event => {
    if (event.target != du && event.target != au && !calendrier.contains(event.target)) {
      calendrier.hidden = true;
    }
  });
  boite.addEventListener("keydown", event => {
    if (event.key == "Enter" && event.target.localName == "input") {
      event.preventDefault();
      lancer();
    }
  });

  const annoncer = ouvert => champ()?.setAttribute("aria-expanded", ouvert);
  panneau.addEventListener("popupshown", event => event.target == panneau && annoncer(true));
  panneau.addEventListener("popuphiding", event => {
    // Échap depuis une case : on revient dans le champ, pas nulle part.
    event.target == panneau && panneau.contains(doc.activeElement) && champ()?.focus();
  });
  panneau.addEventListener("popuphidden", event => event.target == panneau && annoncer(false));

  return {
    panneau,
    peindre,
    ouvrir(auClavier = false) {
      if (panneau.state == "closed") {
        const dossier = doc.getElementById("tabmail").currentAbout3Pane?.gFolder;
        // Pendant une recherche, il n'y a plus de dossier ouvert : on garde celui de la recherche, ou le dernier vu.
        ici.textContent = conditions(lireRequete(champ().value, langueDates()).arbre).find(estDossier)?.valeur ?? (dossier && !dossier.isServer ? dossier.localizedName.replaceAll('"', "") : ici.textContent);
        ici.hidden = !ici.textContent;
        calendrier.hidden = true;
        lesRecentes.replaceChildren(
          ...recentes().map(texte => {
            const b = html("button", "ol-recente", texte);
            b.title = texte;
            b.addEventListener("click", () => {
              champ().value = texte;
              lancer();
            });
            return b;
          })
        );
        boiteRecentes.hidden = !lesRecentes.childElementCount;
        peindre();
        boite.style.setProperty("--ol-largeur", `${Math.round(barre().getBoundingClientRect().width)}px`);
        // Les suggestions de Thunderbird prendraient la même place.
        barre().controller.matchCount = 0;
        barre().popup.closePopup();
        auClavier && panneau.addEventListener("popupshown", () => boite.querySelector("input").focus(), { once: true });
        panneau.openPopup(champ(), "after_start");
      } else if (auClavier) {
        boite.querySelector("input").focus();
      }
    },
  };
};

var creerChampRecherche = (win, t, { annuler, envelopper, langueDates, langue }) => {
  const doc = win.document;
  const tabmail = doc.getElementById("tabmail");
  const mots = MOTS[langue];
  const html = (nom, classe, texte = "") => {
    const e = doc.createElementNS("http://www.w3.org/1999/xhtml", nom);
    e.className = classe;
    e.textContent = texte;
    if (nom == "button") {
      e.type = "button";
    }
    return e;
  };
  const barre = () => doc.querySelector("#unifiedToolbarContent global-search-bar");
  const champ = () => barre()?.shadowRoot?.querySelector("input");
  const invite = () => barre()?.querySelector("[slot='placeholder']");
  const plus = new Map(); // les « + » effacés, à remettre en partant

  const { panneau, peindre, ouvrir } = creerPanneauRecherche(win, t, { html, barre, champ, mots, langueDates });

  // L'aide
  const aide = doc.createXULElement("panel");
  aide.id = "ol-aide-recherche";
  aide.className = "ol-palette";
  aide.setAttribute("type", "arrow");
  aide.setAttribute("aria-label", t("srHelp"));
  const remplirAide = () => {
    const boite = html("div", "ol-palette-boite");
    const colonnes = html("div", "ol-aide-colonnes");
    for (const [titre, lignes] of rubriquesAide(t, mots, langueDates())) {
      const s = html("section", "");
      s.append(html("h3", "", t(titre)));
      for (const [exemple, explication] of lignes) {
        const b = html("button", "ol-aide-ligne");
        b.append(html("code", "", exemple), html("span", "", t(explication)));
        b.addEventListener("click", () => {
          const c = champ();
          aide.hidePopup();
          c.value = [c.value.trim(), exemple].filter(Boolean).join(" ");
          c.focus();
          // « de:julien » : le nom est un exemple, on tape directement par-dessus.
          const valeur = exemple.replace(/^[^:"]*:/, "").replaceAll('"', "");
          const fin = c.value.length - (exemple.endsWith('"') ? 1 : 0);
          c.setSelectionRange(["nom", "nom2", "mot", "phrase", "etiq", "comp"].some(x => mots[x] == valeur) ? fin - valeur.length : c.value.length, fin);
        });
        s.append(b);
      }
      colonnes.append(s);
    }
    boite.append(html("div", "ol-aide-intro", t("srHelpIntro")), colonnes, html("div", "ol-aide-note", t("srHelpNote", mots.ET, mots.OU, mots.NON)));
    aide.replaceChildren(boite);
  };
  doc.getElementById("mainPopupSet").append(aide);
  const surAide = ouverte => doc.getElementById("ol-aide-bouton")?.setAttribute("aria-expanded", ouverte);
  aide.addEventListener("popupshown", () => surAide(true));
  aide.addEventListener("popuphidden", () => surAide(false));

  // Thunderbird refait la barre quand on la personnalise : nos ajouts reviennent à chaque fois.
  const poser = () => {
    const racine = barre()?.shadowRoot;
    if (!racine) {
      return;
    }
    if (!racine.getElementById("ol-style")) {
      const style = html("style", "", `input, form > div { padding-inline-start: 34px !important; }
        input { border-radius: 4px !important; border-color: var(--ol-bord) !important; }
        #search-button { display: none !important; }
        form::before { content: ""; position: absolute; z-index: 1; inset-block: 0; inset-inline-start: 10px; inline-size: 16px; pointer-events: none;
          background: url("resource://modern-ribbon/icons/search_16_regular.svg") center / 16px no-repeat; -moz-context-properties: stroke; stroke: var(--ol-gris); }`);
      style.id = "ol-style";
      racine.append(style);
      champ().setAttribute("aria-haspopup", "dialog");
      champ().setAttribute("aria-expanded", "false");
    }
    // « Rechercher… Ctrl+K » : les touches sont masquées par le style, le « + » entre elles ne peut l'être qu'ici.
    for (const n of invite()?.childNodes ?? []) {
      if (n.nodeType == 3 && n.data.trim() == "+") {
        plus.set(n, n.data);
        n.data = " ";
      }
    }
    const place = barre().closest("li");
    if (place && !place.querySelector("#ol-aide-bouton")) {
      doc.getElementById("ol-aide-bouton")?.remove();
      const b = html("button", "");
      b.id = "ol-aide-bouton";
      b.title = t("srHelp");
      b.setAttribute("aria-label", t("srHelp"));
      b.setAttribute("aria-haspopup", "dialog");
      b.setAttribute("aria-expanded", "false");
      // Un clic hors du panneau le ferme avant d'arriver ici : sans cette note, le bouton le rouvrirait aussitôt.
      let ouverte = false;
      b.addEventListener("mousedown", () => (ouverte = aide.state == "open"), true);
      b.addEventListener("click", () => {
        if (ouverte) {
          ouverte = false;
          aide.hidePopup();
          return;
        }
        remplirAide();
        aide.openPopup(b, "after_start");
      });
      place.append(b);
    }
  };
  poser();
  const guetteur = new win.MutationObserver(poser);
  guetteur.observe(doc.querySelector("unified-toolbar"), { childList: true, subtree: true });
  const rappels = [100, 500, 2000].map(attente => win.setTimeout(poser, attente));
  annuler.push(() => {
    guetteur.disconnect();
    rappels.forEach(n => win.clearTimeout(n));
    barre()?.shadowRoot?.getElementById("ol-style")?.remove();
    doc.getElementById("ol-aide-bouton")?.remove();
    plus.forEach((texte, n) => (n.data = texte));
    champ()?.removeAttribute("aria-haspopup");
    champ()?.removeAttribute("aria-expanded");
    aide.remove();
    panneau.remove();
  });

  // Le champ garde le texte pendant la recherche, et se vide à la sortie.
  const surDebut = ({ detail }) =>
    win.setTimeout(() => {
      const c = champ();
      if (c) {
        c.value = detail;
      }
    }, 0);
  const surFin = () => {
    const c = champ();
    if (c) {
      c.value = "";
    }
  };
  const surTouche = event => {
    if (event.target != barre()) {
      return;
    }
    const ouvert = panneau.state == "open";
    const simple = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
    if ((event.key == "Escape" && ouvert) || (event.key == "ArrowDown" && simple && !barre().popup.mPopupOpen)) {
      // Échap ferme d'abord le panneau, sans effacer la saisie ; Flèche bas l'ouvre et y entre.
      event.preventDefault();
      event.stopImmediatePropagation();
      event.key == "Escape" ? panneau.hidePopup() : ouvrir(true);
    } else if (event.key == "Escape") {
      tabmail.currentAbout3Pane?.olQuitterRecherche?.();
    }
  };
  const surClic = event => {
    if (event.button == 0 && event.target == barre() && !event.composedPath().some(x => x.localName == "button")) {
      ouvrir();
    }
  };
  // Dès que l'on tape ou que l'on valide, la place revient aux suggestions et aux résultats. Un champ vidé d'un clic garde le panneau.
  const surSaisie = event => {
    if (event.target == barre()) {
      panneau.state == "open" && !champ().value ? peindre() : panneau.hidePopup();
    }
  };
  // Les suggestions de Thunderbird ne connaissent pas « de:… » : elles proposeraient n'importe quoi.
  const surSuggestion = event => {
    if (event.target == barre() && (panneau.state == "open" || requeteAvancee(event.detail ?? "", langueDates()))) {
      event.stopImmediatePropagation();
      barre().controller.matchCount = 0;
      barre().popup.closePopup();
      panneau.state == "open" && peindre(); // la croix du champ vient de tout effacer
    }
  };
  for (const [type, action] of [["ol-recherche", surDebut], ["ol-fin-recherche", surFin], ["keydown", surTouche], ["click", surClic], ["input", surSaisie], ["search", surSaisie], ["autocomplete", surSuggestion]]) {
    doc.addEventListener(type, action, true);
    annuler.push(() => doc.removeEventListener(type, action, true));
  }

  annuler.push(
    envelopper(tabmail, "openTab", avant => function (mode, args = {}, ...reste) {
      const texte = args.searcher?.searchString ?? ecrireSuggestion(args.query, mots);
      if (!["glodaFacet", "glodaTableList"].includes(mode) || (!texte && !args.query)) {
        return avant.call(this, mode, args, ...reste);
      }
      if (!tabmail.currentAbout3Pane) {
        const courrier = tabmail.tabInfo.find(x => x.mode.name == "mail3PaneTab");
        courrier && tabmail.switchToTab(courrier);
      }
      const liste = tabmail.currentAbout3Pane;
      if (!liste?.olRechercher) {
        return avant.call(this, mode, args, ...reste);
      }
      texte && noterRecente(texte);
      liste.olRechercher(texte ?? "", texte ? null : args.query);
      return tabmail.currentTabInfo;
    })
  );
};
