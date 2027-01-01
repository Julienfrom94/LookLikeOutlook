#!/usr/bin/env node
/* Essaie la langue du champ de recherche, sans Thunderbird : node essais/requete.js */
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const contexte = vm.createContext({ Intl, Date });
vm.runInContext(fs.readFileSync(path.join(__dirname, "../extension/api/requete.js"), "utf8"), contexte);
const MAINTENANT = new Date(2027, 0, 1, 18, 30); // vendredi 1er janvier 2027

const jour = d => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` : "");
const dire = n => {
  if (!n) {
    return "rien";
  }
  if (n.non) {
    return `!${dire(n.non)}`;
  }
  if (n.et || n.ou) {
    return `(${(n.et ?? n.ou).map(dire).join(n.et ? " & " : " | ")})`;
  }
  if (n.champ == "date") {
    return `date[${jour(n.debut)}..${jour(n.fin)}]`;
  }
  if (n.champ == "taille") {
    return n.min != null ? `taille>=${n.min}` : `taille<${n.max}`;
  }
  return `${n.champ}:${n.etat ?? (n.moi ? "MOI" : n.rempli ? "*" : n.exact ? `"${n.pli}"` : n.pli)}`;
};

let rates = 0;
const essai = (texte, attendu, langue = "fr", ignores = "") => {
  const r = contexte.lireRequete(texte, langue, MAINTENANT);
  const obtenu = dire(r.arbre) + (r.partout ? " PARTOUT" : "");
  if (obtenu != attendu || r.ignores.join(",") != ignores) {
    rates++;
    console.log(`RATÉ  ${texte}\n      attendu ${attendu} [${ignores}]\n      obtenu  ${obtenu} [${r.ignores.join(",")}]`);
  }
};

// Champs
essai("à:acme", "a:acme");
essai("à:acme ", "a:acme");
essai("a:ACME", "a:acme");
essai("À: acme", "a:acme");
essai("cc:acme", "cc:acme");
essai("cci:acme", "cci:acme");
essai("de:julien à:acme", "(de:julien & a:acme)");
essai('de:"Julien Dupont"', 'de:"julien dupont"');
essai("de:«Julien Dupont»", 'de:"julien dupont"');
essai("de:moi", "de:MOI");
essai("cci:*", "cci:*");
essai("Expéditeur:Hélène", "de:helene");
essai("de:jean-pierre", "de:jean-pierre");
essai("dans:partout contrat", "texte:contrat PARTOUT");

// Texte ordinaire
essai("contrat serveur", "(texte:contrat & texte:serveur)");
essai('"bon de commande"', 'texte:"bon de commande"');
essai("vin ou fromage", "(texte:vin & texte:ou & texte:fromage)");
essai("Re: contrat", "(texte:re: & texte:contrat)");
essai("https://exemple.fr/a", "texte:https://exemple.fr/a");
essai("rendez-vous - demain", "(texte:rendez-vous & texte:demain)");
essai("", "rien");
essai("()", "rien");
essai("contrat*", "texte:contrat");

// Combinaisons
essai("de:julien OU de:marie", "(de:julien | de:marie)");
essai("de:julien ou de:marie", "(de:julien | de:marie)");
essai("de:julien et à:acme", "(de:julien & a:acme)");
essai("de:julien sauf à:acme", "(de:julien & !a:acme)");
essai("de:(julien OU marie) à:acme", "((de:julien | de:marie) & a:acme)");
essai("de:julien -à:acme", "(de:julien & !a:acme)");
essai("de:julien ET NON à:acme", "(de:julien & !a:acme)");
essai("SAUF de:julien", "!de:julien");
essai("NOT (de:a1 OR de:b1) c1", "(!(de:a1 | de:b1) & texte:c1)", "en");
essai("a1 b1 OU c1 d1", "((texte:a1 & texte:b1) | (texte:c1 & texte:d1))");
essai("(a1 OU b1) c1", "((texte:a1 | texte:b1) & texte:c1)");
essai("-(a1 b1)", "!(texte:a1 & texte:b1)");
essai("NON NON a1", "texte:a1");
essai("OU a1 OU", "texte:a1");
essai("((a1 OU b1", "(texte:a1 | texte:b1)");
essai("a1) b1", "(texte:a1 & texte:b1)");
essai("a1 | b1 & c1", "(texte:a1 | (texte:b1 & texte:c1))");
essai("da:julia O da:marco", "(de:julia | de:marco)", "it");
essai("von:julia ODER an:acme", "(de:julia | a:acme)", "de");
essai("от:юлия ИЛИ кому:марк", "(de:юлия | a:марк)", "ru");
essai("发件人：王芳 或 收件人:李明", "(de:王芳 | a:李明)", "zh");

// États
essai("est:nonlu", "est:nonlu");
essai("est:non lu", "est:nonlu");
essai("est:non-lu contrat", "(est:nonlu & texte:contrat)");
essai("is:unread has:attachment", "(est:nonlu & est:pj)", "en");
essai("pj:oui", "est:pj");
essai("pj:non", "!est:pj");
essai("pj:facture.pdf", "pj:facture.pdf");
essai("priorité:haute", "est:haute");
essai("est:bidule contrat", "texte:contrat", "fr", "est:bidule");
essai("de:", "rien", "fr", "de:");
essai("de: à:acme", "a:acme", "fr", "de:");

// Dates : on est le vendredi 1er janvier 2027
essai("date:hier", "date[2026-12-31..2027-01-01]");
essai("date:aujourd'hui", "date[2027-01-01..2027-01-02]");
essai("date:aujourd’hui", "date[2027-01-01..2027-01-02]");
essai("date:7j", "date[2026-12-25..]");
essai("avant:6 mois", "date[..2026-07-01]");
essai("date:semaine", "date[2026-12-28..2027-01-04]");
essai("date:week", "date[2026-12-27..2027-01-03]", "en-US");
essai("date:semaine dernière contrat", "(date[2026-12-21..2026-12-28] & texte:contrat)");
essai("date:mois dernier", "date[2026-12-01..2027-01-01]");
essai("date:2026", "date[2026-01-01..2027-01-01]");
essai("date:2026-12", "date[2026-12-01..2027-01-01]");
essai("date:12/2026", "date[2026-12-01..2027-01-01]");
essai("date:31/12/2026", "date[2026-12-31..2027-01-01]");
essai("date:31/12", "date[2026-12-31..2027-01-01]");
essai("date:05/12/26", "date[2026-12-05..2026-12-06]");
essai("date:12/05/26", "date[2026-12-05..2026-12-06]", "en-US");
essai("date:31/12/26", "date[2026-12-31..2027-01-01]", "en-US");
essai("date:décembre", "date[2026-12-01..2027-01-01]");
essai("date:décembre 2025 contrat", "(date[2025-12-01..2026-01-01] & texte:contrat)");
essai("date:1er déc. 2026", "date[2026-12-01..2026-12-02]");
essai("date:December 31, 2026", "date[2026-12-31..2027-01-01]", "en-US");
essai("fecha:31 de diciembre de 2026", "date[2026-12-31..2027-01-01]", "es");
essai("дата:31 декабря 2026", "date[2026-12-31..2027-01-01]", "ru");
essai("日期:2026年12月31日", "date[2026-12-31..2027-01-01]", "zh");
essai("date:jeudi", "date[2026-12-31..2027-01-01]");
essai("date:vendredi", "date[2027-01-01..2027-01-02]");
essai("date:01/12..15/12", "date[2026-12-01..2026-12-16]");
essai("date:1 décembre .. 15 décembre", "date[2026-12-01..2026-12-16]");
essai("date:2026-12-01..", "date[2026-12-01..]");
essai("date:>=2026-12-01", "date[2026-12-01..]");
essai("date:>2026-12-01", "date[2026-12-02..]");
essai("après:15/12/2026 avant:hier", "(date[2026-12-16..] & date[..2026-12-31])");
essai("depuis:lundi", "date[2026-12-28..]");
essai("date:31/02/2026", "rien", "fr", "date:31/02/2026");
essai("date:bidule", "rien", "fr", "date:bidule");
essai("date:hier contrat", "(date[2026-12-31..2027-01-01] & texte:contrat)");

// Tailles
essai("taille:>5Mo", "taille>=5242880");
essai("taille:> 5 Mo contrat", "(taille>=5242880 & texte:contrat)");
essai("taille:<100ko", "taille<102400");
essai("size:1.5MB", "taille>=1572864", "en");

// L'aide ne montre que des mots que la recherche comprend, dans chaque langue.
const MOTS = vm.runInContext("MOTS", contexte);
for (const [langue, m] of Object.entries(MOTS)) {
  for (const champ of ["de", "a", "cc", "cci", "avec", "objet", "corps", "pj", "etiquette", "dossier", "compte"]) {
    essai(`${m[champ]}:zzz`, `${champ}:zzz`, langue);
  }
  for (const etat of ["nonlu", "lu", "suivi", "repondu", "transfere", "haute"]) {
    essai(`${m.est}:${m[etat]}`, `est:${etat}`, langue);
  }
  essai(`${m.de}:${m.moi}`, "de:MOI", langue);
  essai(`${m.pj}:${m.oui}`, "est:pj", langue);
  essai(`${m.dossier}:${m.partout}`, "rien PARTOUT", langue);
  essai(`${m.de}:aa1 ${m.OU} ${m.NON} ${m.de}:bb1 ${m.ET} cc1`, "(de:aa1 | (!de:bb1 & texte:cc1))", langue);
  essai(`${m.date}:${m.hier}`, "date[2026-12-31..2027-01-01]", langue);
  essai(`${m.depuis}:${m.jours}`, "date[2026-12-25..]", langue);
  essai(`${m.apres}:2026-12-15`, "date[2026-12-16..]", langue);
  essai(`${m.avant}:2026-12-15`, "date[..2026-12-15]", langue);
  essai(`${m.taille}:>${m.mo}`, "taille>=5242880", langue);
  if (!/^date\[/.test(dire(contexte.lireRequete(`${m.date}:${m.semaine}`, langue, MAINTENANT).arbre)) || contexte.roleDossier(m.envoyes) != "SentMail") {
    rates++;
    console.log("RATÉ ", langue, m.semaine, m.envoyes);
  }
}

// Réécriture : relire ce qu'on a écrit donne la même chose.
for (const texte of ["de:(julien OU marie) à:acme -est:lu", 'a1 OU (b1 c1) OU "d1 e1"', "SAUF (de:a1 OU de:b1) date:semaine dernière", "pj:non taille:>5 Mo", "(a1 OU b1) (c1 OU -d1)", "est:non lu"]) {
  const un = contexte.lireRequete(texte, "fr", MAINTENANT).arbre;
  const ecrit = contexte.ecrireRequete(un, MOTS.fr);
  const deux = contexte.lireRequete(ecrit, "fr", MAINTENANT).arbre;
  if (dire(un) != dire(deux)) {
    rates++;
    console.log(`RATÉ  ${texte} → ${ecrit}\n      ${dire(un)}\n      ${dire(deux)}`);
  }
}
const tel = 'de:(julien OU "marie petit") à:acme (est:lu OU contrat)';
if (contexte.ecrireRequete(contexte.lireRequete(tel, "fr", MAINTENANT).arbre, MOTS.fr) != tel) {
  rates++;
  console.log("RATÉ  réécriture", contexte.ecrireRequete(contexte.lireRequete(tel, "fr", MAINTENANT).arbre, MOTS.fr));
}
const { arbre } = contexte.lireRequete("de:julien OU à:acme contrat", "fr", MAINTENANT);
const reste = contexte.ecrireRequete(contexte.sansCritere(arbre, contexte.criteres(arbre)[0]), MOTS.fr);
if (reste != "à:acme contrat") {
  rates++;
  console.log("RATÉ  sansCritere", reste);
}

// Panneau sous le champ : cocher, décocher, remplir une case
const egal = (obtenu, attendu, quoi) => {
  if (obtenu !== attendu) {
    rates++;
    console.log(`RATÉ  ${quoi}\n      attendu ${attendu}\n      obtenu  ${obtenu}`);
  }
};
const changer = (texte, retirer, ajout) => contexte.changerConditions(texte, "fr", MOTS.fr, retirer, ajout);
const [estNonLu, estDate, estDe, estPartout] = [x => x.etat == "nonlu", x => x.champ == "date", x => contexte.champVise(x) == "de" && !x.moi, x => x.champ == "partout"];
for (const [texte, retirer, ajout, attendu] of [
  ["", estNonLu, "est:nonlu", "est:nonlu"],
  ["est:nonlu", estNonLu, "", ""],
  ["contrat est:non lu", estNonLu, "", "contrat"],
  ["a1 OU b1", estNonLu, "est:nonlu", "(a1 OU b1) est:nonlu"],
  ["(a1 OU b1) est:nonlu", estNonLu, "", "a1 OU b1"],
  ["-est:nonlu", estNonLu, "est:nonlu", "-est:nonlu est:nonlu"],
  ["date:hier contrat", estDate, "depuis:7j", "contrat depuis:7j"],
  ["depuis:lundi", estDate, "", ""],
  ["de:(julien OU marie) pj:oui", estDe, "de:paul", "pj:oui de:paul"],
  ["de:moi de:julien", estDe, "de:ju", "de:moi de:ju"],
  ["contrat dans:partout", estNonLu, "est:nonlu", "contrat dans:partout est:nonlu"],
  ["contrat dans:partout", estPartout, "", "contrat"],
  ["contrat date:bidule", estNonLu, "est:nonlu", "contrat date:bidule est:nonlu"],
]) {
  egal(changer(texte, retirer, ajout), attendu, `panneau : « ${texte} » + « ${ajout} »`);
}
for (const [texte, attendu] of [["julien", "de:julien"], [" julien petit ", "de:(julien petit)"], ['"julien petit"', 'de:"julien petit"'], ['"julien', "de:julien"], ["julien OU marie", "de:(julien OU marie)"], ["moi", 'de:"moi"'], ["-julien", "de:(-julien)"], [",", ""], [" ", ""], ["(a1", "de:a1"]]) {
  egal(contexte.ecrireValeur("de", texte), attendu, `case « De » : ${texte}`);
}
for (const langue of ["fr", "en-US", "en-GB", "it", "de", "es", "ru", "zh-CN", "hu", "sv", "ja"]) {
  for (const d of [new Date(2026, 11, 31), new Date(2026, 1, 3), new Date(2026, 2, 4)]) {
    const ecrit = contexte.ecrireJour(d, langue);
    egal(/\s/.test(ecrit) ? "espace" : jour(contexte.lireJour(ecrit, langue, MAINTENANT)), jour(d), `date écrite en ${langue} : ${ecrit}`);
  }
}
egal(contexte.ecrireJour(new Date(2026, 11, 31), "fr"), "31/12/2026", "date en français");
egal(contexte.lireJour("bidule", "fr", MAINTENANT), null, "date incomprise");
for (const [langue, m] of Object.entries(MOTS)) {
  essai(`${m.date}:${m.auj}`, "date[2027-01-01..2027-01-02]", langue);
  essai(`${m.depuis}:${m.jours.replace("7", "30")}`, "date[2026-12-02..]", langue);
  essai(`${m.date}:..${contexte.ecrireJour(new Date(2026, 11, 15), langue)}`, "date[..2026-12-16]", langue);
  essai(`${m.a}:${m.moi}`, "a:MOI", langue);
}

console.log(rates ? `${rates} essai(s) raté(s)` : "Tout est bon");
process.exit(rates ? 1 : 0);
