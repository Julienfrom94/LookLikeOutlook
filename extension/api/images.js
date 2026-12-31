/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* Images dans la rédaction : insertion directe et ruban « Format de l'image ».
 * Bordure, ombre, rognage et rotation sont dessinés dans l'image elle-même : les
 * messageries ignorent souvent ces effets en CSS. L'image de départ est gardée en
 * mémoire tant que la fenêtre est ouverte, chaque réglage reste donc modifiable. */

const NEUTRE = { rot: 0, miroir: false, rogne: [0, 0, 1, 1], bordure: null, ombre: 0 };
const FORCES = [0, 8, 16, 28];

function creerImages(win, t, { annuler, palette, html, ligne, grillesCouleurs, ecouter, lier }) {
  const doc = win.document;
  const racine = doc.documentElement;
  const rendus = new Map(); // adresse de l'image dessinée → { original, etat }
  const editeur = () => win.GetCurrentEditor();
  const page = () => editeur().document;
  const choisie = () => {
    try {
      return editeur()?.getSelectedElement("img") ?? null;
    } catch (e) {
      return null;
    }
  };
  let image = null;

  const charger = async src => {
    const i = new (page().defaultView.Image)();
    i.src = src;
    await i.decode();
    return i;
  };
  const toile = (l, h) => {
    const c = doc.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
    c.width = Math.max(1, Math.round(l));
    c.height = Math.max(1, Math.round(h));
    return [c, c.getContext("2d")];
  };
  const genre = src => (/^data:image\/jpe?g/i.test(src) ? "image/jpeg" : "image/png");

  /** L'image de départ et ses réglages. Une image distante est relue depuis l'écran, sans la retélécharger. */
  const lire = i => {
    const src = i.getAttribute("src") ?? "";
    if (rendus.has(src)) {
      return rendus.get(src);
    }
    if (src.startsWith("data:")) {
      return { original: src, etat: NEUTRE };
    }
    if (!i.complete || !i.naturalWidth) {
      return null;
    }
    const [c, x] = toile(i.naturalWidth, i.naturalHeight);
    x.drawImage(i, 0, 0);
    return { original: c.toDataURL(/\.jpe?g\b/i.test(src) ? "image/jpeg" : "image/png", 0.95), etat: NEUTRE };
  };

  const tourner = (source, etat) => {
    const { naturalWidth: l, naturalHeight: h } = source;
    const [c, x] = etat.rot % 2 ? toile(h, l) : toile(l, h);
    x.translate(c.width / 2, c.height / 2);
    x.rotate((etat.rot * Math.PI) / 2);
    x.scale(etat.miroir ? -1 : 1, 1);
    x.drawImage(source, -l / 2, -h / 2);
    return c;
  };

  /** echelle : pixels de l'image pour un pixel à l'écran. */
  const dessiner = (source, etat, echelle, opaque) => {
    const plein = tourner(source, etat);
    const [rx, ry, rl, rh] = etat.rogne;
    const l = Math.max(1, Math.round(rl * plein.width));
    const h = Math.max(1, Math.round(rh * plein.height));
    const b = etat.bordure ? Math.max(1, Math.round(etat.bordure.taille * echelle)) : 0;
    const [corps, x] = toile(l + 2 * b, h + 2 * b);
    x.drawImage(plein, Math.round(rx * plein.width), Math.round(ry * plein.height), l, h, b, b, l, h);
    if (b) {
      x.fillStyle = etat.bordure.couleur;
      x.fillRect(0, 0, corps.width, b);
      x.fillRect(0, corps.height - b, corps.width, b);
      x.fillRect(0, 0, b, corps.height);
      x.fillRect(corps.width - b, 0, b, corps.height);
    }
    const flou = FORCES[etat.ombre] * echelle;
    if (!flou) {
      return corps;
    }
    const marge = Math.ceil(flou * 1.1);
    const [c, y] = toile(corps.width + 2 * marge, corps.height + 2 * marge);
    if (opaque) {
      y.fillStyle = "#ffffff";
      y.fillRect(0, 0, c.width, c.height);
    }
    y.shadowColor = "rgba(0, 0, 0, 0.45)";
    y.shadowBlur = flou;
    y.shadowOffsetY = flou / 4;
    y.drawImage(corps, marge, marge);
    return c;
  };

  const poser = (i, attributs) => {
    const e = editeur();
    e.beginTransaction();
    try {
      for (const [nom, valeur] of Object.entries(attributs)) {
        e.setAttribute(i, nom, String(valeur));
      }
      if ("src" in attributs) {
        // Posé par Thunderbird sur les images distantes d'une réponse : il empêcherait de joindre celle-ci.
        e.removeAttribute(i, "moz-do-not-send");
      }
      if (i.style.width || i.style.height) {
        const s = i.cloneNode(false);
        s.style.removeProperty("width");
        s.style.removeProperty("height");
        e.setAttribute(i, "style", s.getAttribute("style") ?? "");
      }
    } finally {
      e.endTransaction();
    }
    win.gContentChanged = true;
  };
  /** Rend la main au message, sauf si la personne est déjà passée à autre chose. */
  const reprendre = i => {
    const la = doc.activeElement;
    const ailleurs = la && la != racine && la != doc.body && la.id != "messageEditor" && !la.closest("#FormatToolbar, panel, .ol-rogner");
    if (!ailleurs && i.isConnected && choisie() == i) {
      doc.getElementById("messageEditor").focus();
    }
    suivre();
  };
  const pasChargee = () => Services.prompt.alert(win, t("picture"), t("pictureNotLoaded"));

  // Une retouche à la fois : deux clics rapides s'enchaînent au lieu de se croiser.
  let file = Promise.resolve();
  const modifier = (i, changer) => {
    file = file
      .then(async () => {
        const lu = i?.isConnected && lire(i);
        if (!lu) {
          i?.isConnected && pasChargee();
          return;
        }
        const etat = { ...lu.etat, ...changer(lu.etat) };
        const source = await charger(lu.original);
        // i.width : largeur du dessin seul, sans la bordure ni les marges du CSS.
        let ax = (i.width || i.naturalWidth) / i.naturalWidth;
        let ay = (i.height || i.naturalHeight) / i.naturalHeight;
        if (Math.abs(ax / ay - 1) < 0.02) {
          ay = ax; // simple arrondi : l'image n'est pas étirée
        }
        let src = lu.original;
        let taille = [source.naturalWidth, source.naturalHeight];
        if (JSON.stringify(etat) != JSON.stringify(NEUTRE)) {
          const type = genre(lu.original);
          const c = dessiner(source, etat, 1 / ax, type == "image/jpeg");
          src = c.toDataURL(type, 0.92);
          taille = [c.width, c.height];
        }
        if ((etat.rot - lu.etat.rot) % 2) {
          [ax, ay] = [ay, ax];
        }
        rendus.set(src, { original: lu.original, etat });
        poser(i, { src, width: Math.round(taille[0] * ax), height: Math.round(taille[1] * ay) });
        await i.decode().catch(() => {});
        reprendre(i);
      })
      .catch(e => console.error("LookLikeOutlook:", e));
    return file;
  };

  // ---- Choisir un fichier
  const adresse = fichier =>
    new Promise((oui, non) => {
      const r = new win.FileReader();
      r.onload = () => oui(r.result);
      r.onerror = () => non(r.error);
      r.readAsDataURL(fichier);
    });
  const demander = plusieurs =>
    new Promise(fini => {
      const f = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
      f.init(win.browsingContext, t("picture"), plusieurs ? Ci.nsIFilePicker.modeOpenMultiple : Ci.nsIFilePicker.modeOpen);
      f.appendFilters(Ci.nsIFilePicker.filterImages);
      f.open(r => fini(r == Ci.nsIFilePicker.returnOK ? [...(plusieurs ? f.domFileOrDirectoryEnumerator : [f.domFileOrDirectory])] : []));
    });
  /** Un SVG sans dimensions prend celles de son cadre, agrandies s'il est petit : c'est un dessin, il reste net. */
  const mesurerSvg = async fichier => {
    const d = new win.DOMParser().parseFromString(await fichier.text(), "image/svg+xml");
    const s = d.documentElement;
    const fixe = nom => /^\s*[\d.]+\s*(px|pt|pc|mm|cm|in)?\s*$/.test(s.getAttribute(nom) ?? "");
    if (s.localName != "svg" || (fixe("width") && fixe("height"))) {
      return null;
    }
    const [, , l, h] = (s.getAttribute("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
    const [bl, bh] = l > 0 && h > 0 ? [l, h] : [300, 150];
    const k = Math.max(1, 300 / Math.max(bl, bh));
    s.setAttribute("width", Math.round(bl * k));
    s.setAttribute("height", Math.round(bh * k));
    return `data:image/svg+xml,${encodeURIComponent(new win.XMLSerializer().serializeToString(d))}`;
  };
  /** Renvoie une adresse que toutes les messageries savent lire (WebP, SVG… deviennent PNG). */
  const preparer = async fichier => {
    try {
      let src = await adresse(fichier);
      if (/^data:image\/svg/i.test(src)) {
        src = (await mesurerSvg(fichier)) ?? src;
      }
      const i = await charger(src);
      if (/^data:image\/(png|jpe?g|gif)/i.test(src)) {
        return [src, i.naturalWidth, i.naturalHeight];
      }
      const [c, x] = toile(i.naturalWidth || 600, i.naturalHeight || 400);
      x.drawImage(i, 0, 0, c.width, c.height);
      return [c.toDataURL("image/png"), c.width, c.height];
    } catch (e) {
      Services.prompt.alert(win, t("picture"), t("badPicture", fichier.name));
      return null;
    }
  };
  const largeurUtile = () => Math.min(800, Math.max(200, page().body.clientWidth - 20));
  const inserer = async fichiers => {
    for (const fichier of fichiers) {
      const p = await preparer(fichier);
      if (p) {
        const l = Math.min(p[1], largeurUtile());
        const i = editeur().createElementWithDefaults("img");
        i.setAttribute("src", p[0]);
        i.setAttribute("alt", "");
        i.setAttribute("width", l);
        i.setAttribute("height", Math.round((p[2] * l) / p[1]));
        editeur().insertElementAtSelection(i, true);
        win.gContentChanged = true;
      }
    }
    doc.getElementById("messageEditor").focus();
  };
  const remplacer = async (i, fichier) => {
    const p = fichier && (await preparer(fichier));
    if (p) {
      const l = Math.min(p[1], (i.naturalWidth && i.width) || largeurUtile());
      poser(i, { src: p[0], alt: "", width: l, height: Math.round((p[2] * l) / p[1]) });
      await i.decode().catch(() => {});
      reprendre(i);
    }
  };

  // ---- Palettes
  const clic = (p, agir) =>
    p.addEventListener("click", event => {
      if (agir(event.target) !== false) {
        p.hidePopup();
      }
    });
  const epaisseurs = html("div", "ol-epaisseurs");
  for (const n of [1, 2, 4, 8]) {
    const b = html("button", "ol-epaisseur");
    b.dataset.taille = n;
    b.title = `${n} px`;
    b.style.setProperty("--trait", `${n}px`);
    epaisseurs.append(b);
  }
  const sansBordure = ligne("ol-aucun", t("noBorder"));
  const pBordure = palette("ol-palette-bordure", ...grillesCouleurs(), html("div", "ol-palette-titre", t("thickness")), epaisseurs, sansBordure);
  clic(pBordure, x => {
    const { couleur, taille } = x.dataset ?? {};
    if (couleur) {
      modifier(image, e => ({ bordure: { taille: e.bordure?.taille ?? 2, couleur } }));
    } else if (taille) {
      modifier(image, e => ({ bordure: { couleur: e.bordure?.couleur ?? "#000000", taille: Number(taille) } }));
    } else if (x == sansBordure) {
      modifier(image, () => ({ bordure: null }));
    } else {
      return false;
    }
    return true;
  });

  const choix = (id, liste, agir) => {
    const lignes = liste.map(cle => ligne("", t(cle)));
    const p = palette(id, ...lignes);
    clic(p, x => {
      const n = lignes.indexOf(x);
      return n < 0 ? false : void agir(n);
    });
    return p;
  };
  const pOmbre = choix("ol-palette-ombre", ["shadowNone", "shadowLight", "shadowMedium", "shadowStrong"], n => modifier(image, () => ({ ombre: n })));
  // Le rognage suit l'image quand on la tourne ou la retourne.
  const quart = e => ({ rot: (e.rot + 1) % 4, rogne: [1 - e.rogne[1] - e.rogne[3], e.rogne[0], e.rogne[3], e.rogne[2]] });
  const retourner = e => ({ miroir: !e.miroir, rot: (4 - e.rot) % 4, rogne: [1 - e.rogne[0] - e.rogne[2], e.rogne[1], e.rogne[2], e.rogne[3]] });
  const suite = (...f) => e => f.reduce((a, g) => ({ ...a, ...g(a) }), e);
  const pTourner = choix("ol-palette-tourner", ["rotateRight", "rotateLeft", "flipVertical", "flipHorizontal"], n =>
    modifier(image, [quart, suite(quart, quart, quart), suite(retourner, quart, quart), retourner][n])
  );

  const largeur = html("input", "ol-champ");
  largeur.type = "number";
  largeur.min = 10;
  largeur.max = 4000;
  const redimensionner = (i, l) => {
    const [nl, nh] = [i.naturalWidth, i.naturalHeight];
    if (nl) {
      poser(i, { width: Math.round(l), height: Math.max(1, Math.round((nh * l) / nl)) });
    } else {
      pasChargee();
    }
    reprendre(i);
  };
  const formats = [["sizeSmall", () => 240], ["sizeMedium", () => 480], ["sizeFit", largeurUtile], ["sizeOriginal", () => Infinity]].map(([cle, f]) => [ligne("", t(cle)), f]);
  const etiquette = html("label", "ol-champ-ligne", t("widthPx"));
  etiquette.append(largeur);
  const pTaille = palette("ol-palette-taille", ...formats.map(f => f[0]), etiquette);
  pTaille.removeAttribute("noautofocus");
  pTaille.addEventListener("popupshowing", () => {
    largeur.value = image.width;
    largeur.removeAttribute("ol-faux");
  });
  clic(pTaille, x => {
    const f = formats.find(([b]) => b == x);
    return f ? void redimensionner(image, Math.min(image.naturalWidth || 1, f[1]())) : false;
  });
  largeur.addEventListener("keydown", event => {
    if (event.key == "Enter") {
      event.preventDefault();
      const faux = !(Number(largeur.value) >= 10);
      largeur.toggleAttribute("ol-faux", faux);
      if (faux) {
        return;
      }
      pTaille.hidePopup();
      redimensionner(image, Math.min(4000, Number(largeur.value)));
    }
  });

  const alt = html("textarea", "ol-champ ol-champ-alt");
  alt.rows = 3;
  const valider = html("button", "ol-valider", t("ok"));
  const pAlt = palette("ol-palette-alt", html("div", "ol-palette-titre", t("altText")), html("div", "ol-aide", t("altHelp")), alt, valider);
  pAlt.removeAttribute("noautofocus");
  pAlt.addEventListener("popupshowing", () => {
    alt.value = image.getAttribute("alt") ?? "";
  });
  pAlt.addEventListener("popupshown", () => alt.focus());
  const validerAlt = () => {
    pAlt.hidePopup();
    poser(image, { alt: alt.value.trim() });
    reprendre(image);
  };
  valider.addEventListener("click", validerAlt);
  alt.addEventListener("keydown", event => {
    if (event.key == "Enter" && !event.shiftKey) {
      event.preventDefault();
      validerAlt();
    }
  });

  // ---- Rogner : un cadre à tirer par ses bords
  let fermerRognage = () => {};
  let demande = 0;
  const rogner = async i => {
    fermerRognage();
    const numero = ++demande;
    const lu = lire(i);
    if (!lu) {
      i.isConnected && pasChargee();
      return;
    }
    const source = await charger(lu.original);
    if (numero != demande || !i.isConnected) {
      return; // un second clic est passé devant, ou l'image a disparu
    }
    const plein = tourner(source, lu.etat);
    plein.className = "ol-rogner-image";
    const voile = html("div", "ol-rogner");
    const scene = html("div", "ol-rogner-scene");
    const cadre = html("div", "ol-rogner-cadre");
    for (const p of ["no", "n", "ne", "e", "se", "s", "so", "o"]) {
      cadre.append(html("span", `ol-poignee ol-p-${p}`));
    }
    const barre = html("div", "ol-rogner-barre");
    const ok = html("button", "ol-valider", t("crop"));
    const entier = html("button", "ol-secondaire", t("cropReset"));
    const non = html("button", "ol-secondaire", t("cancel"));
    barre.append(ok, entier, non);
    scene.append(plein, cadre);
    voile.append(scene, barre);
    const zone = doc.getElementById("messageArea");
    zone.append(voile);
    // Le cadre suit la fenêtre ; une petite image est agrandie, un message trop bas laisse toute la fenêtre au rognage.
    const cadrer = () => {
      const serre = zone.clientHeight < 300;
      voile.toggleAttribute("ol-plein", serre);
      const hote = serre ? doc.body : zone;
      if (voile.parentElement != hote) {
        hote.append(voile);
      }
      const place = Math.min(Math.max(1, 200 / Math.max(plein.width, plein.height)), (voile.clientWidth - 48) / plein.width, (voile.clientHeight - 90) / plein.height);
      scene.style.width = `${Math.max(1, Math.round(plein.width * place))}px`;
      scene.style.height = `${Math.max(1, Math.round(plein.height * place))}px`;
    };
    cadrer();
    const mesure = new win.ResizeObserver(cadrer);
    mesure.observe(zone);
    mesure.observe(racine);

    let r = [...lu.etat.rogne];
    const montrer = () => {
      ["left", "top", "width", "height"].forEach((c, n) => (cadre.style[c] = `${r[n] * 100}%`));
    };
    montrer();
    cadre.addEventListener("pointerdown", event => {
      event.preventDefault();
      const bord = event.target.className.match(/ol-p-(\w+)/)?.[1] ?? "";
      const [x0, y0, depart] = [event.clientX, event.clientY, [...r]];
      const { width, height } = scene.getBoundingClientRect();
      const mini = [Math.min(1, 16 / width), Math.min(1, 16 / height)];
      const borner = (v, a, b) => Math.min(b, Math.max(a, v));
      const bouger = ev => {
        const d = [(ev.clientX - x0) / width, (ev.clientY - y0) / height];
        let [g, h, l, ht] = depart;
        let [dr, bas] = [g + l, h + ht];
        if (!bord) {
          g = borner(g + d[0], 0, 1 - l);
          h = borner(h + d[1], 0, 1 - ht);
          [dr, bas] = [g + l, h + ht];
        }
        if (bord.includes("o")) {
          g = borner(g + d[0], 0, dr - mini[0]);
        }
        if (bord.endsWith("e")) {
          dr = borner(dr + d[0], g + mini[0], 1);
        }
        if (bord.startsWith("n")) {
          h = borner(h + d[1], 0, bas - mini[1]);
        }
        if (bord.startsWith("s")) {
          bas = borner(bas + d[1], h + mini[1], 1);
        }
        r = [g, h, dr - g, bas - h];
        montrer();
      };
      const lacher = () => {
        win.removeEventListener("pointermove", bouger);
        win.removeEventListener("pointerup", lacher);
      };
      win.addEventListener("pointermove", bouger);
      win.addEventListener("pointerup", lacher);
    });
    const touche = event => {
      if (event.key == "Escape") {
        event.preventDefault();
        event.stopPropagation();
        non.click();
      }
    };
    win.addEventListener("keydown", touche, true);
    fermerRognage = () => {
      win.removeEventListener("keydown", touche, true);
      mesure.disconnect();
      voile.remove();
      fermerRognage = () => {};
    };
    ok.addEventListener("click", () => {
      fermerRognage();
      modifier(i, () => ({ rogne: r }));
    });
    entier.addEventListener("click", () => {
      r = [0, 0, 1, 1];
      montrer();
    });
    non.addEventListener("click", () => {
      fermerRognage();
      reprendre(i);
    });
    ok.focus();
  };
  annuler.push(() => fermerRognage());

  // ---- Le ruban suit la sélection
  function suivre() {
    const i = choisie();
    if (i) {
      image = i;
    }
    racine.toggleAttribute("ol-image", !!i);
  }
  annuler.push(() => racine.removeAttribute("ol-image"));

  const ouvrir = p => b => image?.isConnected && p.openPopup(b, "after_start");
  return {
    /** À appeler quand le corps du mail est prêt. */
    brancher() {
      const d = page();
      ecouter(d, "selectionchange", suivre);
      suivre();
    },
    inserer: async () => inserer(await demander(true)),
    groupes: bouton => {
      const g = (id, cle, agir) => bouton(`img-${id}`, cle, agir, { grand: true });
      return [
        ["grpImgStyle", [g("bordure", "imgBorder", ouvrir(pBordure)), g("ombre", "imgShadow", ouvrir(pOmbre))], []],
        ["grpImgSize", [g("rogner", "crop", () => image && rogner(image)), g("taille", "imgSize", ouvrir(pTaille)), g("pivoter", "imgRotate", ouvrir(pTourner))], []],
        ["grpImgAdjust", [g("changer", "imgReplace", async () => remplacer(image, (await demander(false))[0]))], []],
        ["grpImgAlt", [g("alt", "altText", ouvrir(pAlt)), g("lien", "link", lier)], []],
      ];
    },
  };
}
