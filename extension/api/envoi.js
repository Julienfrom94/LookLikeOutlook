/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Annuler l'envoi : après « Envoyer », la fenêtre de rédaction disparaît et une petite case, en bas à droite de la
 * fenêtre principale, compte les secondes. L'attente se place après toutes les questions de Thunderbird (objet vide,
 * pièce jointe oubliée…) et avant le départ. La fenêtre est cachée et verrouillée, jamais fermée : le message est
 * toujours là. Elle revient si on annule, si on quitte, si la fenêtre principale se ferme, ou si l'envoi pose une question
 * ou échoue. Sans fenêtre principale visible, elle reste ouverte et la case s'affiche dans son coin. */

/* global Services, Ci, ChromeUtils */

var PREF_DELAI = "extensions.modernribbon.delaiEnvoi"; // en secondes ; 0 : envoi immédiat
var DELAIS = [0, 5, 10, 20, 30];
var delaiEnvoi = () => Math.min(60, Math.max(0, Services.prefs.getIntPref(PREF_DELAI, 10)));

/** Ajoute une case en bas à droite d'une fenêtre ; plusieurs envois s'empilent. */
function poserCaseEnvoi(hote, t, { objet, annuler, partir }) {
  const doc = hote.document;
  const creer = (nom, classe, texte = "") => {
    const e = doc.createElementNS("http://www.w3.org/1999/xhtml", nom);
    e.className = classe;
    e.textContent = texte;
    if (nom == "button") {
      e.type = "button";
    }
    return e;
  };
  let pile = doc.getElementById("ol-envois");
  if (!pile) {
    pile = creer("div", "");
    pile.id = "ol-envois";
    (doc.body ?? doc.documentElement).append(pile);
  }
  const boite = creer("div", "ol-attente");
  boite.setAttribute("role", "alertdialog");
  const textes = creer("div", "ol-envoi-textes");
  const compte = creer("span", "ol-envoi-compte");
  textes.append(compte, creer("span", "ol-envoi-objet", objet));
  boite.ariaLabelledByElements = [textes];
  const retour = creer("button", "ol-envoi-annuler", t("undo"));
  const envoi = creer("button", "ol-envoi-partir");
  for (const [bouton, nom, agir] of [[retour, t("undoSend"), annuler], [envoi, t("sendNow"), partir]]) {
    bouton.title = nom;
    bouton.setAttribute("aria-label", nom);
    bouton.addEventListener("click", agir);
  }
  const jauge = creer("span", "ol-envoi-jauge");
  boite.append(textes, retour, envoi, jauge);
  boite.addEventListener("keydown", event => {
    if (event.key == "Escape") {
      event.preventDefault();
      event.stopPropagation();
      annuler();
    }
  });
  pile.append(boite);
  const avant = doc.activeElement;
  retour.focus();
  return {
    dire(texte, part) {
      if (compte.textContent != texte) {
        compte.textContent = texte;
      }
      jauge.style.inlineSize = `${part * 100}%`;
    },
    enlever() {
      const active = boite.contains(doc.activeElement);
      boite.remove();
      if (!pile.childElementCount) {
        pile.remove();
      }
      active && avant?.isConnected && avant.focus(); // la personne n'a rien touché : elle retrouve sa place
    },
  };
}

function creerDelaiEnvoi(win, t, { annuler, envelopper }) {
  const doc = win.document;
  // Les minuteries d'une fenêtre cachée sont ralenties : celles-ci ne dépendent d'aucune fenêtre.
  const { setInterval, clearInterval } = ChromeUtils.importESModule("resource://gre/modules/Timer.sys.mjs");
  let finir = null; // pendant l'attente : finir(true) envoie, finir(false) rend le message
  const cachee = () => doc.documentElement.hasAttribute("ol-cachee"); // la propriété « visibility » se dit toujours vraie

  const visible = oui => {
    win.docShell.treeOwner.QueryInterface(Ci.nsIBaseWindow).visibility = oui;
    doc.documentElement.toggleAttribute("ol-cachee", !oui);
  };
  const montrer = () => {
    if (!win.closed && cachee()) {
      visible(true);
      win.focus();
    }
  };
  /** La fenêtre principale, si on y verrait la case. En plein écran, cacher la rédaction laisserait un écran vide. */
  const trouverHote = () => {
    const hote = Services.wm.getMostRecentWindow("mail:3pane");
    return hote && hote.windowState != hote.STATE_MINIMIZED && !win.fullScreen ? hote : null;
  };

  /** Montre la case ; la promesse dit s'il faut envoyer. */
  const attendre = secondes => new Promise(suite => {
    const fin = Date.now() + secondes * 1000;
    let hote = trouverHote();
    let boite = null;
    const dire = () => {
      const reste = fin - Date.now();
      boite.dire(t("undoSending", String(Math.max(Math.ceil(reste / 1000), 1))), Math.max(0, reste / secondes / 1000));
      if (reste <= 0) {
        finir(true);
      } else if (!win.gWindowLocked) {
        win.ToggleWindowLock(true); // un enregistrement automatique vient de la déverrouiller
      }
    };
    const poser = () => {
      boite = poserCaseEnvoi(hote ?? win, t, { objet: doc.getElementById("msgSubject").value, annuler: () => finir?.(false), partir: () => finir?.(true) });
      hote?.addEventListener("unload", surFermeture, { once: true });
    };
    const surFermeture = () => {
      hote = null;
      montrer();
      poser();
      dire();
    };
    win.ToggleWindowLock(true);
    finir = envoyer => {
      finir = null;
      clearInterval(horloge);
      hote?.removeEventListener("unload", surFermeture);
      boite.enlever();
      envoyer || montrer();
      win.ToggleWindowLock(false); // Thunderbird la verrouille lui-même pour envoyer
      envoyer || doc.getElementById("messageEditor").focus();
      suite(envoyer);
    };
    const horloge = setInterval(dire, 200);
    if (hote) {
      visible(false);
      hote.focus();
    }
    poser();
    dire();
  });

  // Pendant l'envoi, la fenêtre reste cachée. Une question ou une erreur de Thunderbird s'affiche devant elle : on la ramène avant.
  const surDialogue = dialogue => {
    dialogue.addEventListener("DOMContentLoaded", () => {
      if (dialogue.opener == win && !dialogue.document.documentURI.endsWith("/sendProgress.xhtml")) {
        montrer();
      }
    }, { once: true });
  };
  const veilleur = (sujet, signal) => signal == "domwindowopened" && cachee() && surDialogue(sujet);
  Services.ww.registerNotification(veilleur);
  const oublier = () => Services.ww.unregisterNotification(veilleur);
  win.addEventListener("unload", oublier, { once: true });

  const MODES = Ci.nsIMsgCompDeliverMode;
  annuler.push(
    envelopper(win, "CompleteGenericSendMessage", avant => async function (mode, ...reste) {
      const secondes = delaiEnvoi();
      if (!secondes || finir || (mode != MODES.Now && mode != MODES.Background)) {
        return avant.call(this, mode, ...reste);
      }
      if (!(await attendre(secondes))) {
        throw new Error("envoi annulé par la personne"); // Thunderbird rend alors la main, comme pour ses propres questions
      }
      if (Services.io.offline) {
        mode = MODES.Later; // connexion perdue entre-temps : boîte d'envoi
      }
      try {
        return await avant.call(this, mode, ...reste);
      } finally {
        // Parti : Thunderbird ferme la fenêtre. Toujours là et déverrouillée : l'envoi n'a pas eu lieu, le message revient.
        const suivi = setInterval(() => {
          if (win.closed || !cachee()) {
            clearInterval(suivi);
          } else if (!win.gWindowLocked) {
            clearInterval(suivi);
            montrer();
          }
        }, 500);
      }
    }),
    // Quitter pendant l'attente : rien ne part, et Thunderbird propose d'enregistrer.
    envelopper(win, "ComposeCanClose", avant => function (...args) {
      if (finir) {
        finir(false);
        win.gContentChanged = true;
      }
      montrer();
      return avant.apply(this, args);
    }),
    () => finir?.(false),
    montrer,
    oublier,
    () => win.removeEventListener("unload", oublier)
  );
}
