/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

/* La langue du champ de recherche : « de:julien à:marie SAUF est:lu » devient un arbre de critères.
 * Aucun appel à Thunderbird ici ; la recherche elle-même est dans recherche.js.
 *
 * Un nœud est { et: [...] }, { ou: [...] }, { non: nœud } ou un critère { champ, valeur, source, … }. */

/** Sans majuscules ni accents, pour comparer. */
var plier = texte =>
  /^[\x00-\x7f]*$/.test(texte)
    ? texte.toLowerCase()
    : texte.toLowerCase().replaceAll("œ", "oe").replaceAll("æ", "ae").replaceAll("ß", "ss").replace(/[’‘]/g, "'").replace(/[\u00a0\u202f]/g, " ").normalize("NFD").replace(/\p{M}/gu, "");

// Mots acceptés dans toutes les langues à la fois. Le premier de chaque langue (MOTS) est celui de l'aide.
const CHAMPS = {
  de: "from de da von exp expediteur sender mittente absender remitente от отправитель 发件人 寄件人",
  a: "to a an dest destinataire destinataires recipient destinatario empfanger para кому получатель 收件人",
  cc: "cc копия 抄送",
  cci: "cci bcc ccn cco скрытая 密送",
  avec: "avec with con mit участник 参与人",
  objet: "objet sujet subject oggetto betreff asunto тема 主题",
  corps: "corps texte body text corpo cuerpo текст 正文",
  pj: "pj fichier attachment file filename allegato anhang datei adjunto archivo вложение файл 附件",
  etiquette: "etiquette categorie tag label category etichetta categoria kategorie schlagwort etiqueta метка категория 标签 类别",
  dossier: "dans dossier in folder cartella ordner carpeta en папка 文件夹",
  compte: "compte account konto cuenta аккаунт 帐户 账户",
  date: "date data datum fecha le дата 日期",
  depuis: "depuis since dal seit desde с 自",
  apres: "apres after dopo nach despues после 之后",
  avant: "avant before prima vor antes до 之前",
  taille: "taille size dimensione grosse tamano размер 大小",
  est: "est is has stato ist es есть 是",
  priorite: "priorite importance priority importanza priorita prioritat wichtigkeit prioridad importancia важность приоритет 重要性 优先级",
};

const ETATS = {
  nonlu: "nonlu nonlus unread nonletto nonletti ungelesen noleido noleidos непрочитано непрочитанные 未读",
  lu: "lu lus read letto letti gelesen leido leidos прочитано прочитанные 已读",
  suivi: "suivi suivis etoile etoiles starred flagged star contrassegnato contrassegnati gekennzeichnet markiert destacado destacados marcado отмечено отмеченные 已标记 星标",
  repondu: "repondu repondus replied answered risposto beantwortet respondido отвечено 已答复",
  transfere: "transfere transferes forwarded inoltrato weitergeleitet reenviado переслано 已转发",
  pj: "pj piecejointe piecesjointes attachment attachments allegato allegati anhang anhange adjunto adjuntos вложение вложения 附件",
  etiquete: "etiquete etiquetes tagged etichettato verschlagwortet etiquetado помечено 已加标签",
  haute: "important importants haute high urgent importante alta wichtig hoch важное высокая 重要 高",
  basse: "basse low bassa niedrig baja низкая 低",
  normale: "normale normal обычная 普通",
};

// Dossiers reconnus à leur rôle, quel que soit le nom que leur donne le compte.
const ROLES_DOSSIERS = {
  Inbox: "inbox reception boitedereception courrierentrant entrant arrivo inarrivo postaarrivo posteingang eingang entrada bandejadeentrada входящие 收件箱",
  SentMail: "sent envoye envoyes inviati postainviata gesendet enviados отправленные 已发送 已发送邮件",
  Drafts: "drafts draft brouillon brouillons bozze entwurfe borradores черновики 草稿",
  Trash: "trash corbeille deleted cestino papierkorb papelera корзина 垃圾箱 已删除",
  Junk: "junk spam indesirable indesirables indesiderata unerwunscht nodeseado спам 垃圾邮件",
  Archive: "archive archives archivio archivi archiv archivo архив архивы 存档",
  Templates: "templates modeles modelli vorlagen plantillas шаблоны 模板",
  Queue: "outbox queue boitedenvoi postainuscita postausgang bandejadesalida исходящие 发件箱",
};
const PARTOUT = "partout tout everywhere anywhere all ovunque dappertutto uberall alle todo todas всюду везде 全部 所有";

const MOI = "moi me io ich yo mi я 我";
const OUI = "oui yes si ja да 是 true";
const NON = "non no nein нет 否 false";

// « E », « O », « Y »… ne valent que dans leur langue : ailleurs, ce sont des lettres comme les autres.
const OPERATEURS = { et: "et and und", ou: "ou or oder или", non: "sauf non not pas except excepto nicht ohne tranne senza sin не кроме" };
const OPERATEURS_LOCAUX = {
  it: { et: "e ed", ou: "o" },
  es: { et: "y", ou: "o", non: "no" },
  ru: { et: "и" },
  zh: { et: "和 与", ou: "或", non: "非" },
};

const table = groupes => new Map(Object.entries(groupes).flatMap(([cle, mots]) => mots.split(" ").map(m => [plier(m), cle])));
const LES_CHAMPS = table(CHAMPS);
const LES_ETATS = table(ETATS);
const LES_ROLES = table(ROLES_DOSSIERS);
const ensemble = mots => new Set(mots.split(" ").map(plier));
const [EST_MOI, EST_OUI, EST_NON, EST_PARTOUT] = [MOI, OUI, NON, PARTOUT].map(ensemble);
const colle = texte => plier(texte).replace(/[\s_'-]/g, "");

/** Le rôle (nom d'un drapeau de dossier) désigné par un mot : « envoyés » → "SentMail". */
var roleDossier = valeur => LES_ROLES.get(colle(valeur)) ?? null;

// Ce que l'aide montre, langue par langue : mots-clés, puis valeurs d'exemple.
var MOTS = {
  fr: { de: "de", a: "à", cc: "cc", cci: "cci", avec: "avec", objet: "objet", corps: "corps", pj: "pj", etiquette: "étiquette", dossier: "dans", compte: "compte", date: "date", depuis: "depuis", apres: "après", avant: "avant", taille: "taille", est: "est", priorite: "priorité", ET: "ET", OU: "OU", NON: "SAUF", moi: "moi", oui: "oui", nonlu: "nonlu", lu: "lu", suivi: "suivi", repondu: "répondu", transfere: "transféré", haute: "important", auj: "aujourd'hui", hier: "hier", semaine: "semaine", partout: "partout", envoyes: "envoyés", jours: "7j", mo: "5Mo", nom: "julien", nom2: "marie", mot: "contrat", mot2: "devis", phrase: "bon de commande", etiq: "travail", comp: "gmail" },
  en: { de: "from", a: "to", cc: "cc", cci: "bcc", avec: "with", objet: "subject", corps: "body", pj: "file", etiquette: "tag", dossier: "in", compte: "account", date: "date", depuis: "since", apres: "after", avant: "before", taille: "size", est: "is", priorite: "priority", ET: "AND", OU: "OR", NON: "NOT", moi: "me", oui: "yes", nonlu: "unread", lu: "read", suivi: "flagged", repondu: "replied", transfere: "forwarded", haute: "important", auj: "today", hier: "yesterday", semaine: "week", partout: "everywhere", envoyes: "sent", jours: "7d", mo: "5MB", nom: "julia", nom2: "mark", mot: "contract", mot2: "quote", phrase: "purchase order", etiq: "work", comp: "gmail" },
  it: { de: "da", a: "a", cc: "cc", cci: "ccn", avec: "con", objet: "oggetto", corps: "corpo", pj: "allegato", etiquette: "etichetta", dossier: "in", compte: "account", date: "data", depuis: "dal", apres: "dopo", avant: "prima", taille: "dimensione", est: "stato", priorite: "priorità", ET: "E", OU: "O", NON: "NON", moi: "io", oui: "sì", nonlu: "nonletto", lu: "letto", suivi: "contrassegnato", repondu: "risposto", transfere: "inoltrato", haute: "importante", auj: "oggi", hier: "ieri", semaine: "settimana", partout: "ovunque", envoyes: "inviati", jours: "7g", mo: "5MB", nom: "giulia", nom2: "marco", mot: "contratto", mot2: "preventivo", phrase: "ordine di acquisto", etiq: "lavoro", comp: "gmail" },
  de: { de: "von", a: "an", cc: "cc", cci: "bcc", avec: "mit", objet: "betreff", corps: "text", pj: "anhang", etiquette: "schlagwort", dossier: "ordner", compte: "konto", date: "datum", depuis: "seit", apres: "nach", avant: "vor", taille: "größe", est: "ist", priorite: "priorität", ET: "UND", OU: "ODER", NON: "NICHT", moi: "ich", oui: "ja", nonlu: "ungelesen", lu: "gelesen", suivi: "markiert", repondu: "beantwortet", transfere: "weitergeleitet", haute: "wichtig", auj: "heute", hier: "gestern", semaine: "woche", partout: "überall", envoyes: "gesendet", jours: "7t", mo: "5MB", nom: "julia", nom2: "markus", mot: "vertrag", mot2: "angebot", phrase: "offene rechnung", etiq: "arbeit", comp: "gmail" },
  es: { de: "de", a: "para", cc: "cc", cci: "cco", avec: "con", objet: "asunto", corps: "cuerpo", pj: "adjunto", etiquette: "etiqueta", dossier: "en", compte: "cuenta", date: "fecha", depuis: "desde", apres: "después", avant: "antes", taille: "tamaño", est: "es", priorite: "prioridad", ET: "Y", OU: "O", NON: "NO", moi: "yo", oui: "sí", nonlu: "noleído", lu: "leído", suivi: "destacado", repondu: "respondido", transfere: "reenviado", haute: "importante", auj: "hoy", hier: "ayer", semaine: "semana", partout: "todo", envoyes: "enviados", jours: "7d", mo: "5MB", nom: "julia", nom2: "marcos", mot: "contrato", mot2: "presupuesto", phrase: "orden de compra", etiq: "trabajo", comp: "gmail" },
  ru: { de: "от", a: "кому", cc: "копия", cci: "скрытая", avec: "участник", objet: "тема", corps: "текст", pj: "вложение", etiquette: "метка", dossier: "папка", compte: "аккаунт", date: "дата", depuis: "с", apres: "после", avant: "до", taille: "размер", est: "есть", priorite: "важность", ET: "И", OU: "ИЛИ", NON: "НЕ", moi: "я", oui: "да", nonlu: "непрочитано", lu: "прочитано", suivi: "отмечено", repondu: "отвечено", transfere: "переслано", haute: "важное", auj: "сегодня", hier: "вчера", semaine: "неделя", partout: "везде", envoyes: "отправленные", jours: "7д", mo: "5МБ", nom: "юлия", nom2: "марк", mot: "договор", mot2: "смета", phrase: "счёт на оплату", etiq: "работа", comp: "gmail" },
  zh: { de: "发件人", a: "收件人", cc: "抄送", cci: "密送", avec: "参与人", objet: "主题", corps: "正文", pj: "附件", etiquette: "标签", dossier: "文件夹", compte: "帐户", date: "日期", depuis: "自", apres: "之后", avant: "之前", taille: "大小", est: "是", priorite: "重要性", ET: "和", OU: "或", NON: "非", moi: "我", oui: "是", nonlu: "未读", lu: "已读", suivi: "已标记", repondu: "已答复", transfere: "已转发", haute: "重要", auj: "今天", hier: "昨天", semaine: "本周", partout: "全部", envoyes: "已发送", jours: "7天", mo: "5MB", nom: "王芳", nom2: "李明", mot: "合同", mot2: "报价", phrase: "采购订单", etiq: "工作", comp: "gmail" },
};

// ---------------------------------------------------------------- Dates et tailles

const JOUR = 86400000;
const RELATIFS = table({
  aujourdhui: "aujourdhui today oggi heute hoy сегодня 今天",
  hier: "hier yesterday ieri gestern ayer вчера 昨天",
  semaine: "semaine cettesemaine week thisweek settimana questasettimana woche diesewoche semana estasemana неделя этанеделя 本周 这周",
  semaineAvant: "semainederniere semainepassee lastweek settimanascorsa letztewoche semanapasada прошлаянеделя 上周",
  mois: "mois cemois cemoisci month thismonth mese questomese monat diesermonat diesenmonat mes estemes месяц этотмесяц 本月 这个月",
  moisAvant: "moisdernier moispasse lastmonth mesescorso letztermonat letztenmonat mespasado прошлыймесяц 上月 上个月",
  annee: "annee cetteannee an year thisyear anno questanno jahr diesesjahr ano esteano год этотгод 今年",
  anneeAvant: "anneederniere anneepassee lastyear annoscorso letztesjahr anopasado прошлыйгод 去年",
});
const UNITES = table({ j: "j jour jours d day days g giorno giorni t tag tage dia dias д день дня дней 天 日", s: "s sem semaine semaines w week weeks settimana settimane woche wochen semana semanas н нед недели недель 周", m: "m mois month months mese mesi monat monate mes meses м мес месяц месяца месяцев 个月", a: "a an ans annee annees y year years anno anni jahr jahre ano anos г год года лет 年" });
const LANGUES_DATES = ["fr", "en", "it", "de", "es", "ru", "zh"];

let noms = null; // « décembre », « déc », « lundi »… → son numéro
function nomsDates() {
  if (!noms) {
    noms = { mois: new Map(), jours: new Map() };
    const noter = (carte, nom, n) => {
      const cle = plier(nom).replace(/\.$/, "");
      cle.length > 1 && !/^\d/.test(cle) && !carte.has(cle) && carte.set(cle, n);
    };
    for (const langue of LANGUES_DATES) {
      for (const month of ["long", "short"]) {
        for (let n = 0; n < 12; n++) {
          noter(noms.mois, new Date(2026, n, 15).toLocaleDateString(langue, { month }), n);
          // « 31 декабря » : avec le jour, le russe décline le mois.
          noter(noms.mois, new Intl.DateTimeFormat(langue, { day: "numeric", month }).formatToParts(new Date(2026, n, 15)).find(p => p.type == "month").value, n);
        }
      }
      for (let n = 0; n < 7; n++) {
        noter(noms.jours, new Date(2026, 1, 1 + n).toLocaleDateString(langue, { weekday: "long" }), n); // le 1er février 2026 est un dimanche
      }
    }
  }
  return noms;
}

/** « hier », « 7j », « décembre 2026 », « 31/12 »… → { debut, fin } (fin exclue), ou null. */
function lirePeriode(texte, langue, maintenant) {
  const ce = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate());
  const [A, M, J] = [ce.getFullYear(), ce.getMonth(), ce.getDate()];
  const entre = (a1, m1, j1, a2, m2, j2) => ({ debut: new Date(a1, m1, j1), fin: new Date(a2, m2, j2) });
  const jour = (a, m, j) => {
    const d = new Date(a, m, j);
    return d.getMonth() == m && d.getDate() == j ? entre(a, m, j, a, m, j + 1) : null;
  };
  // Sans année : la dernière fois que cette date est passée.
  const jourPasse = (m, j) => jour(new Date(A, m, j) > ce ? A - 1 : A, m, j);
  const mois = (a, m) => (m >= 0 && m < 12 ? entre(a, m, 1, a, m + 1, 1) : null);
  const annee = a => (a < 100 ? 2000 + a : a);
  const net = plier(texte).trim().replace(/[.,]$/, "");

  const premier = new Intl.Locale(langue).getWeekInfo?.().firstDay ?? 1;
  const lundi = J - ((ce.getDay() - premier + 7) % 7);
  switch (RELATIFS.get(net.replace(/[\s_'-]/g, ""))) {
    case "aujourdhui": return entre(A, M, J, A, M, J + 1);
    case "hier": return entre(A, M, J - 1, A, M, J);
    case "semaine": return entre(A, M, lundi, A, M, lundi + 7);
    case "semaineAvant": return entre(A, M, lundi - 7, A, M, lundi);
    case "mois": return mois(A, M);
    case "moisAvant": return entre(A, M - 1, 1, A, M, 1);
    case "annee": return entre(A, 0, 1, A + 1, 0, 1);
    case "anneeAvant": return entre(A - 1, 0, 1, A, 0, 1);
  }
  let t = net.match(/^(\d{1,4})\s*([^\d\s/.-]+)$/u);
  const unite = t && UNITES.get(t[2]);
  // « 2026年 » est une année, pas une durée.
  if (unite && !(unite == "a" && t[1] > 1900)) {
    const n = Number(t[1]);
    const debut = { j: [A, M, J - n], s: [A, M, J - 7 * n], m: [A, M - n, J], a: [A - n, M, J] }[unite];
    return { debut: new Date(...debut), fin: new Date(A, M, J + 1), duree: true };
  }
  if ((t = net.match(/^((?:19|20|21)\d\d)年?$/))) {
    return entre(Number(t[1]), 0, 1, Number(t[1]) + 1, 0, 1);
  }
  if ((t = net.match(/^(\d{4})[-/.年](\d{1,2})月?(?:[-/.]?(\d{1,2})日?)?$/))) {
    return t[3] ? jour(Number(t[1]), t[2] - 1, Number(t[3])) : mois(Number(t[1]), t[2] - 1);
  }
  if ((t = net.match(/^(\d{1,2})[-/.](\d{4})$/))) {
    return mois(Number(t[2]), t[1] - 1);
  }
  if ((t = net.match(/^(\d{1,2})月(?:(\d{1,2})日)?$/))) {
    return t[2] ? jourPasse(t[1] - 1, Number(t[2])) : mois(t[1] - 1 > M ? A - 1 : A, t[1] - 1);
  }
  if ((t = net.match(/^(\d{1,2})[-/.](\d{1,2})(?:[-/.](\d{4}|\d{2}))?$/))) {
    // 12/31 aux États-Unis, 31/12 presque partout ailleurs ; un nombre au-dessus de 12 ne laisse pas de doute.
    const ordre = new Intl.DateTimeFormat(langue).formatToParts(ce).map(p => p.type);
    const moisDAbord = Number(t[2]) > 12 || (ordre.indexOf("month") < ordre.indexOf("day") && Number(t[1]) <= 12);
    const [m, j] = moisDAbord ? [t[1] - 1, Number(t[2])] : [t[2] - 1, Number(t[1])];
    return m > 11 ? null : t[3] ? jour(annee(Number(t[3])), m, j) : jourPasse(m, j);
  }
  const { mois: lesMois, jours } = nomsDates();
  if (jours.has(net)) {
    const ecart = (ce.getDay() - jours.get(net) + 7) % 7;
    return entre(A, M, J - ecart, A, M, J - ecart + 1);
  }
  // « décembre », « décembre 2026 », « 31 décembre 2026 », « December 31, 2026 », « 31 de diciembre de 2026 »
  const mots = net.replace(/(\d)(?:st|nd|rd|th|er)\b/g, "$1").split(/[\s,]+/).map(m => m.replace(/\.$/, "")).filter(m => m && m != "de" && m != "г");
  const i = mots.findIndex(m => lesMois.has(m));
  if (i < 0 || mots.length > 3) {
    return null;
  }
  const m = lesMois.get(mots[i]);
  const nombres = mots.toSpliced(i, 1);
  const an = nombres.find(x => /^(19|20|21)\d\d$/.test(x));
  const reste = nombres.filter(x => x != an);
  if (reste.length > 1 || (reste.length && !/^\d{1,2}$/.test(reste[0]))) {
    return null;
  }
  if (reste.length) {
    return an ? jour(Number(an), m, Number(reste[0])) : jourPasse(m, Number(reste[0]));
  }
  return mois(an ? Number(an) : m > M ? A - 1 : A, m);
}

/** La valeur d'un critère de date, selon le champ : intervalle { debut, fin } dont une borne peut manquer. */
function lireDate(champ, texte, langue, maintenant) {
  let valeur = texte.trim();
  const signe = valeur.match(/^(>=|<=|>|<|=)/)?.[1];
  if (signe) {
    valeur = valeur.slice(signe.length);
    champ = { ">": "apres", ">=": "depuis", "<": "avant", "<=": "jusque", "=": "date" }[signe];
  }
  const bornes = valeur.split(/\.\.+|…/);
  if (bornes.length == 2 && champ == "date") {
    const [a, b] = bornes.map(x => (x.trim() ? lirePeriode(x, langue, maintenant) : undefined));
    return a === null || b === null || (!a && !b) ? null : { debut: a?.debut, fin: b?.fin };
  }
  const p = bornes.length == 1 && lirePeriode(valeur, langue, maintenant);
  if (!p) {
    return null;
  }
  switch (champ) {
    case "depuis": return { debut: p.debut };
    case "apres": return { debut: p.duree ? p.debut : p.fin }; // « après 7j » : les 7 derniers jours
    case "avant": return { fin: p.debut };
    case "jusque": return { fin: p.fin };
  }
  return p.duree ? { debut: p.debut } : { debut: p.debut, fin: p.fin };
}

/** « >5Mo », « <100 ko » → { min } ou { max }, en octets. Sans signe : au moins. */
function lireTaille(texte) {
  const t = plier(texte).replace(/\s/g, "").match(/^(>=|<=|>|<)?(\d+(?:[.,]\d+)?)(o|b|ko|kb|k|mo|mb|m|go|gb|g|б|кб|к|мб|м|гб|г)?$/u);
  if (!t) {
    return null;
  }
  const puissance = { k: 1, к: 1, m: 2, м: 2, g: 3, г: 3 }[(t[3] ?? "k")[0]] ?? 0; // un nombre seul : des Ko
  const octets = Number(t[2].replace(",", ".")) * 1024 ** puissance;
  return t[1]?.startsWith("<") ? { max: octets } : { min: octets };
}

// ---------------------------------------------------------------- Découpage

const GUILLEMETS = { '"': '"', "“": "”", "«": "»", "„": "“" };

/** Coupe la saisie en morceaux : parenthèses, champs, phrases entre guillemets, mots. */
function decouper(texte) {
  const sortie = [];
  let i = 0;
  while (i < texte.length) {
    const c = texte[i];
    if (/\s/.test(c)) {
      i++;
    } else if (c == "(" || c == ")") {
      sortie.push({ type: c });
      i++;
    } else if (GUILLEMETS[c]) {
      const fin = texte.slice(i + 1).search(c == '"' ? /"/ : /["”»“]/);
      const dedans = fin < 0 ? texte.slice(i + 1) : texte.slice(i + 1, i + 1 + fin);
      i = fin < 0 ? texte.length : i + fin + 2;
      sortie.push({ type: "phrase", texte: dedans.trim() });
    } else if (c == "-" && /[^\s-]/.test(texte[i + 1] ?? " ")) {
      sortie.push({ type: "non" });
      i++;
    } else {
      const champ = texte.slice(i).match(/^([\p{L}\p{M}]+)[:：]/u);
      const nom = champ && LES_CHAMPS.get(plier(champ[1]));
      if (nom) {
        sortie.push({ type: "champ", champ: nom, texte: champ[1] });
        i += champ[0].length;
        continue;
      }
      const mot = texte.slice(i).match(/^[^\s()"“”«»]+/)?.[0] ?? c; // sinon un guillemet fermant tout seul
      sortie.push({ type: "mot", texte: mot });
      i += mot.length;
    }
  }
  return sortie;
}

/** Reconnaît ET, OU, SAUF. En minuscules, seulement à côté d'un critère ou d'une parenthèse : « vin ou fromage » reste du texte. */
function reperer(morceaux, langue) {
  const signes = { "&": "et", "&&": "et", "+": "et", "|": "ou", "||": "ou" };
  const mots = table(OPERATEURS);
  for (const [cle, valeur] of table(OPERATEURS_LOCAUX[langue.split("-")[0]] ?? {})) {
    mots.set(cle, valeur);
  }
  return morceaux.map((m, i) => {
    if (m.type != "mot" || morceaux[i - 1]?.type == "champ") {
      return m;
    }
    const genre = mots.get(plier(m.texte));
    const isole = x => x && x.type != "mot" && x.type != "phrase";
    const criteres = isole(morceaux[i + 1]) || morceaux[i - 2]?.type == "champ" || morceaux[i - 1]?.type == ")";
    const majuscules = m.texte == m.texte.toUpperCase();
    const type = signes[m.texte] ?? (genre && (majuscules || (criteres && m.texte.length > 1)) ? genre : null);
    return type ? { type, texte: m.texte } : m;
  });
}

// ---------------------------------------------------------------- Lecture

const DATES = ["date", "depuis", "apres", "avant"];
const TEXTES = ["texte", "de", "a", "cc", "cci", "avec", "objet", "corps", "pj", "etiquette", "dossier", "compte"];
const PERSONNES = ["de", "a", "cc", "cci", "avec"];
const guillemeter = (texte, phrase) => (phrase || /[\s()]/.test(texte) ? `"${texte}"` : texte);

/**
 * Lit ce qui a été tapé.
 *
 * @param {string} texte
 * @param {string} langue - langue de Thunderbird (ordre du jour et du mois, premier jour de la semaine)
 * @param {Date} [maintenant]
 * @returns {{arbre: ?object, ignores: string[], partout: boolean}} ignores : morceaux qui n'ont pas de sens (« date:bidule »)
 */
var lireRequete = (texte, langue, maintenant = new Date()) => {
  const morceaux = reperer(decouper(texte), langue);
  const ignores = [];
  let i = 0;

  /** Un critère, ou null si la valeur ne veut rien dire. */
  const critere = (champ, nom, valeur, phrase) => {
    const source = `${nom ? `${nom}:` : ""}${guillemeter(valeur, phrase)}`;
    const f = { champ, source };
    if (DATES.includes(champ)) {
      const p = lireDate(champ, valeur, langue, maintenant);
      return p && { ...f, champ: "date", ...p };
    }
    if (champ == "taille") {
      const p = lireTaille(valeur);
      return p && { ...f, ...p };
    }
    const net = colle(valeur);
    if (champ == "est" || champ == "priorite") {
      const etat = LES_ETATS.get(net);
      return etat && (champ == "est" || ["haute", "basse", "normale"].includes(etat)) ? { ...f, champ: "est", etat } : null;
    }
    if (valeur == "*" && champ != "texte") {
      return champ == "pj" ? { ...f, champ: "est", etat: "pj" } : champ == "etiquette" ? { ...f, champ: "est", etat: "etiquete" } : { ...f, rempli: true };
    }
    if (!phrase) {
      if (champ == "pj" && (EST_OUI.has(net) || EST_NON.has(net))) {
        const avec = { ...f, champ: "est", etat: "pj" };
        return EST_OUI.has(net) ? avec : { non: { ...avec, source: source.replace(/:.*/, ":*") } };
      }
      if (champ == "dossier" && EST_PARTOUT.has(net)) {
        return { ...f, champ: "partout" };
      }
      if (PERSONNES.includes(champ) && EST_MOI.has(net)) {
        return { ...f, moi: true };
      }
      valeur = valeur.replace(/^\*+|\*+$/g, "");
    }
    // Une virgule ou un tiret tout seul n'est pas un mot à chercher.
    return /[^\s\-–—.,:;!?&|/*]/.test(valeur) ? { ...f, valeur, pli: plier(valeur), exact: phrase } : null;
  };

  /** Lit la valeur d'un champ. Une date ou un état peut tenir en plusieurs mots : on prend la plus longue suite qui a un sens. */
  const valeurDe = (champ, nom) => {
    const debut = morceaux[i];
    if (debut?.type != "mot" && debut?.type != "phrase") {
      ignores.push(nom ? `${nom}:` : "");
      return null;
    }
    if (debut.type == "phrase" || TEXTES.includes(champ)) {
      i++;
      const f = critere(champ, nom, debut.texte, debut.type == "phrase");
      (!f && champ != "texte") && ignores.push(`${nom}:${debut.texte}`);
      return f;
    }
    let n = 1;
    while (n < 9 && morceaux[i + n]?.type == "mot") {
      n++;
    }
    for (; n > 0; n--) {
      const f = critere(champ, nom, morceaux.slice(i, i + n).map(m => m.texte).join(" "), false);
      if (f) {
        i += n;
        return f;
      }
    }
    i++;
    ignores.push(`${nom}:${debut.texte}`);
    return null;
  };

  const assembler = (cle, liste) => (liste.length > 1 ? { [cle]: liste.flatMap(x => x[cle] ?? [x]) } : (liste[0] ?? null));
  const unite = (champ, nom) => {
    const m = morceaux[i];
    if (m.type == "non") {
      i++;
      while (["et", "ou"].includes(morceaux[i]?.type)) {
        i++;
      }
      const x = i < morceaux.length && morceaux[i].type != ")" ? unite(champ, nom) : null;
      return x && (x.non ?? { non: x });
    }
    if (m.type == "(") {
      i++;
      const x = alternative(champ, nom);
      i++; // la parenthèse fermante, ou la fin
      return x;
    }
    if (m.type == "champ") {
      i++;
      return morceaux[i]?.type == "(" ? unite(m.champ, m.texte) : valeurDe(m.champ, m.texte);
    }
    return valeurDe(champ, nom);
  };
  const suite = (champ, nom) => {
    const liste = [];
    while (i < morceaux.length && !["ou", ")"].includes(morceaux[i].type)) {
      if (morceaux[i].type == "et") {
        i++;
        continue;
      }
      const x = unite(champ, nom);
      x && liste.push(x);
    }
    return assembler("et", liste);
  };
  const alternative = (champ, nom) => {
    const liste = [];
    for (;;) {
      const x = suite(champ, nom);
      x && liste.push(x);
      if (morceaux[i]?.type != "ou") {
        return assembler("ou", liste);
      }
      i++;
    }
  };

  const liste = [];
  while (i < morceaux.length) {
    const x = alternative("texte", "");
    x && liste.push(x);
    i++; // une parenthèse fermante en trop
  }
  let arbre = assembler("et", liste);
  // « dans:partout » ne trie pas les messages : il ouvre aussi la corbeille et les indésirables.
  const partout = criteres(arbre).filter(f => f.champ == "partout");
  for (const f of partout) {
    arbre = arbre && sansCritere(arbre, f);
  }
  return { arbre, ignores: ignores.filter(Boolean), partout: partout.length > 0 };
};

// ---------------------------------------------------------------- Écriture

/** Tous les critères d'un arbre. */
var criteres = nœud => (!nœud ? [] : nœud.non ? criteres(nœud.non) : (nœud.et ?? nœud.ou)?.flatMap(criteres) ?? [nœud]);

/** L'arbre sans un de ses critères. */
var sansCritere = (nœud, retire) => {
  if (nœud == retire) {
    return null;
  }
  if (nœud.non) {
    const x = sansCritere(nœud.non, retire);
    return x && { non: x };
  }
  const cle = nœud.et ? "et" : nœud.ou ? "ou" : null;
  if (!cle) {
    return nœud;
  }
  const liste = nœud[cle].map(x => sansCritere(x, retire)).filter(Boolean);
  return liste.length > 1 ? { [cle]: liste } : (liste[0] ?? null);
};

/** Réécrit un arbre comme on l'aurait tapé. */
var ecrireRequete = (nœud, mots, dansUnGroupe = false) => {
  if (!nœud) {
    return "";
  }
  if (nœud.non) {
    return nœud.non.et || nœud.non.ou ? `${mots.NON} (${ecrireRequete(nœud.non, mots)})` : `-${nœud.non.source}`;
  }
  if (nœud.et) {
    return nœud.et.map(x => ecrireRequete(x, mots, true)).join(" ");
  }
  if (nœud.ou) {
    // « de:(julien OU marie) » plutôt que « (de:julien OU de:marie) »
    const debuts = new Set(nœud.ou.map(x => (x.champ && x.champ != "texte" ? x.source.match(/^[^:]*:/)[0] : "")));
    const [debut] = debuts;
    if (dansUnGroupe && debuts.size == 1 && debut) {
      return `${debut}(${nœud.ou.map(x => x.source.slice(debut.length)).join(` ${mots.OU} `)})`;
    }
    const texte = nœud.ou.map(x => ecrireRequete(x, mots)).join(` ${mots.OU} `);
    return dansUnGroupe ? `(${texte})` : texte;
  }
  return nœud.source;
};

/** Vrai si la saisie dépasse une simple suite de mots : la liste de suggestions de Thunderbird n'a alors rien à dire. */
var requeteAvancee = (texte, langue) => reperer(decouper(texte), langue).some(m => m.type != "mot");

// ---------------------------------------------------------------- Le panneau sous le champ

/** Les conditions à remplir toutes à la fois : ce que les cases du panneau montrent et modifient. */
var conditions = arbre => (arbre ? (arbre.et ?? [arbre]) : []);

/** Le champ visé par une condition, si elle n'en vise qu'un : « de:(julien OU marie) » → "de". */
var champVise = nœud => {
  const champs = new Set((nœud.ou ?? [nœud]).map(x => x.champ));
  return champs.size == 1 ? [...champs][0] : undefined;
};

/** La saisie sans les conditions à retirer, plus une autre. Ce qui n'avait pas été compris reste en place. */
var changerConditions = (texte, langue, mots, retirer, ajout = "") => {
  const { arbre, ignores, partout } = lireRequete(texte, langue);
  const restent = conditions(arbre).filter(x => !retirer(x));
  const autres = [partout && !retirer({ champ: "partout" }) ? `${mots.dossier}:${mots.partout}` : "", ...ignores, ajout].filter(Boolean);
  // « a OU b » prend des parenthèses dès que quelque chose le suit.
  return [...restent.map(x => ecrireRequete(x, mots, restent.length + autres.length > 1)), ...autres].join(" ");
};

/** Ce qui est tapé dans une case « De » ou « À » : « julien petit » → « de:(julien petit) ». Vide s'il n'y a rien à chercher. */
var ecrireValeur = (nom, texte) => {
  const net = (texte.split('"').length % 2 ? texte : texte.replaceAll('"', "")).replace(/[()]/g, " ").trim();
  if (!/[\p{L}\p{N}*]/u.test(net)) {
    return "";
  }
  return `${nom}:${/^"[^"]*"$|^[^\s"-][^\s"]*$/.test(net) ? (EST_MOI.has(colle(net)) ? `"${net}"` : net) : `(${net})`}`;
};

/** Le premier jour de la période écrite (« 31/12 », « lundi », « décembre »), ou null. */
var lireJour = (texte, langue, maintenant = new Date()) => lirePeriode(texte, langue, maintenant)?.debut ?? null;

/** Un jour, écrit comme dans cette langue et sans espace, pour tenir dans un critère. */
var ecrireJour = (date, langue) => {
  const texte = date.toLocaleDateString(langue, { day: "2-digit", month: "2-digit", year: "numeric" });
  const lisible = !/\s/.test(texte) && +(lireJour(texte, langue) ?? 0) == +date;
  return lisible ? texte : [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, "0")).join("-");
};
