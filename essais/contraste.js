// Vérifie que les textes de chaque palette restent lisibles : node essais/contraste.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const bac = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, "../extension/api/palettes.js"), "utf8"), bac);
const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
let rates = 0;
for (const [mode, themes] of Object.entries(bac.PALETTES)) {
  const noms = Object.keys(Object.values(themes)[0]).sort().join();
  for (const [nom, p] of Object.entries(themes)) {
    if (Object.keys(p).sort().join() != noms) { rates++; console.log(`RATÉ ${mode} ${nom} : il manque une couleur`); }
    if (nom == "outlook") continue; // les couleurs d'Outlook, telles quelles
    const voir = (texte, fond, mini) => {
      const c = contraste(p[texte] ?? texte, p[fond]);
      if (c < mini) { rates++; console.log(`RATÉ ${mode} ${nom} : ${texte} sur ${fond} = ${c.toFixed(2)}, il faut ${mini}`); }
    };
    for (const t of ["encre", "gris", "icone", "bleu"]) for (const f of ["cadre", "fond", "papier", "bleu-clair", "bleu-pale", "survol", "survol-fond", "suivi"]) voir(t, f, 4.5);
    for (const t of ["rouge", "violet", "ambre", "azur", "vert"]) for (const f of ["fond", "papier", "bleu-clair"]) voir(t, f, 4.5);
    for (const f of ["bouton", "bouton-fonce", "selection"]) voir("#ffffff", f, 4.5);
    voir("sur-bleu", "bleu", 4.5);
    voir("bord-fort", "papier", 3);
  }
}
// « outlook » est écrit deux fois : dans outlook.css, qui s'applique, et ici, point de départ d'une palette personnelle.
const css = fs.readFileSync(path.join(__dirname, "../extension/outlook.css"), "utf8");
for (const [mode, debut] of [["clair", ":root {"], ["sombre", "@media (prefers-color-scheme: dark)"]]) {
  const i = css.indexOf(debut), bloc = css.slice(i, css.indexOf("}", i));
  for (const [n, c] of Object.entries(bac.PALETTES[mode].outlook)) {
    const la = bloc.match(new RegExp(`--ol-${n}: (#[0-9a-f]{6});`))?.[1];
    if (n != "selection" && la != c) { rates++; console.log(`RATÉ ${mode} outlook : ${n} vaut ${c} ici et ${la} dans outlook.css`); }
  }
}
console.log(rates ? `${rates} à corriger` : "ok   contraste des palettes");
process.exitCode = rates ? 1 : 0;
