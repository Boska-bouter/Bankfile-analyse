// V4R7 — Boska 23-12: al betaalde (of teruggekregen) inkomstenbelasting, Zvw en omzetbelasting volgens de bank, per belastingjaar en
// voor de btw per kwartaal. Een betaling telt bij het jaar (en kwartaal) waar de belasting OVER gaat, niet bij de betaaldatum: dat jaar
// komt uit het betalingskenmerk (belastingKenmerkInfo), uit de omschrijving van een teruggaaf ("OB.3EKWART21", "TERUGGAAF NR. …") of
// uit "Jaar 2019". Staat het jaar nergens, dan wordt de betaling niet toegerekend maar apart getoond bij het jaar van betalen
// (onbekend). Een teruggaaf (geld binnen) verlaagt wat al betaald is. De soort komt uit de categorie (die kan iemand zelf kiezen).
import { belastingKenmerkInfo } from "../classification/classify.js";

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
// Laatste jaar (hooguit één jaar na het jaar van betalen: vooruitbetaalde voorlopige aanslag) dat eindigt op cijfer c.
const jaarUitCijfer = (c, jaarTx) => { if (!jaarTx || !/^\d$/.test(String(c))) return null; let y = jaarTx + 1; while (y % 10 !== Number(c)) y--; return y; };
const tvNaarKwartaal = (tv) => KWARTAAL_TV[tv] || (tv >= 1 && tv <= 12 ? Math.ceil(tv / 3) : null);

export function soortAlBetaald(category) {
  if (IB.has(category)) return "ib";
  if (ZVW.has(category)) return "zvw";
  if (OB.has(category)) return "ob";
  return null;
}

// Belastingjaar en (btw) kwartaal van één betaling: { jaar, kwartaal, bron } of { jaar: null }.
export function belastingPeriodeVan(tx) {
  const tekst = `${tx.description || ""} ${tx.fullDescription || ""}`;
  const jaarTx = jaarVanBetaling(tx);
  // Teruggaaf omzetbelasting: "OB.3EKWART21" (kwartaal en jaar voluit in de omschrijving).
  const ob = /\bOB\.?\s*([1-4])\s*E?\s*KWART(?:AAL)?\.?\s*(\d{2}|\d{4})\b/i.exec(tekst);
  if (ob) {
    const j = ob[2].length === 2 ? 2000 + Number(ob[2]) : Number(ob[2]);
    return { jaar: j, kwartaal: Number(ob[1]), bron: "omschrijving" };
  }
  // "TERUGGAAF NR. 231329362O010270": na RSIN en letter: 2 cijfers, laatste cijfer jaar, tijdvak (21/24/27/30 = kwartaal, 01-12 maand).
  const tg = /TERUGGAAF\s+NR\.?\s*\d{9}[A-Z]\d{2}(\d)(\d{2})\d\b/i.exec(tekst);
  if (tg) {
    const j = jaarUitCijfer(tg[1], jaarTx);
    if (j) return { jaar: j, kwartaal: tvNaarKwartaal(Number(tg[2])), bron: "omschrijving" };
  }
  const info = belastingKenmerkInfo(tx);
  if (info?.jaar) {
    const kwartaal = KW_LABEL[info.periode] || (MAAND.indexOf(info.periode) >= 0 ? Math.floor(MAAND.indexOf(info.periode) / 3) + 1 : null);
    return { jaar: info.jaar, kwartaal, bron: "kenmerk" };
  }
  // Maandelijkse incasso voorlopige aanslag: "ZVW 2022 2313.29.362.W.20.01.4 … MAAND FEBRUARI" (ook IB/IH).
  const inc = /\b(?:IB|IH|ZVW|inkomstenbelasting|zorgverzekeringswet)\s+(20\d{2})\b/i.exec(tekst);
  if (inc && Number(inc[1]) <= (jaarTx ? jaarTx + 1 : 9999)) return { jaar: Number(inc[1]), kwartaal: null, bron: "omschrijving" };
  // "onverschuldigde betaling … Jaar 2019"
  const jr = /\bJaar\s+(20\d{2})\b/i.exec(tekst);
  if (jr && Number(jr[1]) <= (jaarTx ? jaarTx + 1 : 9999)) return { jaar: Number(jr[1]), kwartaal: null, bron: "omschrijving" };
  return { jaar: null, kwartaal: null, bron: null };
}

const leeg = () => ({ bedrag: 0, boekingen: [] });
const tel = (bak, tx) => { bak.bedrag -= Number(tx.amount) || 0; bak.boekingen.push(tx); };

// Alles wat over `jaar` betaald is (bedrag positief = betaald, negatief = per saldo teruggekregen).
// ob.kwartalen[1..4] per kwartaal, ob.zonderKwartaal = wel het jaar, niet het kwartaal.
// onbekend = betaald IN `jaar` zonder herkenbaar belastingjaar (niet meegeteld). elders = betaald in `jaar` maar over een ander jaar.
export function alBetaaldeBelasting(transactions, jaar) {
  const r = {
    ib: leeg(), zvw: leeg(),
    ob: { totaal: 0, kwartalen: { 1: leeg(), 2: leeg(), 3: leeg(), 4: leeg() }, zonderKwartaal: leeg() },
    onbekend: { ib: leeg(), zvw: leeg(), ob: leeg() },
    elders: { ihZvw: leeg(), ob: leeg() },
  };
  if (!jaar || !Array.isArray(transactions)) return r;
  for (const tx of transactions) {
    if (!tx || tx.isMirror || tx.nietBank || tx.synthetic) continue;
    const soort = soortAlBetaald(tx.category);
    if (!soort) continue;
    const p = belastingPeriodeVan(tx);
    if (p.jaar == null) {
      if (jaarVanBetaling(tx) === Number(jaar)) tel(r.onbekend[soort], tx);
      continue;
    }
    if (p.jaar !== Number(jaar)) {
      if (jaarVanBetaling(tx) === Number(jaar)) tel(soort === "ob" ? r.elders.ob : r.elders.ihZvw, tx);
      continue;
    }
    if (soort === "ob") tel(p.kwartaal ? r.ob.kwartalen[p.kwartaal] : r.ob.zonderKwartaal, tx);
    else tel(r[soort], tx);
  }
  r.ob.totaal = [1, 2, 3, 4].reduce((a, k) => a + r.ob.kwartalen[k].bedrag, 0) + r.ob.zonderKwartaal.bedrag;
  return r;
}

// Nog te betalen (+) of terug te krijgen (−) = verschuldigd − al betaald. Afronding op centen.
export const nogOpen = (verschuldigd, betaald) => Math.round(((Number(verschuldigd) || 0) - (Number(betaald) || 0)) * 100) / 100;
export const heeftBedrag = (bak) => !!bak && (bak.boekingen.length > 0 || Math.abs(bak.bedrag) >= 0.005);
