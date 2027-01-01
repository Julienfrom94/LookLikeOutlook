/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Bloquer un expéditeur : un filtre de Thunderbird, un seul par compte, qui envoie ses messages aux
 * indésirables. Il se voit et se modifie dans Outils > Filtres, et reste après la suppression de l'extension. */

/* global MailServices, Services, Ci, ChromeUtils */

const MARQUE_BLOQUES = "LookLikeOutlook: blocked senders"; // description du filtre : son nom, lui, change avec la langue

/** Le compte qui reçoit le message. Un message rangé dans les dossiers locaux garde la trace du sien. */
function serveurDeMessage(message) {
  const compte = message.accountKey && MailServices.accounts.getAccount(message.accountKey)?.incomingServer;
  const possible = s => s && s.type != "none" && s.canHaveFilters;
  return [compte, message.folder?.server, MailServices.accounts.defaultAccount?.incomingServer].find(possible) ?? null;
}
const adresseDe = message => MailServices.headerParser.parseEncodedHeader(message?.author ?? "")[0]?.email?.toLowerCase() ?? "";

function filtreDesBloques(serveur) {
  const liste = serveur.getFilterList(null);
  for (let i = 0; i < liste.filterCount; i++) {
    const filtre = liste.getFilterAt(i);
    if (filtre.filterDesc == MARQUE_BLOQUES) {
      return { liste, filtre };
    }
  }
  return { liste, filtre: null };
}
const adressesBloquees = filtre => (filtre?.searchTerms ?? []).filter(x => x.attrib == Ci.nsMsgSearchAttrib.Sender).map(x => x.value.str.toLowerCase());

function dossierDesBloques(serveur) {
  const racine = serveur.rootMsgFolder;
  return racine.getFolderWithFlags(Ci.nsMsgFolderFlags.Junk) ?? racine.getFolderWithFlags(Ci.nsMsgFolderFlags.Trash);
}

/** L'expéditeur de tous ces messages est-il bloqué ? */
function estBloque(messages) {
  return messages.length > 0 && messages.every(m => {
    const serveur = serveurDeMessage(m);
    return !!serveur && adressesBloquees(filtreDesBloques(serveur).filtre).includes(adresseDe(m));
  });
}

/** Peut-on bloquer ? Jamais ses propres adresses. */
function peutBloquer(messages) {
  const miennes = new Set(MailServices.accounts.allIdentities.map(i => i.email?.toLowerCase()));
  return messages.length > 0 && messages.every(m => {
    const serveur = serveurDeMessage(m);
    return !!serveur && !!adresseDe(m) && !miennes.has(adresseDe(m)) && !!dossierDesBloques(serveur);
  });
}

function ajouterBloque(serveur, adresse, dossier, t) {
  const trouve = filtreDesBloques(serveur);
  const { liste } = trouve;
  let { filtre } = trouve;
  if (adressesBloquees(filtre).includes(adresse)) {
    return;
  }
  const neuf = !filtre;
  if (neuf) {
    filtre = liste.createFilter(t("blockFilter"));
    filtre.filterDesc = MARQUE_BLOQUES;
    filtre.filterType = Ci.nsMsgFilterType.InboxRule | Ci.nsMsgFilterType.Manual;
    for (const [type, cible] of [[Ci.nsMsgFilterAction.MoveToFolder, dossier.URI], [Ci.nsMsgFilterAction.StopExecution]]) {
      const action = filtre.createAction();
      action.type = type;
      if (cible) {
        action.targetFolderUri = cible;
      }
      filtre.appendAction(action);
    }
  }
  const terme = filtre.createTerm();
  terme.attrib = Ci.nsMsgSearchAttrib.Sender;
  terme.op = Ci.nsMsgSearchOp.Is;
  terme.booleanAnd = false;
  const valeur = terme.value;
  valeur.attrib = Ci.nsMsgSearchAttrib.Sender;
  valeur.str = adresse;
  terme.value = valeur;
  filtre.appendTerm(terme);
  filtre.enabled = true;
  neuf && liste.insertFilterAt(0, filtre);
  liste.saveToDefaultFile();
}

function bloquerExpediteurs(win, messages, t) {
  const parServeur = Map.groupBy(messages, serveurDeMessage);
  const adresses = [...new Set(messages.map(adresseDe))];
  const [premier] = parServeur.keys();
  const { BUTTON_TITLE_IS_STRING: TEXTE, BUTTON_TITLE_CANCEL: NON, BUTTON_POS_0: UN, BUTTON_POS_1: DEUX } = Services.prompt;
  const reponse = Services.prompt.confirmEx(
    win.top, t("blockTitle"), t("blockText", adresses.join(", "), dossierDesBloques(premier).localizedName),
    TEXTE * UN + NON * DEUX, t("blockDo"), null, null, null, { value: false }
  );
  if (reponse != 0) {
    return;
  }
  for (const [serveur, liste] of parServeur) {
    const dossier = dossierDesBloques(serveur);
    new Set(liste.map(adresseDe)).forEach(a => ajouterBloque(serveur, a, dossier, t));
    for (const [origine, lot] of Map.groupBy(liste, m => m.folder)) {
      origine && origine != dossier && MailServices.copy.copyMessages(origine, lot, dossier, true, null, true, true);
    }
  }
}

function debloquerExpediteurs(messages) {
  for (const message of messages) {
    const { liste, filtre } = filtreDesBloques(serveurDeMessage(message));
    const adresse = adresseDe(message);
    const reste = filtre?.searchTerms.filter(x => x.attrib != Ci.nsMsgSearchAttrib.Sender || x.value.str.toLowerCase() != adresse);
    if (!reste || reste.length == filtre.searchTerms.length) {
      continue;
    }
    if (reste.length) {
      filtre.searchTerms = reste;
    } else {
      liste.removeFilter(filtre); // sans condition, un filtre prendrait tout le courrier
    }
    liste.saveToDefaultFile();
  }
}

/** La ligne « Bloquer » ou « Débloquer », pour le clic droit et le ruban. */
function ligneBloquer(win, t, choisis) {
  const { element } = outilsMenu(win.document);
  const e = element("", "person_prohibited_16_regular", "var(--ol-rouge)", () => (e.olBloque ? debloquerExpediteurs(choisis()) : bloquerExpediteurs(win, choisis(), t)));
  e.actualiser = () => {
    const messages = choisis();
    e.olBloque = estBloque(messages);
    e.setAttribute("label", t(e.olBloque ? "unblockSender" : "blockSender"));
    e.disabled = !e.olBloque && !peutBloquer(messages);
  };
  e.actualiser();
  return e;
}
