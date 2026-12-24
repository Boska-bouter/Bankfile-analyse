// V4R7 — Boska 23-12: al betaalde (of teruggekregen) inkomstenbelasting, Zvw en omzetbelasting volgens de bank, per belastingjaar en
// voor de btw per kwartaal. Een betaling telt bij het jaar (en kwartaal) waar de belasting OVER gaat, niet bij de betaaldatum: dat jaar
// komt uit het betalingskenmerk (belastingKenmerkInfo), uit de omschrijving van een teruggaaf ("OB.3EKWART21", "TERUGGAAF NR. …") of
// uit "Jaar 2019". Staat het jaar nergens, dan wordt de betaling niet toegerekend maar apart getoond bij het jaar van betalen
// (onbekend). Een teruggaaf (geld binnen) verlaagt wat al betaald is. De soort komt uit de categorie (die kan iemand zelf kiezen).
import { belastingKenmerkInfo, belastingSoortUitKenmerk } from "../classification/classify.js";
import { schoonKenmerk } from "../utils/kenmerk.js";

const IB = new Set(["Belastingen: IB", "Belastingen: IH", "Belastingen: Naheffingen IB voorgaande jaren"]);
const ZVW = new Set(["Belastingen: ZVW"]);
const OB = new Set(["Belastingen: OB", "Belastingen: Naheffingen OB voorgaande jaren"]);
const KWARTAAL_TV = { 21: 1, 24: 2, 27: 3, 30: 4 };
const MAAND = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const KW_LABEL = { "1e kwartaal": 1, "2e kwartaal": 2, "3e kwartaal": 3, "4e kwartaal": 4 };

const jaarVanBetaling = (tx) => {
  if (tx.date instanceof Date) return tx.date.getFullYear();
  if (tx.date) { const d = new Date(tx.date); if (!Number.isNaN(d.getTime())) return d.getFullYear(); }
  return Number(tx.year) || Number(String(tx.month || "").slice(0, 4)) || null;
};
const maandVan = (tx) => {
  const d = tx.date instanceof Date ? tx.date : tx.date ? new Date(tx.date) : null;
  if (d && !Number.isNaN(d.getTime())) return d.getMonth() + 1;
  return Number(String(tx.month || "").slice(5, 7)) || null;
};
// Laatste jaar (hooguit één jaar na het jaar van betalen: vooruitbetaalde voorlopige aanslag) dat eindigt op cijfer c.
const jaarUitCijfer = (c, jaarTx) => { if (!jaarTx || !/^\d$/.test(String(c))) return null; let y = jaarTx + 1; while (y % 10 !== Number(c)) y--; return y; };
const tvNaarKwartaal = (tv) => KWARTAAL_TV[tv] || (tv >= 1 && tv <= 12 ? Math.ceil(tv / 3) : null);

export function soortAlBetaald(category) {
  if (IB.has(category)) return "ib";
  if (ZVW.has(category)) return "zvw";
  if (OB.has(category)) return "ob";
  return null;
}

// V4R9 — Boska 24-12 "als het onduidelijk is zet het in controle": een eigen keuze in Controleren (bevestigdeControles
// "belJaar|<id>" = { jaar, kwartaal } of { geen: true }) gaat voor alles.
export const keuzeSleutel = (tx) => `belJaar|${tx.id}`;
const keuzeVan = (tx, keuzes) => {
  const k = keuzes?.[keuzeSleutel(tx)];
  return k && typeof k === "object" ? k : null;
};

// Belastingjaar en (btw) kwartaal van één betaling: { jaar, kwartaal, bron } of { jaar: null }.
export function belastingPeriodeVan(tx, keuzes = null) {
  const keuze = keuzeVan(tx, keuzes);
  if (keuze?.geen) return { jaar: null, kwartaal: null, bron: "geen" };
  if (keuze?.jaar) return { jaar: Number(keuze.jaar), kwartaal: keuze.kwartaal ? Number(keuze.kwartaal) : null, bron: "gekozen" };
  const tekst = `${tx.description || ""} ${tx.fullDescription || ""}`;
  const jaarTx = jaarVanBetaling(tx);
  // Teruggaaf omzetbelasting: "OB.3EKWART21" (kwartaal en jaar voluit in de omschrijving).
  const ob = /\bOB\.?\s*([1-4])\s*E?\s*KWART(?:AAL)?\.?\s*(\d{2}|\d{4})\b/i.exec(tekst);
  if (ob) {
    const j = ob[2].length === 2 ? 2000 + Number(ob[2]) : Number(ob[2]);
    return { jaar: j, kwartaal: Number(ob[1]), bron: "omschrijving", tekst: ob[0] };
  }
  // "TERUGGAAF NR. 231329362O010270": na RSIN en letter: 2 cijfers, laatste cijfer jaar, tijdvak (21/24/27/30 = kwartaal, 01-12 maand).
  const tg = /TERUGGAAF\s+NR\.?\s*\d{9}[A-Z]\d{2}(\d)(\d{2})\d\b/i.exec(tekst);
  if (tg) {
    const j = jaarUitCijfer(tg[1], jaarTx);
    if (j) return { jaar: j, kwartaal: tvNaarKwartaal(Number(tg[2])), bron: "omschrijving", tekst: tg[0] };
  }
  const info = belastingKenmerkInfo(tx);
  if (info?.jaar) {
    const kwartaal = KW_LABEL[info.periode] || (MAAND.indexOf(info.periode) >= 0 ? Math.floor(MAAND.indexOf(info.periode) / 3) + 1 : null);
    return { jaar: info.jaar, kwartaal, bron: "kenmerk" };
  }
  // Maandelijkse incasso voorlopige aanslag: "ZVW 2022 2313.29.362.W.20.01.4 … MAAND FEBRUARI" (ook IB/IH).
  const inc = /\b(?:IB\/PVV|IB|IH|ZVW|inkomstenbelasting|zorgverzekeringswet)\s+(20\d{2})\b/i.exec(tekst); // V5R1 — ook "IB/PVV 2020"
  if (inc && Number(inc[1]) <= (jaarTx ? jaarTx + 1 : 9999)) return { jaar: Number(inc[1]), kwartaal: null, bron: "omschrijving", tekst: inc[0] };
  // "onverschuldigde betaling … Jaar 2019"
  const jr = /\bJaar\s+(20\d{2})\b/i.exec(tekst);
  if (jr && Number(jr[1]) <= (jaarTx ? jaarTx + 1 : 9999)) return { jaar: Number(jr[1]), kwartaal: null, bron: "omschrijving", tekst: jr[0] };
  return { jaar: null, kwartaal: null, bron: null };
}

const leeg = () => ({ bedrag: 0, boekingen: [] });
const tel = (bak, tx) => { bak.bedrag -= Number(tx.amount) || 0; bak.boekingen.push(tx); };

// Alles wat over `jaar` betaald is (bedrag positief = betaald, negatief = per saldo teruggekregen).
// ob.kwartalen[1..4] per kwartaal, ob.zonderKwartaal = wel het jaar, niet het kwartaal.
// onbekend = betaald IN `jaar` zonder herkenbaar belastingjaar (niet meegeteld). elders = betaald in `jaar` maar over een ander jaar.
export function alBetaaldeBelasting(transactions, jaar, keuzes = null) {
  const r = {
    ib: leeg(), zvw: leeg(),
    ob: { totaal: 0, kwartalen: { 1: leeg(), 2: leeg(), 3: leeg(), 4: leeg() }, zonderKwartaal: leeg(), aangenomen: leeg() },
    onbekend: { ib: leeg(), zvw: leeg(), ob: leeg() },
    elders: { ihZvw: leeg(), ob: leeg() },
    herkomst: {}, // V5R0 — tx.id → { soort, jaar, kenmerk }: waar soort en jaar vandaan komen
  };
  if (!jaar || !Array.isArray(transactions)) return r;
  for (const tx of transactions) {
    if (!tx || tx.isMirror || tx.nietBank || tx.synthetic) continue;
    const soort = soortAlBetaald(tx.category);
    if (!soort) continue;
    const p = belastingPeriodeVan(tx, keuzes);
    if (p.bron === "geen") continue; // in Controleren: "telt niet mee"
    if (p.jaar == null) {
      if (jaarVanBetaling(tx) !== Number(jaar)) continue;
      // V4R9 — Boska 24-12: btw ontvangen in december zonder jaar gaat meestal over dat jaar zelf. Telt mee in het jaartotaal
      // (geen kwartaal), zichtbaar als aanname. Niet voor IB/Zvw: een teruggaaf daarvan gaat vaak over een eerder jaar.
      const aangenomen = decemberAanname(tx, soort);
      r.herkomst[tx.id] = herkomstBelasting(tx, keuzes, { aangenomen });
      if (aangenomen) tel(r.ob.aangenomen, tx);
      else tel(r.onbekend[soort], tx);
      continue;
    }
    if (p.jaar !== Number(jaar)) {
      if (jaarVanBetaling(tx) === Number(jaar)) tel(soort === "ob" ? r.elders.ob : r.elders.ihZvw, tx);
      continue;
    }
    r.herkomst[tx.id] = herkomstBelasting(tx, keuzes);
    if (soort === "ob") tel(p.kwartaal ? r.ob.kwartalen[p.kwartaal] : r.ob.zonderKwartaal, tx);
    else tel(r[soort], tx);
  }
  r.ob.totaal = [1, 2, 3, 4].reduce((a, k) => a + r.ob.kwartalen[k].bedrag, 0) + r.ob.zonderKwartaal.bedrag + r.ob.aangenomen.bedrag;
  return r;
}

// V4R9 — december-aanname alleen voor gewone btw (niet naheffing over eerdere jaren) die echt van de Belastingdienst komt;
// geld van een eigen rekening e.d. blijft een open punt zonder voorstel (foutenreview V4R9).
function decemberAanname(tx, soort) {
  return soort === "ob" && tx.category === "Belastingen: OB" && Number(tx.amount) > 0 && maandVan(tx) === 12
    && /belastingdienst/i.test(String(tx.counterparty || ""));
}

// Nog te betalen (+) of terug te krijgen (−) = verschuldigd − al betaald. Afronding op centen.
export const nogOpen = (verschuldigd, betaald) => Math.round(((Number(verschuldigd) || 0) - (Number(betaald) || 0)) * 100) / 100;
export const heeftBedrag = (bak) => !!bak && (bak.boekingen.length > 0 || Math.abs(bak.bedrag) >= 0.005);

// V4R9 — open punten voor Controleren: belastingbetalingen en teruggaven zonder herkenbaar jaar en zonder eigen keuze.
// voorstel = jaar van ontvangst bij btw ontvangen in december (telt al mee als aanname), anders null.
export function belastingJaarOpen(transactions, keuzes = null, opties = {}) {
  const uit = [];
  for (const tx of transactions || []) {
    if (!tx || tx.isMirror || tx.nietBank || tx.synthetic) continue;
    const soort = soortAlBetaald(tx.category);
    if (!soort || keuzeVan(tx, keuzes)) continue;
    if (belastingPeriodeVan(tx).jaar != null) continue;
    const jaar = jaarVanBetaling(tx);
    if (jaar == null) continue; // zonder bruikbare datum valt er niets te kiezen
    if (opties.zonderOb?.(jaar) && soort === "ob") continue; // KOR het hele jaar: btw telt niet
    if (opties.zonderIbZvw && soort !== "ob") continue; // BV: IB en Zvw staan niet in het overzicht
    uit.push({ tx, soort, jaar, voorstel: decemberAanname(tx, soort) ? jaar : null });
  }
  return uit.sort((a, b) => (new Date(a.tx.date) - new Date(b.tx.date)) || 0);
}

// V4R9 (foutenreview) — boekingen waarvoor al een jaar of "telt niet mee" is gekozen, om die keuze te kunnen wijzigen.
export function belastingJaarGekozen(transactions, keuzes = null) {
  const uit = [];
  for (const tx of transactions || []) {
    if (!tx || tx.isMirror || tx.nietBank || tx.synthetic) continue;
    if (!soortAlBetaald(tx.category)) continue;
    const keuze = keuzeVan(tx, keuzes);
    if (keuze) uit.push({ tx, keuze });
  }
  return uit.sort((a, b) => (new Date(a.tx.date) - new Date(b.tx.date)) || 0);
}

// V5R0 — Boska 24-12: bij elke boeking onder "Betalingen bekijken" laten zien waar soort en jaar vandaan komen.
const CODE_TEKST = { 1: "btw-aangifte", 5: "naheffing btw", 6: "loonheffing", 0: "naheffing loonheffing", 70: "inkomstenbelasting", 71: "inkomstenbelasting", 73: "inkomstenbelasting", 75: "Zvw" };
const KW_TV = { 21: "Q1", 24: "Q2", 27: "Q3", 30: "Q4" };
function kenmerkCijfers(tx) {
  const tekst = `${tx.description || ""} ${tx.fullDescription || ""} ${schoonKenmerk(tx.kenmerk)}`;
  const m = /(?<![\d])(\d{4})[ .]?(\d{4})[ .]?(\d{4})[ .]?(\d{4})(?![\d])/.exec(tekst);
  return m ? m.slice(1).join("") : null;
}
export function herkomstBelasting(tx, keuzes = null, { aangenomen = false, kiesbaar = true } = {}) {
  const k = kenmerkCijfers(tx);
  const per = belastingPeriodeVan(tx, keuzes);
  const codeUitleg = () => {
    if (!k) return "";
    const p10 = k[9], twee = k.slice(9, 11);
    const nr = `cijfers 2-9 = ${k.slice(1, 9)} (fiscaal nummer)`;
    if ("0156".includes(p10)) return `${nr}, cijfer 10 = ${p10} (${CODE_TEKST[p10]})`;
    const naam = CODE_TEKST[twee] || (/^2[3-8]$/.test(twee) ? "toeslagen" : /^7[68]$/.test(twee) ? "motorrijtuigenbelasting" : "");
    return `${nr}, cijfers 10-11 = ${twee}${naam ? ` (${naam})` : " (geen bekende belastingcode)"}`;
  };
  // Foutenreview V5R0: groep vergelijken (IH/IB, naheffing/gewoon), teruggaaf-tekst gaat voor, een afwijkend kenmerk altijd noemen.
  const eigen = tx.confidence?.level === "override";
  const basis = eigen ? "eigen keuze in het dossier" : "uit de naam en omschrijving van de boeking (zoekwoord of eerdere keuze)";
  const tekst = `${tx.description || ""} ${tx.fullDescription || ""}`;
  const teruggaafOb = /teruggaaf|teveelbet/i.test(tekst) && /\bOB\.|\bOB\s+\d|omzetbelasting/i.test(tekst);
  const kenmerkSoort = k ? belastingSoortUitKenmerk({ ...tx, description: "", fullDescription: "", kenmerk: k }) : null;
  const zelfde = (a) => !!a && (a === tx.category || (soortAlBetaald(a) && soortAlBetaald(a) === soortAlBetaald(tx.category)));
  let soort;
  const tekstSoort = !k || teruggaafOb ? belastingSoortUitKenmerk({ ...tx, kenmerk: "" }) : null; // V5R1 — ook "IB/PVV 2020", "BIJDRAGE ZVW 2020"
  if (teruggaafOb && soortAlBetaald(tx.category) === "ob") soort = eigen ? `${basis}, klopt met de omschrijving (teruggaaf omzetbelasting)` : "uit de omschrijving (teruggaaf omzetbelasting)";
  else if (tekstSoort && zelfde(tekstSoort)) {
    const wat = teruggaafOb ? "teruggaaf omzetbelasting" : tekstSoort.replace(/^Belastingen: /, "");
    soort = eigen ? `${basis}, klopt met de omschrijving (${wat})` : `uit de omschrijving (${wat})`;
  }
  else if (k && kenmerkSoort && zelfde(kenmerkSoort)) soort = eigen ? `${basis}, klopt met het betalingskenmerk (${codeUitleg()})` : `uit het betalingskenmerk: ${codeUitleg()}`;
  else if (k && kenmerkSoort) soort = `${basis}. Let op: het betalingskenmerk wijst op ${kenmerkSoort.replace(/^Belastingen: /, "")} (${codeUitleg()})`;
  else if (k) soort = `${basis} (betalingskenmerk: ${codeUitleg()})`;
  else soort = basis;
  let jaar;
  if (per.bron === "gekozen") jaar = "eigen keuze in Controleren";
  else if (per.bron === "geen") jaar = "telt niet mee (eigen keuze in Controleren)";
  else if (per.bron === "kenmerk" && k) {
    const ob = "0156".includes(k[9]);
    jaar = ob
      ? `uit het betalingskenmerk: cijfer 11 = ${k[10]} (${per.jaar}), cijfers 14-15 = ${k.slice(13, 15)}${KW_TV[k.slice(13, 15)] ? ` (${KW_TV[k.slice(13, 15)]})` : ""}`
      : `uit het betalingskenmerk: cijfer 12 = ${k[11]} (${per.jaar})`;
  } else if (per.bron === "omschrijving") jaar = `uit de omschrijving: "${per.tekst}"`;
  else if (aangenomen) jaar = "aangenomen: btw ontvangen in december zonder jaar, telt voorlopig bij dat jaar (bevestigen in Controleren)";
  else jaar = `niet te bepalen: ${k ? "het betalingskenmerk bevat bij deze code geen jaar" : "geen betalingskenmerk"} en de omschrijving noemt geen jaar${kiesbaar ? ". Jaar kiezen in Controleren" : ""}`;
  return { soort, jaar, kenmerk: k };
}
