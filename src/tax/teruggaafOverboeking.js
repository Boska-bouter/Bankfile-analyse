// V5R1 — Boska 24-12 (Koenders v15): een teruggaaf van de Belastingdienst komt soms op de privérekening binnen en wordt daarna
// (deels) doorgeboekt naar de zakelijke rekening ("Terug gave belastingdienst"). Die overboeking tussen eigen rekeningen telt zelf niet
// als belasting: de teruggaaf zelf telt (één keer) bij "al betaald". Hier zoeken we bij zo'n overboeking de ontvangst(en) van de
// Belastingdienst op de rekening waar het geld vandaan kwam, tot 31 dagen ervoor. Kiezen doet de app niet: is het bedrag niet gelijk of
// is er niets gevonden, dan komt het als punt in Controleren (sleutel "teruggaafOverb|<id>").
// Daarnaast: een eigen keuze voor één boeking die niet meer geldt omdat de boeking nu een overboeking tussen twee geladen eigen
// rekeningen is (vastgezet), wordt zichtbaar gemaakt (vervallenKeuze), zodat die niet ongemerkt verandert.
import { belastingSoortUitKenmerk } from "../classification/classify.js";
import { ibansMatch } from "../utils/normalization.js";
import { soortAlBetaald, belastingPeriodeVan } from "./alBetaald.js";

const BD_IBAN = /NL86INGB0002445588|NL36INGB0003445588|NL04RABO0200112244|NL89INGB0000004820/;
const isBelastingdienst = (t) => /belastingdienst/i.test(String(t.counterparty || "")) || BD_IBAN.test(String(t.counterpartyIban || "").replace(/\s+/g, "").toUpperCase());
// Alleen woorden voor een teruggaaf (niet "reservering belasting" e.d.; foutenreview V5R1).
const OVER_BELASTING = /teruggaaf|teruggave|terug ?gave|teveel ?betaald|restitutie/i;
const DAG = 24 * 3600 * 1000;
const tijd = (d) => (d instanceof Date ? d.getTime() : d ? new Date(d).getTime() : NaN);

export const teruggaafOverbSleutel = (tx) => `teruggaafOverb|${tx.id}`;

// Soort van een ontvangst van de Belastingdienst: uit de categorie of anders uit kenmerk/omschrijving.
// Alleen IB, Zvw en btw (wat bij "al betaald" telt), geen toeslagen of MRB.
function soortVan(t) {
  if (soortAlBetaald(t.category)) return t.category;
  const s = belastingSoortUitKenmerk(t);
  return soortAlBetaald(s) ? s : null;
}

export function koppelTeruggaafOverboekingen(lijst, overridesByRow = {}) {
  const ontvangsten = lijst.filter((t) => !t.isMirror && Number(t.amount) > 0 && isBelastingdienst(t) && soortVan(t));
  return lijst.map((tx) => {
    if (tx.isMirror) return tx;
    let uit = tx;
    const eigen = overridesByRow?.[tx.id]?.category;
    if (tx.transferLocked && eigen && eigen !== tx.category) uit = { ...uit, vervallenKeuze: eigen };
    if (!tx.transferLocked || !OVER_BELASTING.test(`${tx.description || ""} ${tx.fullDescription || ""}`)) return uit;
    // Rekening waar het geld vandaan kwam: bij geld binnen de tegenrekening, bij geld uit de eigen rekening.
    const bron = Number(tx.amount) > 0 ? tx.counterpartyIban : tx.ownAccount;
    const t0 = tijd(tx.date);
    if (!bron || Number.isNaN(t0)) return uit;
    const binnen = ontvangsten
      .filter((b) => b.ownAccount && ibansMatch(b.ownAccount, bron) && t0 - tijd(b.date) >= 0 && t0 - tijd(b.date) <= 31 * DAG)
      .sort((a, b) => tijd(a.date) - tijd(b.date));
    // Eerst één ontvangst met hetzelfde bedrag (dan precies die), anders alle ontvangsten in de periode (kiezen doet de gebruiker).
    const gelijk = binnen.find((b) => Math.abs(Number(b.amount) - Math.abs(Number(tx.amount))) < 1);
    const boekingen = (gelijk ? [gelijk] : binnen)
      .map((b) => ({ id: b.id, date: b.date, amount: b.amount, soort: soortVan(b), jaar: belastingPeriodeVan(b).jaar, omschrijving: b.fullDescription || b.description || "" }));
    const som = Math.round(boekingen.reduce((a, b) => a + Number(b.amount), 0) * 100) / 100;
    const exact = boekingen.length > 0 && Math.abs(som - Math.abs(Number(tx.amount))) < 1;
    return { ...uit, teruggaafKoppeling: { boekingen, som, exact } };
  });
}

// Punten voor Controleren: geen passende ontvangst of een ander bedrag, en vervallen eigen keuzes. Alleen de kant op de zakelijke
// rekening (de privékant is dezelfde overboeking).
export function teruggaafOverboekingVragen(lijst, bevestigd = {}) {
  return (lijst || []).filter((t) => !t.isMirror && t.accountType === "Zakelijk" && !bevestigd?.[teruggaafOverbSleutel(t)]
    && ((t.teruggaafKoppeling && !t.teruggaafKoppeling.exact) || t.vervallenKeuze));
}
