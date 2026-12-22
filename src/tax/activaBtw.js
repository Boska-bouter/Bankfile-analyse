import { buitenlandSleutel } from "./buitenlandBtw.js";
import { korOpDag, korOpDatum, heeftKorPeriode } from "./korPeriode.js";
// V2R7 — Boska 18-12: btw op bedrijfsmiddelen.
// Bankaankoop ("Zakelijk - apparatuur/machines"): de btw zit in het bankbedrag en telt via het categorietarief als voorbelasting;
// de aanschafwaarde is het bedrag excl. btw. Handmatig bedrijfsmiddel (zonder bankbetaling): de opgegeven "betaalde btw"
// telt als voorbelasting in het kwartaal van aanschaf; het geheel (waarde + btw) is inbreng uit privé.
// Het register wordt door App.jsx bij elke render gezet (zoals registerTariefInstellingen).
let _details = {};
let _kor = false;
export function registerActivaBtw({ activaDetails, korRegeling } = {}) {
  _details = activaDetails && typeof activaDetails === "object" ? activaDetails : {};
  _kor = !!korRegeling;
}
const r2 = (n) => Math.round(n * 100) / 100;

// Btw van een handmatig bedrijfsmiddel (0 bij KOR of zonder opgave).
export function handmatigeBtw(d) {
  if (!d || d.verwijderd || d.onbekend) return 0;
  // V3R5 — met een KOR-periode alleen 0 als de aanschaf binnen de KOR valt (korOpDag geeft zonder periode true bij KOR).
  if (_kor && (!heeftKorPeriode() || korOpDag(String(d.aanschafdatum || "").slice(0, 10) || null))) return 0;
  const b = Number(d.btw);
  return b > 0 ? r2(b) : 0;
}

// Boekingen die alleen de btw-berekeningen zien: één per handmatig bedrijfsmiddel met btw. Bedrag = waarde + btw (incl.),
// btwBedrag = de opgegeven btw (rawBtw/computeBtw gebruiken die in plaats van het tarief).
export function activaBtwBoekingen(year = null, details = _details) {
  const uit = [];
  for (const [key, d] of Object.entries(details || {})) {
    if (!key.startsWith("handmatig::") || !d?.aanschafdatum) continue;
    const btw = handmatigeBtw(d);
    if (!btw) continue;
    const date = new Date(d.aanschafdatum);
    if (Number.isNaN(date.getTime())) continue;
    const y = date.getFullYear();
    if (year != null && y !== Number(year)) continue;
    const mm = String(date.getMonth() + 1).padStart(2, "0");
    uit.push({
      id: `activabtw::${key}`, activaBtw: true, category: "Zakelijk - apparatuur/machines",
      amount: -r2((Number(d.aanschafwaarde) || 0) + btw), btwBedrag: btw,
      date, month: `${y}-${mm}`, year: y, counterparty: d.naam || "Bedrijfsmiddel", description: d.naam || "Bedrijfsmiddel",
    });
  }
  return uit;
}

// Btw in een bankbedrag (incl.) bij het tarief van de categorie.
export function btwUitBedrag(bedragIncl, tarief) {
  const t = Number(tarief) || 0;
  if (!(t > 0)) return 0;
  return r2(bedragIncl - bedragIncl / (1 + t / 100));
}

// Bankaankoop waarvan de aanschafwaarde gelijk is aan het bankbedrag terwijl er btw in zit.
export function lijktInclusiefBtw(activum, details, categoryBtwRates) {
  if (!activum || activum.handmatig || !details || details.onbekend || details.btwInclBevestigd) return null;
  if (heeftKorPeriode() && korOpDatum(activum.tx)) return null; // V3R5 — gekocht binnen de KOR: geen voorbelasting, incl. btw is juist
  const incl = Math.abs(Number(activum.tx?.amount) || 0);
  const tarief = categoryBtwRates?.[activum.tx?.category];
  const btw = btwUitBedrag(incl, tarief);
  if (!(btw >= 0.5) || Math.abs((Number(details.aanschafwaarde) || 0) - incl) > 0.01) return null;
  return { incl, btw, excl: r2(incl - btw), tarief: Number(tarief) };
}

// Sleutel voor useMemo-afhankelijkheden: verandert als de btw van een handmatig bedrijfsmiddel verandert.
export function activaBtwSleutel() {
  // V3R0 — ook de keuzes "toch met Nederlandse btw" bij buitenlandse leveranciers (tax/buitenlandBtw.js).
  return activaBtwBoekingen().map((t) => `${t.id}:${t.month}:${t.btwBedrag}:${t.amount}`).join("|") + "#" + buitenlandSleutel();
}
