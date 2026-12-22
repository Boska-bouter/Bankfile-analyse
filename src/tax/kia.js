// V3R3 — controle 22-12 punt 2.5: kleinschaligheidsinvesteringsaftrek (KIA) in het hoofdcijfer.
// Per bedrijfsmiddel (activa en financiële lease) beantwoordt de gebruiker "telt mee voor de KIA?":
//   kiaStatus "ja"          → telt mee in de winst, IB, Zvw, Vpb en het rapport
//   kiaStatus "uitgesloten" → telt niet mee ("Nee")
//   leeg of "kwalificeert"  → nog niet beantwoord: telt niet mee in de winst, alleen in het scenario "mogelijke KIA"
//                             ("kwalificeert" = oude keuze "Waarschijnlijk kwalificerend"; bestaande dossiers rekenen zo hetzelfde)
// Een bedrijfsmiddel van minder dan € 450 telt nooit mee (art. 3.41 Wet IB 2001). Geregistreerd vanuit App (zoals registerActivaBtw),
// gebruikt door computeYearlySummary: summary.winst = winst ná KIA, summary.winstWv = saldo winst-en-verliesrekening.
import { computeMogelijkeKia } from "./incomeTax.js";
import { groupSegmentenOpKenteken } from "./autoBijtelling.js";
import { computeAanschafwaardeBedrijfsmiddel } from "./financialLease.js";

export const KIA_MIN_PER_MIDDEL = 450;
let _reg = null;
export function registerKia({ activaSummary, activaDetails, leaseSummary, leaseDetails, actief = true } = {}) {
  _reg = actief ? { activaSummary: activaSummary || [], activaDetails: activaDetails || {}, leaseSummary: leaseSummary || [], leaseDetails: leaseDetails || {} } : null;
}
const r2 = (n) => Math.round(n * 100) / 100;
const antwoordVan = (s) => (s === "ja" ? "ja" : s === "uitgesloten" ? "nee" : "open");

// Alle bedrijfsmiddelen die in `year` zijn aangeschaft, met hun KIA-antwoord.
export function kiaItems(year, reg = _reg) {
  if (!reg) return [];
  const uit = [];
  for (const a of reg.activaSummary || []) {
    const d = reg.activaDetails?.[a.key];
    if (!d || d.onbekend || d.verwijderd || !d.aanschafdatum || !(Number(d.aanschafwaarde) > 0)) continue;
    if (new Date(d.aanschafdatum).getFullYear() !== Number(year)) continue;
    const bedrag = r2(Number(d.aanschafwaarde));
    uit.push({ soort: "activa", key: a.key, naam: d.naam || a.naam, datum: d.aanschafdatum, bedrag, antwoord: antwoordVan(d.kiaStatus), eerderWaarschijnlijk: d.kiaStatus === "kwalificeert", klein: bedrag < KIA_MIN_PER_MIDDEL });
  }
  for (const lease of reg.leaseSummary || []) {
    if (lease.category !== "Lease (financieel)") continue;
    const d = reg.leaseDetails?.[lease.key];
    if (!d || d.onbekend) continue;
    const segments = Array.isArray(d.contracts) && d.contracts.length > 0 ? d.contracts : [d];
    groupSegmentenOpKenteken(segments).forEach((group, gi) => {
      const p = group[0];
      if (!p?.soort || !p.koopprijs || !p.startdatum) return;
      if (p.soort === "auto" && p.voertuigtype !== "bestelauto") return; // personenauto: nooit KIA (zoals computeLeaseInvesteringenForYear)
      if (new Date(p.startdatum).getFullYear() !== Number(year)) return;
      const bedrag = r2(computeAanschafwaardeBedrijfsmiddel(p));
      uit.push({ soort: "lease", key: lease.key, segment: segments.indexOf(p), groep: gi, naam: p.omschrijving || p.kenteken || lease.naam || lease.counterparty || "Lease-object", datum: p.startdatum, bedrag, antwoord: antwoordVan(p.kiaStatus), eerderWaarschijnlijk: p.kiaStatus === "kwalificeert", klein: bedrag < KIA_MIN_PER_MIDDEL });
    });
  }
  return uit.sort((a, b) => String(a.datum).localeCompare(String(b.datum)));
}

// KIA over de bedrijfsmiddelen met Ja (kiaJa) en, als alle open vragen Ja worden, kiaAlsOpenJa.
export function kiaVoorJaar(year, reg = _reg) {
  const items = kiaItems(year, reg);
  const tellend = items.filter((i) => !i.klein);
  const jaTotaal = r2(tellend.filter((i) => i.antwoord === "ja").reduce((a, i) => a + i.bedrag, 0));
  const open = tellend.filter((i) => i.antwoord === "open");
  const openTotaal = r2(open.reduce((a, i) => a + i.bedrag, 0));
  const kiaJa = r2(computeMogelijkeKia(jaTotaal, year));
  const kiaAlsOpenJa = r2(computeMogelijkeKia(jaTotaal + openTotaal, year));
  return { items, jaTotaal, openTotaal, open, kiaJa, kiaAlsOpenJa, ja: tellend.filter((i) => i.antwoord === "ja") };
}

// Voor memo-afhankelijkheden (zoals activaBtwSleutel): verandert bij elk ander antwoord of bedrag.
export function kiaSleutel() {
  if (!_reg) return "uit";
  const a = (_reg.activaSummary || []).map((x) => { const d = _reg.activaDetails?.[x.key] || {}; return `${x.key}:${d.kiaStatus || ""}:${d.aanschafwaarde || ""}:${d.aanschafdatum || ""}`; });
  const l = (_reg.leaseSummary || []).map((x) => { const d = _reg.leaseDetails?.[x.key] || {}; const c = Array.isArray(d.contracts) ? d.contracts : [d]; return `${x.key}:${c.map((k) => `${k.kiaStatus || ""}:${k.koopprijs || ""}:${k.startdatum || ""}:${k.voertuigtype || ""}`).join(",")}`; });
  return [...a, ...l].join("|");
}
// Jaren met een bedrijfsmiddel (aanschaf- of startdatum), ook zonder banktransacties in dat jaar.
export function kiaJaren() {
  if (!_reg) return [];
  const j = new Set();
  for (const x of _reg.activaSummary || []) { const d = _reg.activaDetails?.[x.key]; if (d?.aanschafdatum) j.add(new Date(d.aanschafdatum).getFullYear()); }
  for (const x of _reg.leaseSummary || []) { const d = _reg.leaseDetails?.[x.key]; for (const c of (Array.isArray(d?.contracts) && d.contracts.length ? d.contracts : d ? [d] : [])) if (c?.startdatum) j.add(new Date(c.startdatum).getFullYear()); }
  return [...j].filter((y) => Number.isFinite(y));
}
