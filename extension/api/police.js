/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Fenêtre « Police » : police, style, taille, couleurs, soulignement, effets, espacement.
 * Gras, police, couleur… s'écrivent en HTML simple, le reste devient un style posé sur le
 * texte choisi. Seuls les champs modifiés s'appliquent, en une étape annulable ; ils se voient
 * aussitôt dans le message, avant même de valider. */

const REPERE = "\u200b";

function creerPolice(win, t, { palette, html, grillesCouleurs }) {
  const doc = win.document;
  const editeur = () => win.GetCurrentEditor();
  const vue = () => editeur().document.defaultView;
  const corps = () => editeur().document.body;
  const PX_PT = 0.75;
  const arrondi = x => Number(x.toFixed(1)) || 0;
  const hexa = c => {
    const n = c.match(/[\d.]+/g)?.map(Number);
    return n && n[3] !== 0 ? `#${n.slice(0, 3).map(x => Math.round(x).toString(16).padStart(2, "0")).join("")}` : "";
  };
  const parents = function* (x) {
    for (; x && x.tagName != "BODY"; x = x.parentElement) {
      yield x;
    }
  };
  const enLigne = x => /^inline/.test(vue().getComputedStyle(x).display);

  // ---- Lire
  /** Un exposant est plus petit que le texte où il est posé : c'est la taille de ce texte qui compte. */
  const tailleDe = e => {
    let x = e;
    for (const q of parents(e)) {
      if (/^SU[BP]$/.test(q.tagName) && !q.style.fontSize) {
        x = q.parentElement;
      } else if (q.style.fontSize || q.getAttribute("size") || !enLigne(q)) {
        break;
      }
    }
    return vue().getComputedStyle(x).fontSize;
  };
  const lire = n => {
    const e = n.nodeType == 1 ? n : n.parentElement;
    const c = vue().getComputedStyle(e);
    const base = vue().getComputedStyle(corps());
    const v = {
      police: c.fontFamily == base.fontFamily ? "" : c.fontFamily.split(",")[0].replace(/["']/g, "").trim(),
      style: (c.fontWeight >= 600 ? "bold" : "") + (c.fontStyle == "normal" ? "" : "italic") || "normal",
      taille: arrondi(parseFloat(tailleDe(e)) * PX_PT),
      couleur: c.color == base.color ? "auto" : hexa(c.color),
      soul: "none",
      soulCouleur: "auto",
      barre: false,
      expo: false,
      indice: false,
      petites: c.fontVariantCaps == "small-caps",
      capitales: c.textTransform == "uppercase",
      pos: "normal",
      posDe: 0,
    };
    const esp = arrondi((parseFloat(c.letterSpacing) || 0) * PX_PT);
    v.esp = esp > 0 ? "wide" : esp < 0 ? "narrow" : "normal";
    v.espDe = Math.abs(esp);
    for (const x of parents(e)) {
      if (!enLigne(x)) {
        break;
      }
      const s = vue().getComputedStyle(x);
      if (v.soul == "none" && s.textDecorationLine.includes("underline")) {
        v.soul = s.textDecorationStyle.replace("solid", "single");
        v.soulCouleur = s.textDecorationColor == s.color ? "auto" : hexa(s.textDecorationColor);
      }
      v.barre ||= s.textDecorationLine.includes("line-through");
      v.expo ||= s.verticalAlign == "super";
      v.indice ||= s.verticalAlign == "sub";
      if (v.pos == "normal" && /px$/.test(s.verticalAlign) && parseFloat(s.verticalAlign)) {
        const p = arrondi(parseFloat(s.verticalAlign) * PX_PT);
        v.pos = p > 0 ? "raised" : "lowered";
        v.posDe = Math.abs(p);
      }
    }
    return v;
  };
  const textes = () => {
    const pris = [...noeudsChoisis(editeur())];
    const liste = pris.filter(n => n.nodeType == 3);
    if (liste.length || pris.length) {
      return liste.length ? liste : pris.map(n => n.parentElement);
    }
    const r = editeur().selection.getRangeAt(0);
    const c = r.startContainer;
    return [c.nodeType == 1 ? c.childNodes[r.startOffset] ?? c : c].map(n => (n.nodeType == 1 && n.tagName == "BR" ? n.parentElement : n));
  };

  // ---- Écrire
  /*
   * On ne touche pas au message morceau par morceau : l'éditeur fusionne les textes voisins et
   * supprime les balises vides en cours de route. Chaque suite de texte concernée est copiée,
   * la copie est mise en forme à part, puis elle prend la place de l'original.
   */
  const GROUPES = {
    police: { attribut: "face", css: ["font-family"], balises: [] },
    couleur: { attribut: "color", css: ["color"], balises: [] },
    taille: { attribut: "size", css: ["font-size"], balises: ["BIG", "SMALL"] },
    style: { css: ["font-weight", "font-style"], balises: ["B", "STRONG", "I", "EM"] },
    trait: { css: ["text-decoration"], balises: ["U", "INS", "S", "STRIKE", "DEL"] },
    hauteur: { css: ["vertical-align"], balises: ["SUP", "SUB"] },
    petites: { css: ["font-variant"], balises: [] },
    capitales: { css: ["text-transform"], balises: [] },
    esp: { css: ["letter-spacing"], balises: [] },
  };
  const GROUPE_DE = { soul: "trait", soulCouleur: "trait", barre: "trait", expo: "hauteur", indice: "hauteur", pos: "hauteur", posDe: "hauteur", espDe: "esp" };
  // Ces balises n'ont pas d'allure à elles, ou une allure que l'on sait retirer : on peut les entourer.
  const SIMPLES = new Set(["SPAN", "FONT", ...Object.values(GROUPES).flatMap(g => g.balises)]);
  const FIXE = "code, tt, kbd, samp";
  const PENCHE = "cite, var, dfn, address";

  const feuilles = x => {
    const marche = x.ownerDocument.createTreeWalker(x, 5);
    const liste = [];
    while (marche.nextNode()) {
      const n = marche.currentNode;
      if (n.nodeType == 3 ? n.data : !n.firstChild && !SIMPLES.has(n.tagName)) {
        liste.push(n);
      }
    }
    return liste;
  };
  const porte = (x, g) => g.balises.includes(x.tagName) || (g.attribut && x.tagName == "FONT" && x.hasAttribute(g.attribut)) || g.css.some(p => x.style.getPropertyValue(p));
  const retirer = (x, groupes) => {
    let balise = x.tagName;
    for (const g of groupes) {
      g.css.forEach(p => x.style.removeProperty(p));
      if (g.attribut && balise == "FONT") {
        x.removeAttribute(g.attribut);
      }
      if (g.balises.includes(balise)) {
        balise = "SPAN";
      }
    }
    if (!x.getAttribute("style")) {
      x.removeAttribute("style");
    }
    if (/^(SPAN|FONT)$/.test(balise) && !x.attributes.length) {
      x.replaceWith(...x.childNodes);
    } else if (balise != x.tagName) {
      const s = x.ownerDocument.createElement("span");
      for (const { name, value } of x.attributes) {
        s.setAttribute(name, value);
      }
      s.append(...x.childNodes);
      x.replaceWith(s);
    }
  };
  /** Coupe une balise en deux juste avant une de ses feuilles. */
  const couper = (a, feuille) => {
    for (let n = feuille; ; ) {
      const p = n.parentNode;
      const q = p.cloneNode(false);
      q.removeAttribute("id");
      while (n) {
        const suivant = n.nextSibling;
        q.append(n);
        n = suivant;
      }
      p.after(q);
      if (!p.firstChild && p != a) {
        p.remove();
      }
      if (p == a) {
        p.firstChild || p.remove();
        return;
      }
      n = q;
    }
  };

  /** Où en est la sélection, en nombre de caractères depuis le début du message : la mise en forme n'y change rien. */
  const compter = (n, i) => {
    const r = editeur().document.createRange();
    r.setStart(corps(), 0);
    r.setEnd(n, i);
    return r.toString().length;
  };
  const situer = (nombre, fin) => {
    let dernier = null;
    for (const n of noeudsTexte(corps())) {
      if (n.length && (fin ? nombre <= n.length : nombre < n.length)) {
        return [n, nombre];
      }
      nombre -= n.length;
      dernier = n.length ? n : dernier;
    }
    return dernier && [dernier, dernier.length];
  };

  /** Sans sélection, c'est le mot sous le curseur ; à défaut, ce qu'on va taper. */
  const morceaux = pourVoir => {
    const e = editeur();
    const r = e.selection.getRangeAt(0);
    if (r.collapsed) {
      let { startContainer: n, startOffset: i } = r;
      if (n.nodeType == 3) {
        const avant = n.data.slice(0, i).match(/[\p{L}\p{M}\p{N}_’'-]*$/u)[0].length;
        const apres = n.data.slice(i).match(/^[\p{L}\p{M}\p{N}_’'-]*/u)[0].length;
        if (avant && apres) {
          return new Map([[n, [i - avant, i + apres]]]);
        }
      }
      if (pourVoir) {
        return new Map(); // rien d'écrit, rien à montrer
      }
      if (n.nodeType != 3 || n.data[i - 1] != REPERE) {
        e.insertText(REPERE); // un caractère invisible qui porte la mise en forme
        ({ startContainer: n, startOffset: i } = e.selection.getRangeAt(0));
      }
      return new Map([[n, [i - 1, i]]]);
    }
    const pris = new Map();
    for (let k = 0; k < e.selection.rangeCount; k++) {
      const q = e.selection.getRangeAt(k);
      for (const n of feuilles(corps())) {
        if (!q.intersectsNode(n)) {
          continue;
        }
        const debut = n == q.startContainer ? q.startOffset : 0;
        const fin = n == q.endContainer ? q.endOffset : n.nodeType == 3 ? n.length : 1;
        if (n.nodeType == 3 ? fin > debut : q.comparePoint(n.parentNode, [...n.parentNode.childNodes].indexOf(n)) == 0 && !(n.parentNode == q.endContainer && [...n.parentNode.childNodes].indexOf(n) >= q.endOffset)) {
          pris.set(n, [debut, fin]);
        }
      }
    }
    return pris;
  };

  /** Regroupe ce qui est pris par suites de voisins dans un même paragraphe. */
  const suites = pris => {
    const parBloc = new Map();
    for (const n of pris.keys()) {
      let haut = n;
      while (haut.parentElement.tagName != "BODY" && enLigne(haut.parentElement)) {
        haut = haut.parentElement;
      }
      const bloc = haut.parentElement;
      parBloc.has(bloc) || parBloc.set(bloc, []);
      parBloc.get(bloc).push([haut, n]);
    }
    const liste = [];
    /** Une espace entre deux mots compte, un retour à la ligne entre deux paragraphes du code non. */
    const visible = n => {
      const r = n.ownerDocument.createRange();
      r.selectNodeContents(n);
      return [...r.getClientRects()].some(c => c.width > 0);
    };
    const voisin = (n, sens) => {
      const v = n[sens];
      return v && (v.nodeType != 1 || v.tagName == "BR" || enLigne(v)) ? v : null;
    };
    for (const [bloc, couples] of parBloc) {
      if (!/^(TABLE|TBODY|THEAD|TFOOT|TR|UL|OL|DL)$/.test(bloc.tagName)) {
        let s = null;
        for (const [haut, n] of couples) {
          if (s && s.noeuds.includes(haut)) {
            s.pris.push(n);
            continue;
          }
          const pont = [];
          for (let v = s && voisin(s.noeuds.at(-1), "nextSibling"); v; v = voisin(v, "nextSibling")) {
            pont.push(v);
            if (v == haut) {
              break;
            }
          }
          if (s && pont.at(-1) == haut) {
            s.noeuds.push(...pont);
            s.pris.push(n);
          } else {
            s = { bloc, noeuds: [haut], pris: [n] };
            liste.push(s);
          }
        }
      }
    }
    return liste.filter(s => {
      const plein = s.pris.some(n => n.nodeType == 3 && (n.data.trim() || visible(n)));
      const vide = !s.bloc.textContent.trim() && s.pris.some(n => n.tagName == "BR");
      // Un texte collé à un autre serait fusionné avec lui : ils partent ensemble.
      for (let v; (v = s.noeuds[0].previousSibling)?.nodeType == 3 && s.noeuds[0].nodeType == 3; ) {
        s.noeuds.unshift(v);
      }
      for (let v; (v = s.noeuds.at(-1).nextSibling)?.nodeType == 3 && s.noeuds.at(-1).nodeType == 3; ) {
        s.noeuds.push(v);
      }
      return plein || vide;
    });
  };

  /** Le résultat voulu pour un texte : ce qu'il a, plus ce qu'on change. */
  const viser = (n, voulu) => {
    const v = lire(n);
    const lien = !!n.parentElement?.closest("a");
    const vu = v.soul;
    const redit = "soul" in voulu || "soulCouleur" in voulu;
    if (vu == "single" && lien && !redit) {
      v.soul = "none"; // c'est le trait du lien lui-même
    }
    const f = { ...v, ...voulu };
    f.tailleVue = arrondi(parseFloat(vue().getComputedStyle(n.nodeType == 1 ? n : n.parentElement).fontSize) * PX_PT);
    f.fixe = !!n.parentElement?.closest(`${FIXE}, pre`);
    f.lienNu = lien && (redit || vu == "none"); // le lien perd le sien : on l'enlève, ou on en dessine un autre
    if ("pos" in voulu || "posDe" in voulu) {
      if (f.pos != "normal" && f.posDe && !voulu.expo && !voulu.indice) {
        f.expo = f.indice = false;
      }
    } else if (voulu.expo || voulu.indice) {
      f.pos = "normal";
    }
    f.expo &&= !voulu.indice;
    f.indice &&= !f.expo;
    return f;
  };

  const mettreEnForme = (racine, choisis, touches, ctx, base) => {
    const groupes = [...touches].map(g => GROUPES[g]);
    const toutes = feuilles(racine);
    // 1. Une balise à retirer qui déborde de la sélection est coupée au bord.
    for (let encore = true; encore; ) {
      encore = false;
      for (const x of racine.querySelectorAll("*")) {
        if (groupes.some(g => porte(x, g))) {
          const f = feuilles(x);
          const i = f.findIndex((n, k) => k && choisis.has(n) != choisis.has(f[k - 1]));
          if (i > 0) {
            couper(x, f[i]);
            encore = true;
            break;
          }
        }
      }
    }
    // 2. L'ancienne mise en forme s'en va.
    for (const x of [...racine.querySelectorAll("*")].reverse()) {
      const f = feuilles(x);
      if (f.length && f.every(n => choisis.has(n)) && groupes.some(g => porte(x, g))) {
        retirer(x, groupes);
      }
    }
    if (touches.has("trait")) {
      for (const a of racine.querySelectorAll("a")) {
        const f = feuilles(a);
        if (f.length && f.every(n => choisis.get(n)?.lienNu)) {
          a.style.setProperty("text-decoration", "none");
        }
      }
    }
    // 3. La nouvelle entoure les plus grands morceaux possibles.
    const cle = new Map();
    for (const n of toutes) {
      const f = choisis.get(n);
      if (f && n.nodeType == 3) {
        cle.set(n, JSON.stringify([touches.has("trait") && [f.barre, f.soul, f.soul != "none" && f.soulCouleur], touches.has("hauteur") && [f.expo, f.indice, f.pos, f.posDe], touches.has("police") && !touches.has("taille") && f.fixe && f.tailleVue]));
      }
    }
    const entourer = (noeuds, f, dans) => {
      const doc2 = racine.ownerDocument;
      const police = {};
      const css = {};
      const balises = [];
      const fixe = !!dans.closest(FIXE);
      if (touches.has("police")) {
        if (f.police) {
          police.face = f.police;
        } else if (fixe || ctx.fontFamily != base.fontFamily) {
          css["font-family"] = base.fontFamily;
        }
      }
      if (touches.has("couleur")) {
        if (f.couleur != "auto") {
          police.color = f.couleur;
        } else if (ctx.color != base.color && !dans.closest("a")) {
          css.color = hexa(base.color);
        }
      }
      if (touches.has("hauteur")) {
        if (f.expo || f.indice) {
          balises.push(f.expo ? "sup" : "sub");
        } else if (f.pos != "normal" && f.posDe) {
          css["vertical-align"] = `${f.pos == "raised" ? "" : "-"}${f.posDe}pt`;
        }
      }
      if (touches.has("style")) {
        if (f.style.includes("bold")) {
          balises.push("b");
        } else if (ctx.fontWeight >= 600) {
          css["font-weight"] = "normal";
        }
        if (f.style.includes("italic")) {
          balises.push("i");
        } else if (ctx.fontStyle != "normal" || dans.closest(PENCHE)) {
          css["font-style"] = "normal";
        }
      }
      if (touches.has("police") && !touches.has("taille") && (fixe || /monospace/.test(ctx.fontFamily))) {
        css["font-size"] = `${f.tailleVue}pt`; // la chasse fixe a sa propre taille, qu'un changement de police ferait bouger
      }
      if (touches.has("taille") && (fixe || dans.closest("sub, sup") || Math.abs(parseFloat(ctx.fontSize) * PX_PT - f.taille) > 0.06)) {
        css["font-size"] = `${f.taille}pt`;
      }
      if (touches.has("petites") && (f.petites || ctx.fontVariantCaps != "normal")) {
        css["font-variant"] = f.petites ? "small-caps" : "normal";
      }
      if (touches.has("capitales") && (f.capitales || ctx.textTransform != "none")) {
        css["text-transform"] = f.capitales ? "uppercase" : "none";
      }
      if (touches.has("esp")) {
        const v = f.esp == "normal" || !f.espDe ? "normal" : `${f.esp == "wide" ? "" : "-"}${f.espDe}pt`;
        if (v != "normal" || parseFloat(ctx.letterSpacing)) {
          css["letter-spacing"] = v;
        }
      }
      if (touches.has("trait")) {
        if (f.barre) {
          balises.push("strike");
        }
        if (f.soul == "single" && f.soulCouleur == "auto") {
          balises.push("u");
        } else if (f.soul != "none") {
          css["text-decoration"] = `underline ${f.soul.replace("single", "")} ${f.soulCouleur == "auto" ? "" : f.soulCouleur}`.replace(/ +/g, " ").trim();
        }
      }
      const unSeul = nom => (noeuds.length == 1 && noeuds[0].tagName == nom ? noeuds[0] : null);
      const habiller = nom => {
        const x = doc2.createElement(nom);
        noeuds[0].before(x);
        x.append(...noeuds);
        noeuds = [x];
        return x;
      };
      if (Object.keys(css).length) {
        const x = unSeul("SPAN") ?? habiller("span");
        Object.entries(css).forEach(([p, v]) => x.style.setProperty(p, v));
      }
      balises.reverse().forEach(habiller);
      if (Object.keys(police).length) {
        const x = unSeul("FONT") ?? habiller("font");
        Object.entries(police).forEach(([a, v]) => x.setAttribute(a, v));
      }
    };
    const parcourir = parent => {
      let suite = [];
      let cleSuite = null;
      let modele = null;
      const poser = () => {
        // Rien que des images : pas de quoi porter une police.
        if (modele) {
          entourer(suite, modele, parent);
        }
        suite = [];
        cleSuite = modele = null;
      };
      for (const n of [...parent.childNodes]) {
        const f = n.firstChild ? feuilles(n) : [n];
        const pris = f.filter(q => choisis.has(q));
        if (!pris.length) {
          if (f.length) {
            poser();
          }
          continue;
        }
        const cles = new Set(pris.map(q => cle.get(q)).filter(Boolean));
        const simple = !n.firstChild || (SIMPLES.has(n.tagName) && ![...n.querySelectorAll("*")].some(q => q.firstChild && !SIMPLES.has(q.tagName)));
        if (pris.length < f.length || !simple || cles.size > 1) {
          poser();
          parcourir(n);
          continue;
        }
        const [c] = cles;
        if (c && cleSuite && c != cleSuite) {
          poser();
        }
        cleSuite ??= c ?? null;
        suite.push(n);
        if (!modele || (c && !cle.has(modele.de))) {
          const q = pris.find(z => cle.has(z)) ?? (pris[0].tagName == "BR" && racine.textContent.trim() == "" ? pris[0] : null);
          modele = q ? { ...choisis.get(q), de: q } : modele;
        }
      }
      poser();
    };
    parcourir(racine);
  };

  const appliquer = voulu => {
    const e = editeur();
    doc.getElementById("messageEditor").focus();
    e.beginTransaction();
    try {
      ecrire(voulu, e);
    } finally {
      e.endTransaction();
    }
    win.gContentChanged = true;
  };
  /** Écrit avec l'éditeur, ou avec le crayon de l'aperçu. */
  const ecrire = (voulu, e, pourVoir) => {
    const touches = new Set(Object.keys(voulu).map(c => GROUPE_DE[c] ?? c));
    const pris = morceaux(pourVoir);
    const sel = editeur().selection;
    const seul = sel.isCollapsed;
    const r = sel.getRangeAt(0);
    const bouts = [[r.startContainer, r.startOffset], [r.endContainer, r.endOffset]].map(([n, i]) => ({ n, i, ou: compter(n, i) }));
    const base = vue().getComputedStyle(corps());
    // Tout est lu et préparé avant de toucher au message.
    const travaux = suites(pris).map(s => {
      const racine = editeur().document.createElement("span");
      const choisis = new Map();
      const paires = s.noeuds.flatMap(n => {
        const copie = n.cloneNode(true);
        racine.append(copie);
        const f = x => (x.firstChild ? feuilles(x) : [x]);
        const copies = f(copie);
        return f(n).map((x, k) => [x, copies[k]]);
      });
      for (const [n, c] of paires) {
        if (pris.has(n) && c) {
          let [debut, fin] = pris.get(n);
          let texte = c;
          if (n.nodeType == 3) {
            fin < n.length && c.splitText(fin);
            texte = debut ? c.splitText(debut) : c;
          }
          choisis.set(texte, viser(n, voulu));
        }
      }
      racine.querySelectorAll("[_moz_dirty]").forEach(x => x.removeAttribute("_moz_dirty")); // marque interne de l'éditeur
      const avant = racine.innerHTML;
      mettreEnForme(racine, choisis, touches, vue().getComputedStyle(s.bloc), base);
      racine.normalize();
      return { ...s, racine, change: racine.innerHTML != avant };
    });
    let bouge = false;
    for (const { bloc, noeuds, racine, change } of travaux) {
      if (!change) {
        continue;
      }
      bouge = true;
      const rang = n => [...bloc.childNodes].indexOf(n);
      const borne = editeur().document.createElement("br"); // sépare la copie de l'original, le temps de l'échange
      e.insertNode(borne, bloc, rang(noeuds[0]));
      for (const n of [...racine.childNodes]) {
        e.insertNode(n, bloc, rang(borne));
      }
      noeuds.forEach(n => n.isConnected && e.deleteNode(n));
      e.deleteNode(borne);
    }
    if (bouge) {
      const replacer = ({ n, i, ou }, fin) => (n.nodeType == 1 && n.isConnected && !travaux.some(q => q.change && q.bloc == n) && i <= n.childNodes.length ? [n, i] : situer(ou, fin));
      const b = replacer(bouts[1], true);
      const a = seul ? b : replacer(bouts[0], false);
      a && b && sel.setBaseAndExtent(...a, ...b);
    }
  };

  // ---- Le panneau
  const { champs, nombre, liste, groupe, lisible } = champsPanneau(doc, t, html);
  let polices = null;
  let depart = {};
  let voulues = {}; // ce que les listes et les couleurs montrent

  const virgule = () => win.Intl.NumberFormat(Services.locale.regionalPrefsLocales[0]).format(1.5)[1];
  /** Un champ avec sa liste dessous : on tape ou on choisit. */
  const combo = (cle, nom, valeurs, { filtre = false, libre = true } = {}) => {
    const l = html("div", `ol-f-combo ol-f-${cle}`);
    const x = html("input", "ol-champ");
    x.type = "text";
    x.readOnly = !libre;
    x.setAttribute("aria-label", t(nom));
    x.setAttribute("role", "combobox");
    const boite = html("div", "ol-f-liste");
    boite.tabIndex = -1; // les flèches du champ suffisent
    boite.setAttribute("role", "listbox");
    boite.setAttribute("aria-label", t(nom));
    l.append(html("span", "ol-p-nom", t(nom)), x, boite);
    let options = [];
    const garnir = paires => {
      options = paires.map(([valeur, texte, police]) => {
        const o = html("div", "ol-f-option", texte);
        o.setAttribute("role", "option");
        o.dataset.valeur = valeur;
        if (police) {
          o.style.fontFamily = `"${police}"`;
        }
        return o;
      });
      boite.replaceChildren(...options);
    };
    garnir(valeurs);
    const marquer = (valeur, montrer = true) => {
      for (const o of options) {
        const oui = o.dataset.valeur == String(valeur);
        o.setAttribute("aria-selected", oui);
        if (oui && montrer) {
          boite.scrollTop = o.offsetTop - boite.clientHeight / 2 + o.offsetHeight / 2;
        }
      }
    };
    const mettre = (valeur, texte = options.find(o => o.dataset.valeur == String(valeur))?.textContent ?? valeur ?? "") => {
      voulues[cle] = valeur;
      x.value = cle == "taille" ? String(texte).replace(".", virgule()) : texte;
      x.removeAttribute("ol-faux");
      marquer(valeur);
    };
    boite.addEventListener("click", event => {
      const o = event.target.closest(".ol-f-option");
      if (o) {
        mettre(cle == "taille" ? Number(o.dataset.valeur) : o.dataset.valeur);
        maj();
      }
    });
    x.addEventListener("input", () => {
      const s = x.value.trim();
      if (cle == "taille") {
        const n = Number(s.replace(",", "."));
        voulues.taille = n >= 1 && n <= 400 ? n : "";
        x.toggleAttribute("ol-faux", !!s && !voulues.taille);
        marquer(voulues.taille);
      } else if (filtre) {
        const o = s && (options.find(q => q.textContent.toLowerCase() == s.toLowerCase()) ?? options.find(q => q.textContent.toLowerCase().startsWith(s.toLowerCase())));
        voulues[cle] = o ? o.dataset.valeur : depart[cle];
        marquer(o ? o.dataset.valeur : null);
      }
      maj();
    });
    x.addEventListener("keydown", event => {
      const sens = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (sens) {
        event.preventDefault();
        let i = options.findIndex(o => o.getAttribute("aria-selected") == "true");
        if (i < 0 && voulues[cle] && cle == "taille") {
          i = options.findIndex(o => Number(o.dataset.valeur) > voulues.taille) - (sens > 0 ? 1 : 0); // entre deux tailles
        }
        const o = options[Math.min(options.length - 1, Math.max(0, i + sens))];
        mettre(cle == "taille" ? Number(o.dataset.valeur) : o.dataset.valeur);
        maj();
      }
    });
    x.addEventListener("blur", () => x.hasAttribute("ol-faux") || mettre(voulues[cle]));
    return { element: l, champ: x, garnir, mettre };
  };
  const cPolice = combo("police", "fontName", [], { filtre: true });
  const cStyle = combo("style", "fontStyle", ["normal", "italic", "bold", "bolditalic"].map(x => [x, t(`fontStyle_${x}`)]), { libre: false });
  const cTaille = combo("taille", "fontSize", [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72].map(n => [n, String(n)]));
  const trois = html("div", "ol-f-trois");
  trois.append(cPolice.element, cStyle.element, cTaille.element);

  // Couleurs : le bouton déplie la grille sous la rangée
  const grille = html("div", "ol-f-grille");
  const auto = html("button", "ol-palette-ligne ol-auto", t("autoColor"));
  grille.append(auto, ...grillesCouleurs());
  grille.hidden = true;
  let pour = "";
  const boutonCouleur = (cle, nom) => {
    const l = html("div", "ol-f-couleur");
    const b = html("button", "ol-f-bouton");
    b.setAttribute("aria-label", t(nom));
    b.addEventListener("click", () => {
      const ouvrir = grille.hidden || pour != cle;
      pour = ouvrir ? cle : "";
      grille.hidden = !ouvrir;
      maj();
    });
    l.append(html("span", "ol-p-nom", t(nom)), b);
    return [l, b];
  };
  const [lCouleur, bCouleur] = boutonCouleur("couleur", "fontColor");
  const [lSoulCouleur, bSoulCouleur] = boutonCouleur("soulCouleur", "underlineColor");
  grille.addEventListener("click", event => {
    const c = event.target == auto ? "auto" : event.target.dataset?.couleur;
    if (c) {
      voulues[pour] = c;
      if (pour == "soulCouleur" && champs.underline.value == "none") {
        champs.underline.value = "single";
      }
      const bouton = pour == "couleur" ? bCouleur : bSoulCouleur;
      grille.hidden = true;
      pour = "";
      maj();
      bouton.focus();
    }
  });
  const rangee = html("div", "ol-f-rangee");
  rangee.append(lCouleur, liste("underline", ["none", "single", "double", "dotted", "dashed", "wavy"].map(x => [x, t(`underline_${x}`)])), lSoulCouleur);

  const effets = html("div", "ol-f-effets");
  const cases = {};
  for (const [cle, nom] of [["barre", "strike"], ["petites", "smallCaps"], ["expo", "sup"], ["capitales", "allCaps"], ["indice", "sub"]]) {
    const l = html("label", "ol-f-case");
    const x = html("input", "");
    x.type = "checkbox";
    l.append(x, html("span", "", t(nom)));
    x.addEventListener("change", () => {
      const autre = { expo: "indice", indice: "expo", petites: "capitales", capitales: "petites" }[cle];
      if (x.checked && autre) {
        cases[autre].checked = cases[autre].indeterminate = false;
      }
      maj();
    });
    cases[cle] = x;
    effets.append(l);
  }
  const page1 = html("div", "ol-f-page");
  page1.append(trois, rangee, grille, html("div", "ol-palette-titre", t("fontEffects")), effets);
  const page2 = html("div", "ol-f-page");
  page2.append(
    ...groupe("charSpacing",
      liste("spacingKind", ["normal", "wide", "narrow"].map(x => [x, t(`spacing_${x}`)])), nombre("spacingBy", { max: 50, pas: 0.5, suffixe: "pt" }),
      liste("positionKind", ["normal", "raised", "lowered"].map(x => [x, t(`position_${x}`)])), nombre("positionBy", { max: 50, pas: 1, suffixe: "pt" }))
  );
  const onglets = html("div", "ol-f-onglets");
  onglets.setAttribute("role", "tablist");
  const pages = [["fontTab", page1], ["fontAdvanced", page2]].map(([cle, page]) => {
    const b = html("button", "ol-f-onglet", t(cle));
    b.setAttribute("role", "tab");
    page.setAttribute("role", "tabpanel");
    page.setAttribute("aria-label", t(cle));
    b.addEventListener("click", () => ouvrirPage(page));
    b.addEventListener("keydown", event => {
      if (/^Arrow(Left|Right)$/.test(event.key)) {
        event.preventDefault();
        const autre = pages.find(([q]) => q != b);
        ouvrirPage(autre[1]);
        autre[0].focus();
      }
    });
    onglets.append(b);
    return [b, page];
  });
  const ouvrirPage = page =>
    pages.forEach(([b, q]) => {
      q.hidden = q != page;
      b.setAttribute("aria-selected", q == page);
      b.tabIndex = q == page ? 0 : -1;
    });
  ouvrirPage(page1);

  const apercu = html("div", "ol-f-apercu");
  const exemple = html("span", "", "");
  apercu.setAttribute("aria-hidden", "true");
  apercu.append(exemple);
  const ok = html("button", "ol-valider", t("ok"));
  const non = html("button", "ol-secondaire", t("cancel"));
  const defaut = html("button", "ol-secondaire ol-p-defaut", t("paraReset"));
  const bas = html("div", "ol-palette-bas");
  bas.append(ok, non, defaut);
  const p = palette("ol-palette-police", onglets, page1, page2, html("div", "ol-palette-titre", t("preview")), apercu, bas);
  p.removeAttribute("noautofocus");

  const LISTES = { soul: "underline", esp: "spacingKind", pos: "positionKind" };
  const NOMBRES = { espDe: "spacingBy", posDe: "positionBy" };
  const saisie = () => {
    const v = { ...voulues };
    for (const [nom, cle] of Object.entries(LISTES)) {
      v[nom] = champs[cle].value;
    }
    for (const [nom, cle] of Object.entries(NOMBRES)) {
      v[nom] = champs[cle].value === "" || !lisible(champs[cle]) ? "" : Number(champs[cle].value);
    }
    for (const [nom, x] of Object.entries(cases)) {
      v[nom] = x.indeterminate ? "" : x.checked;
    }
    return v;
  };
  const maj = () => {
    const v = saisie();
    champs.spacingBy.disabled = !/wide|narrow/.test(v.esp);
    champs.positionBy.disabled = !/raised|lowered/.test(v.pos);
    for (const x of [champs.spacingBy, champs.positionBy]) {
      x.toggleAttribute("ol-faux", !lisible(x) && x.value != x.olDepart);
    }
    for (const [b, cle] of [[bCouleur, "couleur"], [bSoulCouleur, "soulCouleur"]]) {
      b.textContent = v[cle] == "auto" ? t("autoColor") : "";
      b.style.setProperty("--couleur", v[cle] == "auto" ? "var(--ol-encre)" : v[cle] || "transparent");
      b.setAttribute("aria-expanded", !grille.hidden && pour == cle);
    }
    const lignes = [v.soul && v.soul != "none" && "underline", v.barre && "line-through"].filter(Boolean).join(" ");
    exemple.style.cssText = "";
    Object.assign(exemple.style, {
      fontFamily: v.police ? `"${v.police}"` : "",
      fontWeight: v.style?.includes("bold") ? "bold" : "normal",
      fontStyle: v.style?.includes("italic") ? "italic" : "normal",
      fontSize: `${Math.min(30, (v.taille || 12) / PX_PT) * (v.expo || v.indice ? 0.75 : 1)}px`,
      color: v.couleur && v.couleur != "auto" ? v.couleur : "",
      textDecorationLine: lignes,
      textDecorationStyle: v.soul && !/none|single/.test(v.soul) ? v.soul : "",
      textDecorationColor: v.soulCouleur && v.soulCouleur != "auto" ? v.soulCouleur : "",
      fontVariant: v.petites ? "small-caps" : "",
      textTransform: v.capitales ? "uppercase" : "",
      letterSpacing: v.espDe && v.esp != "normal" ? `${v.esp == "wide" ? "" : "-"}${v.espDe}pt` : "",
      verticalAlign: v.expo ? "super" : v.indice ? "sub" : v.posDe && v.pos != "normal" ? `${v.pos == "raised" ? "" : "-"}${v.posDe}pt` : "",
    });
    essai.prevoir();
  };
  const listerPolices = () => {
    if (!polices) {
      const noms = Cc["@mozilla.org/gfx/fontenumerator;1"].createInstance(Ci.nsIFontEnumerator).EnumerateAllFonts();
      polices = noms.filter(n => !n.startsWith("."));
      cPolice.garnir([["", doc.getElementById("menu_fontFaceVarWidth")?.label ?? "—"], ...polices.map(n => [n, n, n])]);
    }
  };
  const remplir = () => {
    listerPolices();
    const vus = textes().map(lire);
    const commun = cle => (vus.every(v => v[cle] === vus[0][cle]) ? vus[0][cle] : undefined);
    voulues = {};
    cPolice.mettre(commun("police"));
    cStyle.mettre(commun("style"));
    cTaille.mettre(commun("taille"));
    voulues.couleur = commun("couleur") ?? "";
    voulues.soulCouleur = commun("soulCouleur") ?? "";
    for (const [nom, cle] of Object.entries(LISTES)) {
      const m = champs[cle];
      m.selectedItem = [...m.menupopup.children].find(i => i.value == commun(nom)) ?? null;
    }
    for (const [nom, cle] of Object.entries(NOMBRES)) {
      champs[cle].value = champs[cle].olDepart = commun(nom) || "";
    }
    for (const [nom, x] of Object.entries(cases)) {
      x.checked = commun(nom) === true;
      x.indeterminate = commun(nom) === undefined;
    }
    grille.hidden = true;
    pour = "";
    ouvrirPage(page1);
    exemple.textContent = vus.length && !editeur().selection.isCollapsed ? String(editeur().selection).trim().slice(0, 40) || t("sampleText") : t("sampleText");
    depart = saisie();
    maj();
  };
  const fermer = () => {
    p.hidePopup();
    doc.getElementById("messageEditor").focus();
  };
  /** Ce qui a changé depuis l'ouverture ; un champ vide ou illisible ne compte pas. */
  const voulu = () => {
    const v = saisie();
    const change = Object.fromEntries(Object.entries(v).filter(([nom, x]) => x !== depart[nom] && x !== undefined && (x !== "" || nom == "police")));
    if (v.soul == "none") {
      delete change.soulCouleur;
    }
    return change;
  };
  const essai = creerEssai(win, p, { voulu, appliquer: (v, crayon) => (crayon ? ecrire(v, crayon, true) : appliquer(v)) });
  const valider = () => {
    const faux = p.querySelector("input[ol-faux]:not([disabled])");
    if (faux) {
      ouvrirPage(pages.find(([, q]) => q.contains(faux))[1]);
      faux.focus();
      return;
    }
    fermer(); // la fermeture applique
  };
  p.addEventListener("input", event => event.target.type == "number" && maj());
  champs.underline.addEventListener("command", maj);
  for (const [genre, de, valeur] of [["spacingKind", "spacingBy", 1], ["positionKind", "positionBy", 3]]) {
    champs[genre].addEventListener("command", () => {
      champs[de].value = champs[genre].value == "normal" ? "" : champs[de].value || valeur;
      maj();
    });
  }
  p.addEventListener("keydown", event => {
    if (event.key == "Enter" && event.target.localName == "input") {
      event.preventDefault();
      valider();
    }
  });
  p.addEventListener("popupshown", event => {
    if (event.target == p) {
      cPolice.mettre(voulues.police); // la liste ne défile qu'une fois affichée
      cTaille.champ.value && cTaille.mettre(voulues.taille, cTaille.champ.value);
      cPolice.champ.focus();
      cPolice.champ.select();
    }
  });
  ok.addEventListener("click", valider);
  non.addEventListener("click", () => {
    essai.finir();
    fermer();
  });
  defaut.addEventListener("click", () => {
    essai.finir();
    fermer();
    const base = vue().getComputedStyle(corps());
    appliquer({ police: "", style: "normal", taille: parseFloat(base.fontSize) * PX_PT, couleur: "auto", soul: "none", soulCouleur: "auto", barre: false, expo: false, indice: false, petites: false, capitales: false, esp: "normal", espDe: 0, pos: "normal", posDe: 0 });
  });

  return {
    ouvrir: b => {
      remplir();
      p.openPopup(b, "after_start");
      essai.commencer();
    },
  };
}
