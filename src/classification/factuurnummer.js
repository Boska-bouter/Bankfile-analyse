// V4R1 — factuurnummer in de omschrijving (ook afgekort: Fac. Nr., fact., factuurnr, fnr, invoice, nota).
export const FACTUUR_RE = /\b(?:fact(?:uur)?(?:nummer|nr)?|fac|fnr|inv(?:oice)?|nota)\.?\s*(?:nr|nummer|no)?\.?\s*:?\s*(\d[\d-]{2,})/i;
// Een omschrijving die alleen uit een nummer in de eigen factuurreeks bestaat, zoals "2022023" of "2022-013".
export const LOS_FACTUURNUMMER_RE = /^\s*20\d{2}-?\d{3,4}\s*$/; // niet "2023 12" of "2024-01" (perioden)

import { VERZEKERAAR } from "./confidence.js";
import { fiscalTreatmentOf } from "./categories.js";
import { AUTO_NAAM } from "./classify.js";

const norm = (x) => String(x || "").replace(/\s+/g, "").toUpperCase();
const naam = (x) => String(x || "").toLowerCase().replace(/\s+/g, " ").trim();

// Besluit Boska 23-12 (meting: 238 van 241 juist): geld binnen op de zakelijke rekening met een factuurnummer, voorgesteld als
// Zakelijke inkomsten, geldt meteen als nagekeken. Niet als je die partij zelf ook betaalt (dan is het vaak een terugbetaling).
export function keurFactuurOmzetGoed(lijst) {
  const betaaldAan = new Set();
  for (const t of lijst) if (!t.isMirror && t.amount < 0) { if (t.counterpartyIban) betaaldAan.add(norm(t.counterpartyIban)); if (t.counterparty) betaaldAan.add(naam(t.counterparty)); }
  return lijst.map((t) => {
    if (t.isMirror || t.transferLocked || !(t.amount > 0) || t.accountType !== "Zakelijk" || t.category !== "Zakelijke inkomsten") return t;
    const lvl = t.confidence?.level;
    if (lvl !== "heuristic" && lvl !== "fallback") return t;
    if (t.confidence?.twijfel || t.confidence?.geleerd || (t.gedeeld && !t.gedeeld.zeker)) return t; // twijfel of onzeker voorstel: blijft nakijken
    if ((t.counterpartyIban && betaaldAan.has(norm(t.counterpartyIban))) || (t.counterparty && betaaldAan.has(naam(t.counterparty)))) return t;
    // V4R3 — besluit Boska 23-12: geld van een verzekeraar kan een schade-uitkering zijn, dus blijft dat een vraag.
    if (VERZEKERAAR.test(` ${t.counterparty || ""} ${t.description || ""}`.toLowerCase())) return t;
    const tekst = String(t.fullDescription || t.description || "");
    if (!FACTUUR_RE.test(tekst) && !LOS_FACTUURNUMMER_RE.test(String(t.description || ""))) return t;
    return { ...t, confidence: { level: "keyword", label: "Factuurnummer in de omschrijving: automatisch goedgekeurd als omzet", factuurAuto: true } };
  });
}

// V4R3 — besluit Boska 23-12 (kaart "Bedrijf onder € 450 + verzekeraar"): geld eruit van de zakelijke rekening met een factuurnummer in de
// omschrijving, aan een tegenpartij met een rechtsvorm (B.V., N.V., V.O.F. …) en onder € 450, is meteen nagekeken. Vanaf € 450 blijft het
// een vraag (mogelijk bedrijfsmiddel). Personen, webshops (betaaldienst), software, marketing en verzekeringen blijven een controlepunt.
// Meting 10 testdossiers: 100 open punten minder, 66 van 73 bekende keuzes exact, 68 fiscaal gelijk.
// Alleen als los woord na een spatie (niet in voorletters zoals "J.C.V. de Boer"); geen C.V. (cv-ketel).
export const RECHTSVORM = /(?:^|[\s,(])(b\.?\s?v\.?|n\.?\s?v\.?|v\.?\s?o\.?\s?f\.?|gmbh|bvba|ltd|s\.?a\.?r\.?l\.?)(?=$|[\s,)])/i;
export const FACTUUR_KOSTEN_GRENS = 450;
const NIET_AUTOMATISCH = new Set(["Webshops & online aankopen", "Software & Online diensten", "Marketing-website", "Overboekingen aan personen", "Overig"]);
const DIENST_IN_NAAM = /\s(via|by)\s|mollie|multisafepay|buckaroo|pay\.nl|ingenico|adyen|stripe|paypal|klarna|tikkie|betaalverzoek|\bwww\.|[a-z0-9-]\.(nl|com|eu|de|be|shop|store)\b/i;
// Eten en drinken: vaak een gemengde bon (9% en 21%), dus geen stille goedkeuring.
const ETEN_NAAM = /hanos|sligro|bidfood|makro|metro|slager|bakker|groothandel|food|horeca|zuivel|groente|\bvis(handel)?\b/i;
export function keurFactuurKostenGoed(lijst) {
  return lijst.map((t) => {
    if (t.isMirror || t.transferLocked || !(t.amount < 0) || t.accountType !== "Zakelijk") return t;
    if (Math.abs(t.amount) >= FACTUUR_KOSTEN_GRENS) return t;
    const lvl = t.confidence?.level;
    if (lvl !== "heuristic" && lvl !== "fallback") return t;
    if (t.confidence?.twijfel || t.confidence?.geleerd || (t.gedeeld && !t.gedeeld.zeker)) return t;
    // Een soort die alleen uit de naam is geraden (Autokosten bij "Auto…", Energie-water …) blijft een vraag.
    if (t.confidence?.soortUitNaam || t.category === "Zakelijke inkoop voedingsmiddelen") return t;
    if (NIET_AUTOMATISCH.has(t.category) || /^Verzekering|^AOV|^Priv[eé]|^Lease|apparatuur|^Leningen/.test(t.category) || fiscalTreatmentOf(t.category, t) !== "kosten") return t;
    const partij = String(t.counterparty || "");
    if (!RECHTSVORM.test(partij) || DIENST_IN_NAAM.test(partij) || ETEN_NAAM.test(partij)) return t;
    if (!FACTUUR_RE.test(String(t.fullDescription || t.description || ""))) return t;
    if (AANBETALING.test(`${t.description || ""} ${t.fullDescription || ""}`)) return t;
    // Verzekeringen blijven een vraag (Boska 23-12), ook als de naam geen bekende verzekeraar is (You Sure B.V.: polis/premie).
    if (VERZEKERAAR.test(` ${partij} ${t.description || ""}`.toLowerCase()) || /\bpolis|premie|you ?sure/i.test(`${partij} ${t.description || ""} ${t.fullDescription || ""}`)) return t;
    // Een incasso (machtiging) is vaak huur of een abonnement (Dakhlaoui: opslagbox 64× als huur): blijft een vraag.
    if (/incasso|machtiging|doorlopende/i.test(`${t.description || ""} ${t.fullDescription || ""}`)) return t;
    return { ...t, confidence: { level: "keyword", label: `Factuurnummer, betaling onder € ${FACTUUR_KOSTEN_GRENS} aan een bedrijf: automatisch goedgekeurd`, factuurAuto: true } };
  });
}

// V4R3 — Boska 23-12: een aanbetaling bij een autobetaling altijd ter controle, ook met factuurnummer of tegenpartijkeuze: het kan de
// aankoop van een auto zijn (dan bij Activa) of een deel van een leasecontract (dan bij Lease). Een keuze voor deze ene boeking gaat voor.
export const AANBETALING = /\baanbetaling/i;
const AUTO_CATEGORIEEN = /^(Autokosten|Lease|Brandstof|Verzekering: Auto|Belastingen: MRB)/;
const AUTO_TEKST = /\bauto|kenteken|\blease|[a-z]-klasse\b|\bpersonenauto|bestelauto|bestelbus|\bbusje/i;
export const AANBETALING_LABEL = "Aanbetaling voor een auto: aankoop van een auto (zet hem dan bij Activa) of een deel van een leasecontract (zet hem dan bij Lease)?";
export function markeerAutoAanbetaling(lijst, overridesByRow = {}) {
  return lijst.map((t) => {
    if (t.isMirror || t.transferLocked || !(t.amount < 0) || overridesByRow[t.id]) return t;
    const tekst = `${t.description || ""} ${t.fullDescription || ""}`;
    if (!AANBETALING.test(tekst)) return t;
    if (!AUTO_CATEGORIEEN.test(t.category || "") && !AUTO_NAAM.test(String(t.counterparty || "")) && !AUTO_TEKST.test(tekst)) return t;
    return { ...t, confidence: { level: "heuristic", label: AANBETALING_LABEL, aanbetaling: true } };
  });
}
