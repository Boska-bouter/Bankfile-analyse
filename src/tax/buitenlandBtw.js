// V3R0 — controle 22-12 (voorstel 2.4, akkoord Boska): buitenlandse digitale diensten (Google Ireland, Meta, Microsoft Ireland,
// AWS, LinkedIn, Adobe, …) factureren aan een ondernemer zonder Nederlandse btw: de btw is naar de afnemer verlegd. De ondernemer
// geeft die btw aan in rubriek 4b en trekt hem in dezelfde aangifte weer af als voorbelasting (per saldo € 0). De kosten zijn dus
// het hele bankbedrag; er zit geen 21% voorbelasting in. Heeft de leverancier toch Nederlandse btw gerekend (geen btw-nummer
// opgegeven), dan zet de gebruiker dat per leverancier om bij Aanvullende controles (bevestigdeControles["verlegdNL|<naam>"]).
import { fiscalTreatmentOf } from "../classification/categories.js";
import { heeftKorPeriode, korOpDatum, korVoorObBetaling } from "./korPeriode.js";

// rubriek: "4b" = dienst van een ondernemer uit een ander EU-land, "4a" = van buiten de EU. Consumentenafrekeningen (Google Play,
// Microsoft 365 Personal via msbill) en AWS (rekent via een Nederlands filiaal Nederlandse btw) staan er bewust niet in (review V3R0).
export const BUITENLAND_VERLEGD = [
  { naam: "Google", rubriek: "4b", re: /google ireland|google cloud emea|google cloud ireland/i },
  { naam: "Meta (Facebook/Instagram)", rubriek: "4b", re: /meta platforms ireland|facebook ireland|facebook payments international|meta payments|facebk|facebook ads|instagram ads/i },
  { naam: "Microsoft", rubriek: "4b", re: /microsoft ireland/i },
  { naam: "LinkedIn", rubriek: "4b", re: /linkedin ireland/i },
  { naam: "Adobe", rubriek: "4b", re: /adobe systems software ireland|adobe ireland/i },
  { naam: "Atlassian", rubriek: "4a", re: /atlassian/i },
  { naam: "Zoom", rubriek: "4a", re: /zoom video communications|zoom\.us/i },
];

let _nl = new Set();
// App.jsx zet bij elke render welke leveranciers volgens de gebruiker toch met Nederlandse btw factureren.
export function registerBuitenlandBtw(bevestigdeControles) {
  _nl = new Set(Object.keys(bevestigdeControles || {}).filter((k) => k.startsWith("verlegdNL|") && bevestigdeControles[k]).map((k) => k.slice(10)));
}
export const buitenlandSleutel = () => [..._nl].sort().join(",");
export function buitenlandLeverancierInfo(tx) {
  const tekst = `${tx?.counterparty || ""} ${tx?.description || ""}`;
  return BUITENLAND_VERLEGD.find((x) => x.re.test(tekst)) || null;
}
export function buitenlandLeverancier(tx) { return buitenlandLeverancierInfo(tx)?.naam || null; }
export function verlegdRubriek(tx) { return buitenlandLeverancierInfo(tx)?.rubriek || "4b"; }
// Uitgave (of terugbetaling daarvan, review V3R0) op de zakelijke rekening, in een kostencategorie, bij een bekende buitenlandse leverancier die niet als "met NL-btw" is gezet.
export function isVerlegdeInkoop(tx) {
  if (!tx || tx.isMirror || tx.btwBedrag != null || !Number(tx.amount)) return false;
  if ((tx.viewType || tx.type) !== "Zakelijk") return false;
  if (fiscalTreatmentOf(tx.category, tx) !== "kosten") return false;
  const naam = buitenlandLeverancier(tx);
  return !!naam && !_nl.has(naam);
}
// Btw die in 4b wordt aangegeven (en in 5b weer afgetrokken): 21% over het bankbedrag (dat is exclusief btw).
export const btw4bVan = (bedrag) => -Number(bedrag) * 0.21; // uitgave (negatief) → positieve btw; terugbetaling → negatief
// V3R2 — verlegde btw is altijd volledig aan te geven (4a/4b), maar alleen het zakelijke en aftrekbare deel mag in 5b.
// Het niet-aftrekbare deel (categorie uitgesloten van voorbelasting, of zakelijk percentage < 100) gaat van de voorbelasting af.
export function verlegdNietAftrekbaar(tx, factor = 1, uitgesloten = false) {
  if (!isVerlegdeInkoop(tx)) return 0;
  const aftrek = uitgesloten ? 0 : Math.max(0, Math.min(1, Number(factor) || 0));
  return btw4bVan(tx.amount) * (1 - aftrek);
}

// Overzicht voor Aanvullende controles: per leverancier aantal, totaal en of het nu als verlegd telt.
export function buitenlandOverzicht(classified, bevestigdeControles) {
  const per = {};
  for (const tx of classified || []) {
    if (tx.isMirror || !(Number(tx.amount) < 0) || (tx.viewType || tx.type) !== "Zakelijk" || fiscalTreatmentOf(tx.category, tx) !== "kosten") continue;
    const naam = buitenlandLeverancier(tx);
    if (!naam) continue;
    if (heeftKorPeriode() && korOpDatum(tx)) continue; // V3R5 — binnen de KOR: korVerlegdOverzicht
    const p = (per[naam] ||= { naam, aantal: 0, bedrag: 0, jaren: new Set(), nl: !!bevestigdeControles?.[`verlegdNL|${naam}`], bevestigd: !!bevestigdeControles?.[`verlegd|${naam}`] });
    p.aantal++; p.bedrag += -tx.amount; p.jaren.add(tx.year);
  }
  return Object.values(per).map((p) => ({ ...p, jaren: [...p.jaren].sort() }));
}

// V3R2 — besluit Boska 22-12 (KOR): verlegde btw op buitenlandse diensten moet je onder de KOR wel aangeven en betalen,
// zonder aftrek. Per jaar: het bedrag van die diensten, de btw (21%) en wat er volgens de bank aan omzetbelasting is betaald.
export function korVerlegdOverzicht(classified, bevestigdeControles) {
  const per = {};
  const jaar = (y) => (per[y] ||= { jaar: y, bedrag: 0, btw: 0, betaald: 0, leveranciers: new Set(), bevestigd: !!bevestigdeControles?.[`korVerlegd|${y}`] });
  for (const tx of classified || []) {
    if (tx.isMirror) continue;
    if (isVerlegdeInkoop(tx) && (!heeftKorPeriode() || korOpDatum(tx))) { const j = jaar(tx.year); j.bedrag += -tx.amount; j.btw += btw4bVan(tx.amount); j.leveranciers.add(buitenlandLeverancier(tx)); }
  }
  for (const tx of classified || []) {
    if (tx.isMirror || tx.category !== "Belastingen: OB" || !per[tx.year] || (heeftKorPeriode() && !korVoorObBetaling(tx))) continue;
    per[tx.year].betaald += -tx.amount;
  }
  const r2 = (n) => Math.round(n * 100) / 100;
  return Object.values(per).filter((j) => j.btw > 0.004).sort((a, b) => a.jaar - b.jaar)
    .map((j) => ({ ...j, bedrag: r2(j.bedrag), btw: r2(j.btw), betaald: r2(j.betaald), leveranciers: [...j.leveranciers].filter(Boolean).sort() }));
}
