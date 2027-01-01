/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Annuler l'envoi : après « Envoyer », le message attend quelques secondes derrière un bandeau.
 * L'attente se place après toutes les questions de Thunderbird (objet vide, pièce jointe oubliée…) et avant
 * le départ. La fenêtre reste ouverte et verrouillée : rien ne peut se perdre, même si Thunderbird se ferme. */

/* global Services, Ci */

var PREF_DELAI = "extensions.modernribbon.delaiEnvoi"; // en secondes ; 0 : envoi immédiat
var DELAIS = [0, 5, 10, 20, 30];
var delaiEnvoi = () => Math.min(60, Math.max(0, Services.prefs.getIntPref(PREF_DELAI, 10)));

function creerDelaiEnvoi(win, t, { annuler, envelopper }) {
  const doc = win.document;
  const html = (nom, classe, texte = "") => {
    const e = doc.createElementNS("http://www.w3.org/1999/xhtml", nom);
    e.className = classe;
    e.textContent = texte;
    if (nom == "button") {
      e.type = "button";
    }
    return e;
  };
  let finir = null; // pendant l'attente : finir(true) envoie, finir(false) rend le message

  /** Montre le bandeau ; la promesse dit s'il faut envoyer. */
  const attendre = secondes => new Promise(suite => {
    const bandeau = html("div", "");
    bandeau.id = "ol-envoi-attente";
    bandeau.setAttribute("role", "alertdialog");
    const compte = html("span", "ol-envoi-compte");
    compte.id = "ol-envoi-compte";
    bandeau.setAttribute("aria-labelledby", compte.id);
    const retour = html("button", "ol-envoi-annuler", t("undoSend"));
    const partir = html("button", "ol-envoi-partir", t("sendNow"));
    const jauge = html("span", "ol-envoi-jauge");
    bandeau.append(compte, retour, partir, jauge);
    const fin = Date.now() + secondes * 1000;
    const dire = () => {
      const reste = Math.ceil((fin - Date.now()) / 1000);
      const texte = t("undoSending", String(Math.max(reste, 1)));
      if (compte.textContent != texte) {
        compte.textContent = texte;
      }
      jauge.style.inlineSize = `${Math.max(0, (fin - Date.now()) / secondes / 10)}%`;
      if (reste <= 0) {
        finir(true);
      } else if (!win.gWindowLocked) {
        win.ToggleWindowLock(true); // un enregistrement automatique vient de la déverrouiller
      }
    };
    const surTouche = event => {
      if (event.key == "Escape") {
        event.preventDefault();
        event.stopPropagation();
        finir(false);
      }
    };
    win.ToggleWindowLock(true);
    finir = envoyer => {
      finir = null;
      win.clearInterval(horloge);
      win.removeEventListener("keydown", surTouche, true);
      bandeau.remove();
      win.ToggleWindowLock(false); // Thunderbird la verrouille lui-même pour envoyer
      envoyer || doc.getElementById("messageEditor").focus();
      suite(envoyer);
    };
    const horloge = win.setInterval(dire, 200);
    win.addEventListener("keydown", surTouche, true);
    retour.addEventListener("click", () => finir?.(false));
    partir.addEventListener("click", () => finir?.(true));
    doc.getElementById("messageArea").append(bandeau);
    dire();
    retour.focus();
  });

  const MODES = Ci.nsIMsgCompDeliverMode;
  annuler.push(
    envelopper(win, "CompleteGenericSendMessage", avant => async function (mode, ...reste) {
      const secondes = delaiEnvoi();
      if (secondes && !finir && (mode == MODES.Now || mode == MODES.Background)) {
        if (!(await attendre(secondes))) {
          throw new Error("envoi annulé par la personne"); // Thunderbird rend alors la main, comme pour ses propres questions
        }
        if (Services.io.offline) {
          mode = MODES.Later; // connexion perdue entre-temps : boîte d'envoi
        }
      }
      return avant.call(this, mode, ...reste);
    }),
    // Fermer la fenêtre ou quitter pendant l'attente : rien ne part, et Thunderbird propose d'enregistrer.
    envelopper(win, "ComposeCanClose", avant => function (...args) {
      if (finir) {
        finir(false);
        win.gContentChanged = true;
      }
      return avant.apply(this, args);
    }),
    () => finir?.(false)
  );
}
