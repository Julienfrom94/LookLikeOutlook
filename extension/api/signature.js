/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Choisir sa signature : celles des comptes de Thunderbird, et d'autres enregistrées à partir d'un texte choisi
 * dans un message. Ces dernières sont dans un fichier du profil et restent après la suppression de l'extension. */

/* global MailServices, Services, Ci, Cc, IOUtils, PathUtils */

const FICHIER_SIGNATURES = "looklikeoutlook-signatures.json"; // [{ nom, html }]
const cheminSignatures = () => PathUtils.join(PathUtils.profileDir, FICHIER_SIGNATURES);
async function lireSignatures() {
  if (!(await IOUtils.exists(cheminSignatures()))) {
    return [];
  }
  const liste = await IOUtils.readJSON(cheminSignatures()); // illisible : l'erreur remonte, on n'écrase pas le fichier
  return Array.isArray(liste) ? liste.filter(s => s?.nom && s.html) : [];
}
const ecrireSignatures = liste => IOUtils.writeJSON(cheminSignatures(), liste, { tmpPath: `${cheminSignatures()}.tmp` });

const enHtml = texte => texte.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]).replace(/\r?\n/g, "<br>");

/** La signature d'une identité, en HTML ; vide si elle n'en a pas. */
async function signatureDuCompte(identite) {
  const fichier = identite.attachSignature ? identite.signature : null;
  if (!fichier?.exists()) {
    return identite.attachSignature ? "" : identite.htmlSigFormat ? identite.htmlSigText : enHtml(identite.htmlSigText ?? "");
  }
  const type = fichier.leafName.split(".").at(-1).toLowerCase();
  const octets = await IOUtils.read(fichier.path);
  if (/^(png|jpe?g|gif|webp)$/.test(type)) {
    return `<img src="data:image/${type.replace("jpg", "jpeg")};base64,${octets.toBase64()}">`;
  }
  let texte;
  try {
    texte = new TextDecoder("utf-8", { fatal: true }).decode(octets);
  } catch (e) {
    texte = new TextDecoder("windows-1252").decode(octets);
  }
  return /^html?$/.test(type) ? texte : enHtml(texte);
}

/** Le « -- » au-dessus de la signature : le réglage de l'identité, sinon celui qui vaut pour toutes. */
const sansSeparateur = identite => {
  const lire = (cle, defaut) => Services.prefs.getBoolPref(`mail.identity.${cle}.suppress_signature_separator`, defaut);
  return lire(identite.key, lire("default", false));
};

function creerSignatures(win, t) {
  const doc = win.document;
  const outils = Cc["@mozilla.org/parserutils;1"].getService(Ci.nsIParserUtils);
  const dire = e => console.error("LookLikeOutlook:", e);

  /** Remplace la signature du message, en une seule étape d'annulation. « html » vide : plus de signature. */
  const poser = html => {
    const e = win.GetCurrentEditor();
    const page = e.document;
    const corps = page.body;
    const ancienne = [...corps.querySelectorAll(":scope > .moz-signature")].at(-1);
    let neuve = null;
    if (html) {
      neuve = page.createElement("div");
      neuve.className = "moz-signature"; // Thunderbird la reconnaît, et la remplace si on change d'expéditeur
      if (!sansSeparateur(win.gCurrentIdentity)) {
        neuve.append("-- ", page.createElement("br"));
      }
      if (win.gMsgCompose.composeHTML) {
        // Ni script ni formulaire : seulement de la mise en forme et des images.
        neuve.append(outils.parseFragment(html, Ci.nsIParserUtils.SanitizerAllowStyle | Ci.nsIParserUtils.SanitizerDropForms, false, null, neuve));
      } else {
        outils.convertToPlainText(html, Ci.nsIDocumentEncoder.OutputLFLineBreak, 0).trim().split("\n").forEach((l, i) => neuve.append(...(i ? [page.createElement("br")] : []), l));
      }
    }
    e.beginTransaction();
    try {
      if (ancienne) {
        neuve && e.insertNode(neuve, corps, [...corps.childNodes].indexOf(ancienne));
        e.deleteNode(ancienne);
      } else if (neuve) {
        // Au-dessus du message cité quand on écrit au-dessus, sinon tout en bas.
        const { replyOnTop, sigBottom } = win.gCurrentIdentity;
        const citation = win.olCitation?.isConnected ? win.olCitation : replyOnTop && !sigBottom && corps.querySelector(":scope > :is(.moz-cite-prefix, blockquote[type=cite], .moz-forward-container)");
        e.insertNode(neuve, corps, citation ? [...corps.childNodes].indexOf(citation) : corps.childNodes.length);
      }
    } finally {
      e.endTransaction();
    }
    win.gContentChanged = true;
    doc.getElementById("messageEditor").focus();
  };

  const choix = () => {
    const sel = win.GetCurrentEditor().selection;
    return sel.rangeCount && !sel.isCollapsed ? sel.getRangeAt(0) : null;
  };
  /** Le texte choisi, en HTML, avec ses images dedans : un lien vers un fichier ne marcherait plus ailleurs. */
  const lireChoix = async () => {
    const boite = win.GetCurrentEditor().document.createElement("div");
    boite.append(choix().cloneContents());
    for (const img of boite.querySelectorAll("img[src]")) {
      if (!/^(data|https?):/.test(img.src)) {
        const image = await (await win.fetch(img.src)).blob();
        img.src = await new Promise((oui, non) => {
          const lecteur = new win.FileReader();
          lecteur.onload = () => oui(lecteur.result);
          lecteur.onerror = () => non(lecteur.error);
          lecteur.readAsDataURL(image);
        });
      }
    }
    return boite.innerHTML;
  };
  const enregistrer = async () => {
    const html = await lireChoix();
    const nom = { value: "" };
    if (!Services.prompt.prompt(win, t("sigButton"), t("sigName"), nom, null, {}) || !nom.value.trim()) {
      return;
    }
    const liste = await lireSignatures();
    const neuve = { nom: nom.value.trim(), html };
    const rang = liste.findIndex(s => s.nom == neuve.nom);
    if (rang < 0) {
      liste.push(neuve);
    } else if (Services.prompt.confirm(win, t("sigButton"), t("sigExists", neuve.nom))) {
      liste[rang] = neuve;
    } else {
      return;
    }
    await ecrireSignatures(liste);
  };
  const supprimer = async nom => {
    if (Services.prompt.confirm(win, t("sigButton"), t("sigAsk", nom))) {
      await ecrireSignatures((await lireSignatures()).filter(s => s.nom != nom));
    }
  };

  return async ancre => {
    const { element, sousMenu, trait } = outilsMenu(doc);
    const siennes = await lireSignatures().catch(e => (dire(e), []));
    const comptes = [];
    for (const identite of MailServices.accounts.allIdentities) {
      const html = await signatureDuCompte(identite).catch(e => (dire(e), ""));
      html && comptes.push(element(identite.identityName || identite.email, "person_16_regular", null, () => poser(html)));
    }
    const garder = element(t("sigSave"), "add_16_regular", null, () => enregistrer().catch(dire));
    garder.disabled = !choix();
    const oter = sousMenu(t("sigDelete"), "delete_16_regular", null, ...siennes.map(s => element(s.nom, null, null, () => supprimer(s.nom).catch(dire))));
    oter.hidden = !siennes.length;
    doc.getElementById("ol-menu-signature")?.remove();
    const menu = doc.createXULElement("menupopup");
    menu.id = "ol-menu-signature";
    menu.setAttribute("ol-menu", "");
    menu.append(...siennes.map(s => element(s.nom, "signature_16_regular", "var(--ol-bleu)", () => poser(s.html))), trait(), ...comptes, trait(), element(t("sigNone"), null, null, () => poser("")), trait(), garder, oter);
    rangerTraits(menu);
    menu.addEventListener("popuphidden", event => event.target == menu && menu.remove());
    doc.getElementById("mainPopupSet").append(menu);
    menu.openPopup(ancre, "after_start");
  };
}
