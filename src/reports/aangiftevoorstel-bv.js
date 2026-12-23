// BV-variant van het Aangiftevoorstel — een apart bestand in plaats van vertakkingen in
// aangiftevoorstel.js, zodat een wijziging aan de ene rapportvorm de andere nooit per ongeluk kan
// raken (zie het bouwplan). Hergebruikt bewust dezelfde onderliggende, categorie-gedreven
// berekeningen als de zzp-versie (computeYearlySummary, computeIbBoxMapping) — die zijn al
// rechtsvorm-onafhankelijk (Route B: gebaseerd op fiscalTreatmentOf(categorie), niet op wie de
// ondernemer is) — en voegt daar de BV-specifieke belastinglaag (Vpb/box 2) en balansmutaties
// (rekening-courant, kapitaalstorting, dividend) overheen.
import { verrekenVolgensKeuze } from "../tax/verliesverrekening.js";
import { getVerliesKeuze } from "../tax/incomeTax.js";
import { factuurjaarRegel } from "../classification/factuurjaar.js";
import { CATEGORY_ORDER, fiscalTreatmentOf } from "../classification/categories.js";
import { computeBtw, computeQuarterlyBtwForYear } from "../tax/btw.js";
import { computeYearlySummary } from "../tax/yearlySummary.js";
import { estimateVpb, estimateBox2, checkGebruikelijkLoon } from "../tax/vpb.js";
import { computeRekeningCourantVerloop, computeEigenVermogenVerloop } from "../tax/bv.js";
import { computeIbBoxMapping } from "../tax/boxMapping.js";
import { computeChecklistLikeDataForYear } from "../tax/checklist.js";
import { classifyContinuityGap } from "../importers/transactions.js";
import { computeActivaSummary, computeActivaAfschrijvingForYear, computeInvesteringenForYear } from "../tax/activa.js";
import { computeMogelijkeKia } from "../tax/incomeTax.js";
import { kiaVoorJaar } from "../tax/kia.js";
import { computeLoanRenteForYear, computeLeaseRenteForYear } from "../tax/loanAmortization.js";
import { computeOnbetaaldGedeelteKoop, computeFinancialLeaseRate } from "../tax/financialLease.js";
import { computeLeaseAutoKostenVoorJaar, computeLeaseInvesteringenForYear, MINIMALE_AFSCHRIJVINGSTERMIJN_AUTO_JAREN } from "../tax/autoBijtelling.js";
import { werkruimteRegelHtml } from "./werkruimteBlok.js";
import { computeGedeeldeHuurVoorJaar, computeGedeeldeEnergieVoorJaar, computeGedeeldeGemeentelijkeKostenVoorJaar } from "../tax/gedeeldeHuur.js";
import { eur } from "../utils/amounts.js";
import { downloadRapport } from "./download.js";

// V23 — ÉÉN plek waar de winst van een BV per jaar wordt bepaald, gebruikt door (a) de jaarsectie hieronder,
// (b) de voorberekening voor het eigen-vermogen-verloop en (c) de kaart op Overzicht (App.jsx). Voorheen
// rekenden die drie net iets anders (lease-afschrijving, %-splitsing, deels-zakelijke huur) waardoor kaart
// en rapport uiteenliepen. `opties`: { categoryZakelijkPercentage, autoStatus, heeftLeaseAuto,
// huurZakelijkPercentageStatus, energieZakelijkPercentageStatus, gemeentelijkeKostenZakelijkPercentageStatus }.
// Zonder de bewuste zzp-onderdelen: geen onttrekking/km-vergoeding (bij een BV is de bijtelling loon in natura).
export function computeBvWinstInvoer(year, classified, categoryBtwRates, btwVerlegd, loanSummary, loanDetails, leaseSummary, leaseDetails, activaDetails, opties = {}) {
  const loanRente = computeLoanRenteForYear(loanSummary || [], loanDetails || {}, year);
  const leaseRente = computeLeaseRenteForYear(leaseSummary || [], leaseDetails || {}, year, computeOnbetaaldGedeelteKoop, computeFinancialLeaseRate);
  const renteAftrekbaar = (loanRente?.totaalRente || 0) + (leaseRente?.totaalRente || 0);
  const activaAfschrijving = computeActivaAfschrijvingForYear(computeActivaSummary(classified, activaDetails), activaDetails || {}, year);
  const leaseAutoKosten = computeLeaseAutoKostenVoorJaar(leaseSummary, leaseDetails, year, classified, categoryBtwRates, btwVerlegd);
  const leaseAutoWinstCorrectie = (leaseAutoKosten?.afschrijvingTotaal || 0) - (leaseAutoKosten?.boekresultaatBeeindigingTotaal || 0);
  const gedeeldeHuur = computeGedeeldeHuurVoorJaar(classified, year, opties.huurZakelijkPercentageStatus, categoryBtwRates, btwVerlegd);
  const gedeeldeEnergie = computeGedeeldeEnergieVoorJaar(classified, year, opties.energieZakelijkPercentageStatus, categoryBtwRates, btwVerlegd);
  const gedeeldeGem = computeGedeeldeGemeentelijkeKostenVoorJaar(classified, year, opties.gemeentelijkeKostenZakelijkPercentageStatus, categoryBtwRates, btwVerlegd);
  const winstCorrectie = leaseAutoWinstCorrectie + (activaAfschrijving?.totaalAfschrijving || 0)
    - (gedeeldeHuur?.nietAftrekbaarBedrag || 0) - (gedeeldeEnergie?.nietAftrekbaarBedrag || 0) - (gedeeldeGem?.nietAftrekbaarBedrag || 0);
  return { renteAftrekbaar, winstCorrectie, leaseAutoWinstCorrectie, activaAfschrijving, leaseAutoKosten };
}
export function computeBvSummary(year, classified, categoryBtwRates, btwVerlegd, loanSummary, loanDetails, leaseSummary, leaseDetails, activaDetails, opties = {}) {
  const inv = computeBvWinstInvoer(year, classified, categoryBtwRates, btwVerlegd, loanSummary, loanDetails, leaseSummary, leaseDetails, activaDetails, opties);
  return computeYearlySummary(classified, year, categoryBtwRates, btwVerlegd, [], [], [], inv.renteAftrekbaar, inv.winstCorrectie, opties.categoryZakelijkPercentage ?? null, opties.autoStatus ?? null, !!opties.heeftLeaseAuto);
}

// V20 — verzamelt per jaarsectie het totaal (BTW + Vpb) voor de meerjaren-slotregel.
let JAAR_TOTALEN_BV = [];
// nieuw-V7R9 — voor de fiscale regressietest (window.__bt.fiscaal).
export function laatsteJaarTotalenBv() { return JAAR_TOTALEN_BV.map((j) => ({ ...j })); }

const STATUS_EMOJI = { groen: "🟢", oranje: "🟠", rood: "🔴" };
const STATUS_TEKST = { groen: "Klaar voor controle", oranje: "Controle nodig", rood: "Mogelijk ontbreekt een periode" };
// v262 — zelfde kaartindeling als aangiftevoorstel.js (zzp): kerncijfers, BTW en dossierstatus als
// drie los te lezen kaarten, met kleur op de statuskaart i.p.v. alleen een emoji in platte tekst.
const STATUS_KAART_CLASS = { groen: "status-kaart-groen", oranje: "status-kaart-oranje", rood: "status-kaart-rood" };

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function rubriekBlok(nr, naam, totaal, toelichting, perCategorie) {
  if (!totaal) return "";
  return `
  <div class="rubriek"><span>${nr ? `${nr}. ` : ""}${esc(naam)}</span><span class="num">${eur(totaal)}</span></div>
  ${toelichting ? `<p class="toelichting">${toelichting}</p>` : ""}
  ${categorieDetailHtml(perCategorie)}`;
}

// Elke categorieregel klapt open ("bron") naar de transacties erachter. Alleen op het scherm: voor
// download en print haalt stripBronHtml (aangiftevoorstel.js) dit weer weg.
let BRON_CTX = null; // { classified, year } — gezet door buildYearSectionBv
const MAX_BRON_RIJEN = 100;
function bronTabelHtml(categorie) {
  if (!BRON_CTX) return "";
  const cats = Array.isArray(categorie) ? categorie : [categorie];
  const rijen = BRON_CTX.classified
    .filter((t) => !t.isMirror && t.year === BRON_CTX.year && cats.includes(t.category))
    .sort((a, b) => a.date - b.date);
  if (rijen.length === 0) return "";
  const totaal = rijen.reduce((a, t) => a + (t.amount || 0), 0);
  return `<div class="bron-inhoud"><table>
    <tr><th>Datum</th><th>Tegenpartij</th><th>Omschrijving</th><th class="num">Bedrag (bank)</th></tr>
    ${rijen.slice(0, MAX_BRON_RIJEN).map((t) => `<tr><td>${fmtDatum(t.date)}</td><td>${esc(t.counterparty)}</td><td>${esc(String(t.description || "").slice(0, 70))}</td><td class="num">${eur(t.amount)}</td></tr>`).join("")}
    ${rijen.length > MAX_BRON_RIJEN ? `<tr><td colspan="4"><em>… en ${rijen.length - MAX_BRON_RIJEN} meer — zie de app (Categorieën) voor de volledige lijst.</em></td></tr>` : ""}
    <tr class="total"><td colspan="3">${rijen.length} transactie${rijen.length === 1 ? "" : "s"}</td><td class="num">${eur(totaal)}</td></tr>
  </table><p class="toelichting">Bedragen zoals op het afschrift (incl. BTW). In dit voorstel staan ze netto (excl. BTW) en, waar van toepassing, na het zakelijke percentage.</p></div>`;
}
function categorieDetailHtml(perCategorie) {
  if (!perCategorie || perCategorie.length === 0) return "";
  return perCategorie.map((r) => {
    const bron = bronTabelHtml(r.bronCats || r.categorie);
    return bron
      ? `<details class="bron"><summary class="categorie-detail"><span>${esc(r.categorie)} <span class="bron-knop" title="Waar komt dit bedrag vandaan?">ⓘ bron</span></span><span class="num">${eur(r.getekend != null ? r.getekend : r.totaal)}</span></summary>${bron}</details>`
      : `<div class="categorie-detail"><span>${esc(r.categorie)}</span><span class="num">${eur(r.getekend != null ? r.getekend : r.totaal)}</span></div>`;
  }).join("");
}

const fmtDatum = (d) => (d ? new Date(d).toLocaleDateString("nl-NL") : "onbekend");

function buildAlgemeneGegevensHtml(year, importDiagnostics, accountTypeByFile, classified, gatenDitJaar, geelGatenDitJaar) {
  if (!importDiagnostics || importDiagnostics.length === 0) return "";
  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year, 11, 31, 23, 59, 59);
  const relevanteBestanden = importDiagnostics.filter((d) => d.from && d.to && d.from <= yearEnd && d.to >= yearStart);
  const bestandRows = relevanteBestanden
    .map((d) => {
      const type = accountTypeByFile?.[d.fileName] || "onbekend";
      return `<tr><td>${esc(d.fileName)}</td><td>${esc(type)}</td><td>${fmtDatum(d.from)} — ${fmtDatum(d.to)}</td><td class="num">${d.importedCount}</td></tr>`;
    })
    .join("");
  const zakTxDitJaar = classified.filter((tx) => (tx.viewType || tx.type) === "Zakelijk" && !tx.isMirror && tx.year === year).length;
  const gatenHtml = gatenDitJaar.length > 0
    ? `<p class="toelichting" style="color:#b45309;">⚠ Mogelijk ontbreekt een periode: tussen ${esc(gatenDitJaar[0].fileA)} (t/m ${fmtDatum(gatenDitJaar[0].aTo)}) en ${esc(gatenDitJaar[0].fileB)} (vanaf ${fmtDatum(gatenDitJaar[0].bFrom)}) sluit het saldo niet aan (verschil ${eur(gatenDitJaar[0].diff)}, groter dan €1000) — de moeite waard om na te gaan.</p>`
    : "";
  // v260 — €500–€999 is nog geen "gat" (dat blijft ≥€1000), maar wel meer dan de gebruikelijke
  // afronding — een lichtere, informatieve opmerking i.p.v. de rode waarschuwing hierboven.
  const geelGatenHtml = gatenDitJaar.length === 0 && geelGatenDitJaar?.length > 0
    ? `<p class="toelichting">Let op: tussen ${esc(geelGatenDitJaar[0].fileA)} (t/m ${fmtDatum(geelGatenDitJaar[0].aTo)}) en ${esc(geelGatenDitJaar[0].fileB)} (vanaf ${fmtDatum(geelGatenDitJaar[0].bFrom)}) sluit het saldo niet helemaal aan (verschil ${eur(geelGatenDitJaar[0].diff)}) — nog geen echt gat, maar wel de moeite waard om even te bekijken.</p>`
    : "";
  return `
  <h2>Algemene gegevens</h2>
  <table>
    <thead><tr><th>Bankbestand</th><th>Type</th><th>Periode gedekt</th><th class="num">Transacties</th></tr></thead>
    <tbody>${bestandRows}</tbody>
  </table>
  <p class="toelichting">Aantal zakelijke transacties in ${year}: ${zakTxDitJaar}.</p>
  ${gatenHtml}${geelGatenHtml}`;
}

function buildYearSectionBv(
  year, classified, categoryBtwRates, btwVerlegd, voorbelastingExcluded, periodeQuarterOverrides,
  loanSummary, loanDetails, leaseSummary, leaseDetails, activaDetails, importDiagnostics, accountTypeByFile,
  fileContinuity, kwartaalStatus, rcVerloop, evVerloop, heeftHolding, opties = {}
) {
  const zakItems = classified.filter((tx) => !tx.isMirror && tx.year === year && fiscalTreatmentOf(tx.category, tx) !== "geen");
  BRON_CTX = { classified, year };
  const loanRenteForYear = computeLoanRenteForYear(loanSummary || [], loanDetails || {}, year);
  const leaseRenteForYear = computeLeaseRenteForYear(leaseSummary || [], leaseDetails || {}, year, computeOnbetaaldGedeelteKoop, computeFinancialLeaseRate);
  const renteAftrekbaar = (loanRenteForYear?.totaalRente || 0) + (leaseRenteForYear?.totaalRente || 0);
  // "Zakelijk - apparatuur/machines" telt niet als volledige kosten mee in yearlySummary.js (zie de
  // toelichting daar). activaSummary/activaAfschrijvingForYear moeten daarom vóór
  // computeYearlySummary worden bepaald, zodat de daadwerkelijk berekende afschrijving alsnog wordt
  // meegeteld — exact dezelfde constructie als bij de zzp-variant.
  const activaSummary = computeActivaSummary(classified, activaDetails);
  const activaAfschrijvingForYear = computeActivaAfschrijvingForYear(activaSummary, activaDetails || {}, year);
  // v205: de afschrijving (en een eventueel boekresultaat bij vroegtijdige verkoop/veiling, zie
  // hieronder) van een gekapitaliseerd financieel-leaseobject (auto/machine, "Soort" ingevuld) telde
  // tot nu toe NERGENS mee in de winst/Vpb van een BV — dat was al zo vóórdat de v201-bijtelling en de
  // v205-beëindiging werden toegevoegd (een pre-existent gat t.o.v. de zzp-variant, die dit al wel
  // meetelde). Nu vóór computeYearlySummary bepaald, net als bij de zzp-variant, zodat de daadwerkelijk
  // berekende afschrijving alsnog in de winst wordt meegeteld. Bewust ZONDER de "onttrekking" (de
  // zzp-specifieke aftopping van autokosten op het privégebruik) — die correctie is bij een BV niet van
  // toepassing: de volledige leasekosten blijven op vennootschapsniveau altijd aftrekbaar, bijtelling
  // is bij een BV loon in natura bij de DGA (zie bijtellingPrivegebruikAuto hieronder), geen
  // winstcorrectie.
  const leaseAutoKostenBv = computeLeaseAutoKostenVoorJaar(leaseSummary, leaseDetails, year, classified, categoryBtwRates, btwVerlegd);
  const leaseAutoWinstCorrectieBv = (leaseAutoKostenBv?.afschrijvingTotaal || 0) - (leaseAutoKostenBv?.boekresultaatBeeindigingTotaal || 0);
  const summary = computeBvSummary(year, classified, categoryBtwRates, btwVerlegd, loanSummary, loanDetails, leaseSummary, leaseDetails, activaDetails, opties);
  const vpbEstimate = estimateVpb(summary.winst, year);
  const ib = computeIbBoxMapping(zakItems, loanRenteForYear, leaseRenteForYear, activaAfschrijvingForYear, categoryBtwRates, btwVerlegd, null, year, null, null, null, { huur: opties.huurZakelijkPercentageStatus, energie: opties.energieZakelijkPercentageStatus, gemeentelijk: opties.gemeentelijkeKostenZakelijkPercentageStatus });

  // v204: KIA (kleinschaligheidsinvesteringsaftrek) gold tot nu toe alleen in het zzp-rapport, maar is
  // net zo goed van toepassing op een BV onder de Vpb — computeInvesteringenForYear/computeMogelijkeKia
  // zijn generieke, rechtsvorm-onafhankelijke functies (zelfde als bij de zzp-variant in
  // aangiftevoorstel.js). "Ná mogelijke KIA*" is ook hier een apart scenario naast de winst
  // hierboven — geen automatische correctie, want niet elke investering kwalificeert<!--V--> (zie Bijlage)<!--/V-->.
  // KIA-grondslag: activaregister + financiële-lease-objecten (auto/machine) samen — zie
  // computeLeaseInvesteringenForYear in tax/autoBijtelling.js voor waarom een geleasede personenauto
  // daar bewust NIET in meetelt (KIA geldt daar fiscaal niet voor), en een bestelauto/machine wel.
  const activaInvesteringenForYear = computeInvesteringenForYear(activaSummary, activaDetails || {}, year);
  const leaseInvesteringenForYear = computeLeaseInvesteringenForYear(leaseSummary, leaseDetails, year);
  const investeringenForYear = {
    totaalInvestering: activaInvesteringenForYear.totaalInvestering + leaseInvesteringenForYear.totaalInvestering,
    onvolledig: activaInvesteringenForYear.onvolledig + leaseInvesteringenForYear.onvolledig,
  };
  const mogelijkeKia = investeringenForYear.totaalInvestering > 0 ? computeMogelijkeKia(investeringenForYear.totaalInvestering, year) : 0;
  // V3R3 — controle 2.5: KIA over bedrijfsmiddelen met "Ja" zit al in summary.winst (Vpb-grondslag); winstWv = resultaat.
  const kiaInfo = kiaVoorJaar(year);
  const kiaExtraOpen = Math.max(0, kiaInfo.kiaAlsOpenJa - kiaInfo.kiaJa);
  void mogelijkeKia;
  const winstWv = summary.winstWv ?? summary.winst;
  const winstNaKia = summary.winst - kiaExtraOpen;
  const vpbEstimateNaKia = estimateVpb(winstNaKia, year);

  // DGA-salaris en dividend van dit jaar — voor de gebruikelijk-looncheck en de box 2-schatting.
  const dgaSalarisDitJaar = Math.abs(classified.filter((tx) => tx.category === "DGA-salaris" && !tx.isMirror && tx.year === year).reduce((a, tx) => a + tx.amount, 0));
  const dividendDitJaar = Math.abs(classified.filter((tx) => tx.category === "Dividenduitkering" && !tx.isMirror && tx.year === year).reduce((a, tx) => a + tx.amount, 0));
  // v201: bijtelling privégebruik auto bij een financial-lease auto van de BV. Dit is GEEN correctie
  // op de winst/Vpb (de volledige leasekosten blijven op vennootschapsniveau gewoon aftrekbaar,
  // ongewijzigd) — bijtelling hoort bij een BV bij de DGA persoonlijk, als loon in natura, en telt
  // dus mee voor de gebruikelijk-loonregeling en de loonheffing. computeLeaseAutoKostenVoorJaar is
  // dezelfde functie als voor een zzp'er, maar we gebruiken hier bewust normaleBijtellingTotaal (de
  // volledige, ongecapte bijtelling) — niet de afgetopte "onttrekking", die alleen relevant is voor
  // de zzp-winstcorrectie (aftopping op werkelijke autokosten hoort niet bij een BV/loon-in-natura).
  const bijtellingPrivegebruikAuto = leaseAutoKostenBv?.normaleBijtellingTotaal || 0;
  const gebruikelijkLoon = checkGebruikelijkLoon(dgaSalarisDitJaar + bijtellingPrivegebruikAuto, year);
  const box2Estimate = estimateBox2(dividendDitJaar, year);
  const rc = rcVerloop[year] || { mutatieDitJaar: 0, standEindJaar: 0 };
  const ev = evVerloop[year] || { kapitaalstorting: 0, resultaatNaVpb: winstWv - vpbEstimate.belasting, dividend: dividendDitJaar, standEindJaar: null };

  const gatenDitJaar = (fileContinuity || []).filter(
    (g) => !g.ok && classifyContinuityGap(g.diff) === "rood" && (g.aTo.getFullYear() === year || g.bFrom.getFullYear() === year)
  );
  const geelGatenDitJaar = (fileContinuity || []).filter(
    (g) => !g.ok && classifyContinuityGap(g.diff) === "geel" && (g.aTo.getFullYear() === year || g.bFrom.getFullYear() === year)
  );
  const algemeneGegevensHtml = buildAlgemeneGegevensHtml(year, importDiagnostics, accountTypeByFile, classified, gatenDitJaar, geelGatenDitJaar);

  const zakTotals = {};
  const zakBtwByCat = {};
  for (const tx of zakItems) {
    zakTotals[tx.category] = (zakTotals[tx.category] || 0) + tx.amount;
    zakBtwByCat[tx.category] = (zakBtwByCat[tx.category] || 0) + computeBtw(tx, categoryBtwRates, btwVerlegd);
  }
  const zakGrandTotal = Object.values(zakTotals).reduce((a, b) => a + b, 0);
  const zakGrandBtw = Object.values(zakBtwByCat).reduce((a, b) => a + b, 0);
  const catRows = CATEGORY_ORDER.filter((c) => c in zakTotals)
    .map((c) => {
      const bruto = zakTotals[c];
      const btw = zakBtwByCat[c] || 0;
      return `<tr><td>${esc(c)}</td><td class="num">${eur(bruto)}</td><td class="num">${eur(bruto - btw)}</td><td class="num">${eur(btw)}</td></tr>`;
    })
    .join("");

  // BTW werkt voor een BV hetzelfde als voor een zzp — de KOR is alleen niet van toepassing
  // (rechtspersonen kunnen er geen gebruik van maken), dus hier altijd de volledige kwartaalberekening.
  const kwartalen = computeQuarterlyBtwForYear(classified, year, categoryBtwRates, btwVerlegd, voorbelastingExcluded, periodeQuarterOverrides, opties.huurZakelijkPercentageStatus, opties.categoryZakelijkPercentage, opties.autoStatus, !!opties.heeftLeaseAuto, opties.energieZakelijkPercentageStatus, opties.gemeentelijkeKostenZakelijkPercentageStatus);
  // Alle vier kwartalen tonen, ook als er in een kwartaal niets te betalen of terug te vragen is (dan € 0,00).
  const kwartalenVol = kwartalen.length ? [1, 2, 3, 4].map((n) => kwartalen.find((q) => q.kwartaal === n) || { kwartaal: n, verschuldigdBtw21: 0, verschuldigdBtw9: 0, voorbelasting: 0 }) : [];
  const kwartaalRows = kwartalen
    .map((q) => {
      const saldo = q.verschuldigdBtw21 + q.verschuldigdBtw9 - q.voorbelasting + (q.btwPrivegebruikAuto || 0);
      return `<tr>
        <td>Q${q.kwartaal}</td>
        <td class="num">${eur(q.omzetBruto21)}</td><td class="num">${eur(q.verschuldigdBtw21)}</td>
        <td class="num">${eur(q.omzetBruto9)}</td><td class="num">${eur(q.verschuldigdBtw9)}</td>
        <td class="num">${eur(q.omzetBrutoVerlegd)}</td>
        <td class="num">${eur(q.kostenBruto)}</td><td class="num">${eur(q.voorbelasting)}</td>
        <td class="num">${eur(Math.abs(saldo))} ${saldo >= 0 ? "te betalen" : "terug te vragen"}</td>
      </tr>`;
    })
    .join("");

  const zakItemsChecklist = classified.filter((tx) => (tx.viewType || tx.type) === "Zakelijk" && tx.year === year);
  const priItemsChecklist = classified.filter((tx) => (tx.viewType || tx.type) === "Prive" && tx.year === year);
  const priveRekeningGeladen = Object.values(accountTypeByFile || {}).includes("Prive");
  const yc = computeChecklistLikeDataForYear(zakItemsChecklist, priItemsChecklist, kwartalen, kwartaalStatus || {}, priveRekeningGeladen);
  // nieuw-V4R8 — wat in de app al is afgehandeld ("Klopt zo" in Overig/personen, kleine bedragen; tx.afgehandeld, gezet in
  // useRapporten) is geen open punt meer, net als in Controleren (melding Boska 13-11: app "geen open punten", rapport wel).
  const overigOpen = [...zakItemsChecklist, ...priItemsChecklist].filter((tx) => !tx.isMirror && tx.category === "Overig" && !tx.afgehandeld).length;
  const onzekerDitJaar = [...zakItemsChecklist, ...priItemsChecklist].filter(
    (tx) => !tx.isMirror && !tx.afgehandeld && tx.confidence?.level !== "override" && tx.confidence?.level !== "keyword" && tx.confidence?.level !== "heuristic"
  ).length;
  const yearStatus =
    gatenDitJaar.length > 0
      ? "rood"
      : overigOpen === 0 && onzekerDitJaar === 0 && geelGatenDitJaar.length === 0
      ? "groen"
      : "oranje";

  const openPunten = [];
  if (overigOpen > 0) openPunten.push(`${overigOpen} transactie${overigOpen === 1 ? "" : "s"} nog in "Overig"`);
  if (gatenDitJaar.length > 0) openPunten.push(`Saldo tussen ${esc(gatenDitJaar[0].fileA)} en ${esc(gatenDitJaar[0].fileB)} sluit niet aan`);
  else if (geelGatenDitJaar.length > 0) openPunten.push(`Saldo tussen ${esc(geelGatenDitJaar[0].fileA)} en ${esc(geelGatenDitJaar[0].fileB)} sluit niet helemaal aan (verschil ${eur(geelGatenDitJaar[0].diff)}, nog geen echt gat)`);
  if (onzekerDitJaar > 0) openPunten.push(`${onzekerDitJaar} transactie${onzekerDitJaar === 1 ? "" : "s"} met onzekere classificatie`);
  if (dgaSalarisDitJaar > 0 && !gebruikelijkLoon.voldoetVermoedelijk) openPunten.push(`DGA-salaris (${eur(dgaSalarisDitJaar)}${bijtellingPrivegebruikAuto > 0 ? ` + bijtelling auto ${eur(bijtellingPrivegebruikAuto)}` : ""}) lijkt onder het gebruikelijk loon van ${eur(gebruikelijkLoon.minimum)} te liggen`);
  if (bijtellingPrivegebruikAuto > 0) {
    openPunten.push(
      `Bijtelling privégebruik auto (financiële lease, ${eur(bijtellingPrivegebruikAuto)}) — dit is geen correctie op de winst/Vpb, maar hoort als loon in natura bij het DGA-salaris. Check of dit is verwerkt in de loonheffing.`
    );
  }
  if (kiaExtraOpen > 0) openPunten.push(`KIA: ${kiaInfo.open.length} bedrijfsmiddel${kiaInfo.open.length === 1 ? "" : "en"} nog niet beoordeeld`);
  // v205: vroegtijdige beëindiging (verkoop/veiling) van een leaseauto/-machine dit jaar — zie de
  // toelichting bij leaseAutoWinstCorrectieBv hierboven<!--V--> en de Bijlage<!--/V-->.
  const beeindigdeLeaseContracten = (leaseAutoKostenBv?.contracten || []).filter((c) => c.beeindigingsresultaat);
  for (const c of beeindigdeLeaseContracten) {
    const b = c.beeindigingsresultaat;
    if (b.boekresultaat != null) {
      openPunten.push(
        `${esc(c.leaseName)}: leaseobject verkocht/geveild voor ${eur(b.opbrengst)} — boekwaarde ${eur(b.boekwaardeBijBeeindiging)}, dus boekresultaat ${b.boekresultaat >= 0 ? "+" : "−"}${eur(Math.abs(b.boekresultaat))} (${b.boekresultaat >= 0 ? "plus = winst" : "min = aftrekpost"}, al verwerkt in de winst hierboven).<!--V--> Zie Bijlage.<!--/V-->`
      );
    } else {
      openPunten.push(`${esc(c.leaseName)}: leaseobject verkocht/geveild voor ${eur(b.opbrengst)} — boekwinst/-verlies niet te bepalen (vul "Soort" in bij dit leasecontract).<!--V--> Zie Bijlage.<!--/V-->`);
    }
    if (b.restschuldOfOverwaarde != null) {
      openPunten.push(
        b.restschuldOfOverwaarde >= 0
          ? `${esc(c.leaseName)}: naar schatting nog ${eur(b.restschuldOfOverwaarde)} restschuld bij de leasemaatschappij (geen winst-/verliespost<!--V-->, zie Bijlage)<!--/V-->`
          : `${esc(c.leaseName)}: naar schatting ${eur(Math.abs(b.restschuldOfOverwaarde))} overwaarde die de leasemaatschappij nog moet terugbetalen (geen winst-/verliespost<!--V-->, zie Bijlage)<!--/V-->`
      );
    }
  }

  // "Overige autokosten" (MRB, verzekering, brandstof, parkeren, onderhoud) staat niet standaard in
  // ib.overigeBedrijfskosten (dat schuift bij de zzp-aangifte naar de "Auto's en machines"-post, zie
  // aangiftevoorstel.js) — de BV-aangifte heeft die post niet (geen bijtellingsmechanisme voor een
  // BV/DGA-auto in deze app), dus hier gewoon meetellen als vanouds.
  const overigeBedrijfskostenMetAuto = ib.autokostenOverig.totaal > 0
    ? [ib.autokostenOverig, ...ib.overigeBedrijfskosten]
    : ib.overigeBedrijfskosten;

  const kostenTotaal =
    (ib.inkoopkosten.totaal || 0) +
    (ib.afschrijvingen.berekendeApparatuurAfschrijving ?? ib.afschrijvingen.apparatuurInvestering ?? 0) +
    overigeBedrijfskostenMetAuto.reduce((a, r) => a + (r.totaal || 0), 0) +
    ib.nogNietIngedeeld.reduce((a, r) => a + (r.totaal || 0), 0) +
    renteAftrekbaar +
    leaseAutoWinstCorrectieBv; // afschrijving financiële-lease-auto: zit ook in het resultaat, dus ook in de kosten

  // Omzet (ib.opbrengsten.totaal, netto/exclusief BTW) plus de over het jaar verschuldigde BTW op
  // de omzet (som van box 1a/1b per kwartaal) geeft de omzet inclusief BTW.
  const btwOverOmzetTotaal = kwartalen.reduce((a, q) => a + (q.verschuldigdBtw21 || 0) + (q.verschuldigdBtw9 || 0), 0);
  const omzetInclBtw = (ib.opbrengsten.totaal || 0) + btwOverOmzetTotaal;
  // Welk tarief hoort bij de omzet incl. BTW hierboven — gebaseerd op welke van de twee
  // btw-tarieven dit jaar daadwerkelijk verschuldigd is (niet aangenomen), zodat een dossier met
  // uitsluitend 9%-omzet niet ten onrechte "21%" toont.
  const btwTariefLabel = (() => {
    const gebruikt21 = kwartalen.some((q) => (q.verschuldigdBtw21 || 0) > 0);
    const gebruikt9 = kwartalen.some((q) => (q.verschuldigdBtw9 || 0) > 0);
    if (gebruikt21 && gebruikt9) return "21% en 9%";
    return gebruikt9 ? "9%" : "21%";
  })();

  // v262 — zelfde drieluik als de zzp-aangifte: een kerncijfers-kaart met "Resultaat vóór Vpb" als
  // uitgelichte kop en "Resultaat ná Vpb" als uitgelicht resultaat, een losse (grijze) BTW-kaart, en
  // een losse statuskaart met kleur op de dossierstatus — in plaats van alles in één grijs vlak.
  const kerncijfersHtml = `
    <div class="kerncijfers-hoofd">
      <span class="label">Resultaat vóór Vpb</span>
      <span class="bedrag-groot">${eur(winstWv)}</span>
    </div>
    <div class="kerncijfers-stappen">
      ${btwOverOmzetTotaal > 0 ? `<div><span>Omzet incl. BTW (${btwTariefLabel})</span><span>${eur(omzetInclBtw)}</span></div>` : ""}
      <div><span>Omzet excl. BTW</span><span>${eur(ib.opbrengsten.totaal)}</span></div>
      <div><span>Zakelijke kosten</span><span>- ${eur(kostenTotaal)}</span></div>
    </div>
    <div class="kerncijfers-resultaat">
      <div><span class="label">Geschatte Vpb*</span><span class="bedrag-groot">${eur(vpbEstimate.belasting)}</span></div>
      <div><span class="label">Resultaat ná Vpb</span><span class="bedrag-groot">${eur(winstWv - vpbEstimate.belasting)}</span></div>
    </div>
    ${kiaExtraOpen > 0 ? `<p class="kerncijfers-voetnoot">Ná mogelijke extra KIA* (${eur(kiaExtraOpen)}): geschatte Vpb <strong>${eur(vpbEstimateNaKia.belasting)}</strong> in plaats van ${eur(vpbEstimate.belasting)} — zie "Investeringsaftrek (KIA)" hieronder<!--V--> en de Bijlage<!--/V-->.</p>` : `<p class="kerncijfers-voetnoot">* Geen belastingadvies, alleen een indicatie op basis van de beschikbare bankgegevens.</p>`}`;

  const btwKaartHtml =
    kwartalen.length > 0
      ? `
  <div class="btw-kaart">
    <table class="samenvatting-btw"><thead><tr><th>BTW-saldo per kwartaal</th>${kwartalenVol.map((q) => `<th>Q${q.kwartaal}</th>`).join("")}<th>Totaal jaar</th></tr></thead>
    <tbody><tr><td>Saldo</td>${kwartalenVol
      .map((q) => {
        const saldo = q.verschuldigdBtw21 + q.verschuldigdBtw9 - q.voorbelasting + (q.btwPrivegebruikAuto || 0);
        return `<td class="num">${eur(Math.abs(saldo))}${Math.abs(saldo) < 0.005 ? "" : saldo >= 0 ? " te betalen" : " terug"}</td>`;
      })
      .join("")}${(() => { const t = kwartalen.reduce((a, q) => a + q.verschuldigdBtw21 + q.verschuldigdBtw9 - q.voorbelasting + (q.btwPrivegebruikAuto || 0), 0); return `<td class="num"><strong>${eur(Math.abs(t))} ${t >= 0 ? "te betalen" : "terug"}</strong></td>`; })()}</tr></tbody></table>
  </div>`
      : "";

  // V20 — slotregel: jaartotaal = geschatte Vpb; BTW-saldo (4 kwartalen) staat apart.
  // Voorschotten/voorlopige aanslagen zijn bewust niet verrekend.
  const btwJaarSaldo = kwartalen.reduce((a, q) => a + q.verschuldigdBtw21 + q.verschuldigdBtw9 - q.voorbelasting + (q.btwPrivegebruikAuto || 0), 0);
  const jaarTotaal = (vpbEstimate.belasting || 0);
  JAAR_TOTALEN_BV.push({ year, totaal: jaarTotaal, winst: summary.winst, winstWv, btw: kwartalen.length ? btwJaarSaldo : null });
  const jaarTotaalHtml = `<div class="totaal-kaart">
    <div class="totaal-regel"><span>Geschatte Vpb</span><span>${eur(vpbEstimate.belasting || 0)}</span></div>
    <div class="totaal-regel totaal-eind"><span>Totaal ${year} (jaarlijks: Vpb)</span><span>${eur(Math.abs(jaarTotaal))} ${jaarTotaal < 0 ? "te ontvangen" : "te betalen"}</span></div>
    <div class="totaal-regel"><span>BTW-saldo ${year} (per kwartaal aangegeven, niet in het jaartotaal)</span><span>${eur(Math.abs(btwJaarSaldo))} ${btwJaarSaldo < 0 ? "terug te ontvangen" : "te betalen"}</span></div>
    <p class="kerncijfers-voetnoot">Indicatief, zonder verrekening van voorschotten of voorlopige aanslagen.</p>
  </div>`;

  const samenvattingHtml = `
  <div class="kerncijfers-kaart">
    ${kerncijfersHtml}
  </div>
  ${btwKaartHtml}
  ${werkruimteRegelHtml(year, classified, opties.categoryZakelijkPercentage, opties.werkruimteStatus, categoryBtwRates)}
  ${jaarTotaalHtml}
  <div class="status-kaart ${STATUS_KAART_CLASS[yearStatus]}">
    <p><strong>Dossierstatus: ${STATUS_EMOJI[yearStatus]} ${STATUS_TEKST[yearStatus]}</strong></p>
    ${openPunten.length > 0 ? `<p class="aannames-kop">⚠ Aannames/onzekerheden</p><ul>${openPunten.map((p) => `<li>${p}</li>`).join("")}</ul>` : `<p class="toelichting">Geen belangrijke openstaande punten.</p>`}
  </div>`;

  const overigeBedrijfskostenHtml =
    overigeBedrijfskostenMetAuto.length > 0
      ? `
  <div class="rubriek"><span>4. Overige bedrijfskosten</span><span></span></div>
  <p class="toelichting">Bedragen zijn netto (exclusief BTW).</p>
  ${overigeBedrijfskostenMetAuto
    .map((r) => `<div class="subrubriek"><span>${esc(r.naam)}</span><span class="num">${eur(r.totaal)}</span></div>${categorieDetailHtml(r.perCategorie)}`)
    .join("")}`
      : "";

  const financieelTotaalRente = ib.financieleBatenLasten.renteLeningen + ib.financieleBatenLasten.renteLease;
  const financieelTotaalAflossing = ib.financieleBatenLasten.aflossingLeningen + ib.financieleBatenLasten.aflossingLease;
  const financieelHtml =
    financieelTotaalRente > 0 || ib.leningenTotal > 0 || ib.leaseFinancieelTotal > 0
      ? `
  <div class="rubriek"><span>5. Financiële baten en lasten</span><span class="num">${eur(financieelTotaalRente)}</span></div>
  <p class="toelichting">${ib.financieleBatenLasten.toelichting} Aflossing (niet aftrekbaar): ${eur(financieelTotaalAflossing)}.${
          ib.financieleBatenLasten.onvolledig > 0 ? ` ⚠ ${ib.financieleBatenLasten.onvolledig} lening(en)/leasecontract(en) nog niet volledig ingevuld in de app.` : ""
        }${
          ib.financieleBatenLasten.schattingLease > 0 ? ` ⚠ SCHATTING: bij ${ib.financieleBatenLasten.schattingLeases} financiële lease(s) zonder contractgegevens tellen de betaalde termijnen van dit jaar (${eur(ib.financieleBatenLasten.schattingLease)}) als rente + afschrijving. Vul de contractgegevens in voor de juiste verdeling.` : ""
        }${
          ib.financieleBatenLasten.renteNietBerekenbaar > 0
            ? ` ⚠ Bij ${ib.financieleBatenLasten.renteNietBerekenbaar} leasecontract(en) kon het rentepercentage niet berekend worden, omdat de ingevulde bedragen niet bij elkaar aansluiten (de opgetelde termijnen dekken de te financieren hoofdsom niet) — controleer de invoer bij dat leasecontract. De rente hierover ontbreekt hierdoor (nog) in dit cijfer.`
            : ""
        }</p>
  ${categorieDetailHtml([
    { categorie: "Rente Leningen", totaal: ib.financieleBatenLasten.renteLeningen },
    { categorie: "Rente Lease (financieel)", totaal: ib.financieleBatenLasten.renteLease - (ib.financieleBatenLasten.schattingLease || 0) },
    ...(ib.financieleBatenLasten.schattingLease > 0 ? [{ categorie: "Lease (financieel) zonder contract: GESCHAT (termijnen als rente + afschrijving)", totaal: ib.financieleBatenLasten.schattingLease }] : []),
  ])}`
      : "";

  const nogNietIngedeeldHtml =
    ib.nogNietIngedeeld.length > 0
      ? `
  <div class="rubriek"><span>Nog niet ingedeeld in deze structuur</span><span></span></div>
  ${ib.nogNietIngedeeld.map((r) => `<div class="subrubriek"><span>${esc(r.categorie)}</span><span class="num">${eur(r.totaal)}</span></div>`).join("")}`
      : "";

  // BV-specifiek blok: gebeurtenissen die de winst NIET raken (balansmutaties) — rekening-courant,
  // kapitaalstorting en dividend staan hier bewust apart van de winst-en-verliesrekening hierboven.
  const bvBalansHtml = `
  <h2>Rekening-courant, kapitaal en dividend</h2>
  <p class="toelichting">Dit zijn balansmutaties — ze tellen niet mee in het resultaat vóór Vpb hierboven.</p>
  <table>
    <thead><tr><th></th><th class="num">Dit jaar</th><th class="num">Stand/cumulatief eind ${year}</th></tr></thead>
    <tbody>
      <tr><td>Rekening-courant DGA (mutatie / stand)</td><td class="num">${eur(rc.mutatieDitJaar)}</td><td class="num">${eur(rc.standEindJaar)}</td></tr>
      <tr><td>Kapitaalstorting</td><td class="num">${eur(ev.kapitaalstorting)}</td><td class="num">—</td></tr>
      <tr><td>Dividenduitkering aan DGA privé</td><td class="num">${eur(ev.dividend)}</td><td class="num">—</td></tr>
      <tr class="total"><td>Indicatief eigen vermogen (cumulatief binnen dit rapport)</td><td class="num">—</td><td class="num">${eur(ev.standEindJaar)}</td></tr>
    </tbody>
  </table>
  <p class="toelichting">
    Het cumulatieve eigen vermogen begint bij het eerste jaar in dít rapport, niet noodzakelijk bij de
    oprichtingsdatum van de BV — jaren van vóór de geselecteerde periode tellen hier niet in mee. Rekening-courant
    boven ca. €500.000 kent aparte regels (excessief lenen bij eigen vennootschap) die deze app niet toetst.
  </p>
  ${dgaSalarisDitJaar > 0 || bijtellingPrivegebruikAuto > 0 ? `<p class="toelichting">Gebruikelijk-loonregeling: DGA-salaris ${eur(dgaSalarisDitJaar)}${
    bijtellingPrivegebruikAuto > 0 ? ` + bijtelling privégebruik auto ${eur(bijtellingPrivegebruikAuto)} (loon in natura) = ${eur(dgaSalarisDitJaar + bijtellingPrivegebruikAuto)}` : ""
  } ${gebruikelijkLoon.voldoetVermoedelijk ? "voldoet vermoedelijk aan" : `lijkt ónder`} het wettelijk minimum van ${eur(gebruikelijkLoon.minimum)} voor ${year}${gebruikelijkLoon.geëxtrapoleerd ? " (minimum van dit jaar nog niet bekend, benaderd met het meest recente bekende bedrag)" : ""} — puur een signaal, geen definitieve toets.${
    bijtellingPrivegebruikAuto > 0 ? " De bijtelling zelf verandert de winst/Vpb-berekening niet — die blijft op vennootschapsniveau ongewijzigd (leasekosten blijven volledig aftrekbaar)." : ""
  }</p>` : ""}
  ${dividendDitJaar > 0 ? `<p class="toelichting">${
    heeftHolding
      ? `Opgegeven is dat er een holding boven deze BV staat: een winstuitkering van deze werkmaatschappij naar de holding valt onder de deelnemingsvrijstelling (geen box 2 hierover) — box 2 speelt pas als de holding op haar beurt aan de DGA privé uitkeert, wat deze app niet ziet (die bankmutatie staat niet op dit dossier). Het hieronder getoonde bedrag (<strong>${eur(box2Estimate.belasting)}</strong>) gaat dus uit van een rechtstreekse uitkering aan de DGA privé — controleer of dat hier daadwerkelijk is gebeurd.`
      : `Geschatte box 2-belasting van de DGA over deze dividenduitkering: <strong>${eur(box2Estimate.belasting)}</strong>${box2Estimate.geëxtrapoleerd ? " (box 2-tarief van dit jaar nog niet bekend, benaderd met het dichtstbijzijnde bekende tarief)" : ""} — geen belastingadvies.`
  }</p>` : ""}`;

  return `
  <h1>Indicatieve aangifteberekening BV / fiscale reconstructie — ${year}</h1>
  <p class="subtitle">
    Status: ${STATUS_EMOJI[yearStatus]} ${STATUS_TEKST[yearStatus]} · Gewone BTW-plicht (KOR niet van toepassing voor een BV) ·
    op basis van beschikbare bankgegevens<br>
    <span>Indicatieve fiscale uitkomst op basis van de gereconstrueerde bankadministratie en de gekozen aannames — geen werkelijke aangifte.</span>${factuurjaarRegel(classified, year) ? `<br>
    <span>${factuurjaarRegel(classified, year)}</span>` : ""}
  </p>
  ${samenvattingHtml}

  <h2>Resultatenrekening — vóór vennootschapsbelasting</h2>
  <div class="wvr">
    ${rubriekBlok(1, ib.opbrengsten.naam, ib.opbrengsten.totaal, "Netto (exclusief BTW).", ib.opbrengsten.perCategorie)}
    ${rubriekBlok(2, ib.inkoopkosten.naam, ib.inkoopkosten.totaal, `${ib.inkoopkosten.toelichting} Bedragen zijn netto (exclusief BTW).`, ib.inkoopkosten.perCategorie)}
    ${rubriekBlok(
      3, ib.afschrijvingen.naam,
      ib.afschrijvingen.berekendeApparatuurAfschrijving ?? ib.afschrijvingen.apparatuurInvestering,
      ib.afschrijvingen.toelichting + (ib.afschrijvingen.activaOnvolledig > 0 ? ` ⚠ ${ib.afschrijvingen.activaOnvolledig} bedrijfsmiddel(en) nog niet volledig ingevuld bij Activa.` : ""),
      ib.afschrijvingen.perCategorie
    )}
    ${overigeBedrijfskostenHtml}
    ${financieelHtml}
    <div class="rubriek total"><span>Resultaat vóór Vpb</span><span class="num">${eur(winstWv)}</span></div>
    ${summary.kia > 0 ? `<div class="subrubriek"><span>Kleinschaligheidsinvesteringsaftrek (KIA), alleen voor de Vpb-grondslag: ${eur(summary.kia)}</span><span class="num"></span></div>` : ""}
    <div class="rubriek"><span>Geschatte vennootschapsbelasting*</span><span class="num">${eur(vpbEstimate.belasting)}</span></div>
    <div class="rubriek total"><span>Resultaat ná Vpb</span><span class="num">${eur(winstWv - vpbEstimate.belasting)}</span></div>
    ${nogNietIngedeeldHtml}
  </div>

  ${bvBalansHtml}

  <h2>Investeringsaftrek (KIA)</h2>
  ${kiaInfo.items.length > 0 || investeringenForYear.onvolledig > 0 ? `
  ${kiaInfo.kiaJa > 0 ? `<p>KIA ${year}: <strong>${eur(kiaInfo.kiaJa)}</strong> over ${kiaInfo.ja.map((i) => `${esc(i.naam)} ${eur(i.bedrag)}`).join(", ")}; al verwerkt in de geschatte Vpb.</p>` : ""}
  ${kiaInfo.open.length > 0 ? `<p>Nog niet beoordeeld: ${kiaInfo.open.map((i) => `${esc(i.naam)} ${eur(i.bedrag)}`).join(", ")}.${kiaExtraOpen > 0 ? ` Als ${kiaInfo.open.length === 1 ? "dit meetelt" : "deze meetellen"}: KIA ${eur(kiaInfo.kiaAlsOpenJa)}, Vpb ${eur(vpbEstimateNaKia.belasting)} in plaats van ${eur(vpbEstimate.belasting)}.` : ""} Beantwoord de vraag bij Controleren → Aanvullende controles.</p>` : ""}
  ${investeringenForYear.onvolledig > 0 ? `<p class="toelichting" style="color:#b45309;">⚠ ${investeringenForYear.onvolledig} bedrijfsmiddel(en) nog niet (volledig) ingevuld.</p>` : ""}
  ` : `<p class="toelichting">Geen (volledig ingevulde) investeringen gevonden voor ${year} in het Activa-paneel of bij financiële lease.</p>`}

  ${kwartalen.length > 0 ? `
  <h2>BTW per kwartaal</h2>
  <table>
    <thead><tr><th>Aangifterubriek</th>${kwartalen.map((q) => `<th class="num">Q${q.kwartaal}</th>`).join("")}<th class="num">Totaal jaar</th></tr></thead>
    <tbody>
      <tr><td>1a Omzet 21%</td>${kwartalen.map((q) => `<td class="num">${eur(q.omzetBruto21 - q.verschuldigdBtw21)}</td>`).join("")}<td class="num"><strong>${eur(kwartalen.reduce((a, q) => a + (q.omzetBruto21 - q.verschuldigdBtw21), 0))}</strong></td></tr>
      <tr><td>1b Omzet 9%</td>${kwartalen.map((q) => `<td class="num">${eur(q.omzetBruto9 - q.verschuldigdBtw9)}</td>`).join("")}<td class="num"><strong>${eur(kwartalen.reduce((a, q) => a + (q.omzetBruto9 - q.verschuldigdBtw9), 0))}</strong></td></tr>
      <tr><td>1e Verlegd</td>${kwartalen.map((q) => `<td class="num">${eur(q.omzetBrutoVerlegd)}</td>`).join("")}<td class="num"><strong>${eur(kwartalen.reduce((a, q) => a + (q.omzetBrutoVerlegd), 0))}</strong></td></tr>
      ${kwartalen.some((q) => Math.abs(q.omzet4a || 0) > 0.004) ? `<tr><td>4a Diensten van buiten de EU (btw verlegd)</td>${kwartalen.map((q) => `<td class="num">${eur(q.omzet4a || 0)}<br><span class="cel-woord">btw ${eur(q.btw4a || 0)}</span></td>`).join("")}<td class="num"><strong>${eur(kwartalen.reduce((a, q) => a + (q.omzet4a || 0), 0))}</strong><br><span class="cel-woord">btw ${eur(kwartalen.reduce((a, q) => a + (q.btw4a || 0), 0))}</span></td></tr>` : ""}
      ${kwartalen.some((q) => Math.abs(q.omzet4b || 0) > 0.004) ? `<tr><td>4b Diensten uit EU-landen (btw verlegd)</td>${kwartalen.map((q) => `<td class="num">${eur(q.omzet4b || 0)}<br><span class="cel-woord">btw ${eur(q.btw4b || 0)}</span></td>`).join("")}<td class="num"><strong>${eur(kwartalen.reduce((a, q) => a + (q.omzet4b || 0), 0))}</strong><br><span class="cel-woord">btw ${eur(kwartalen.reduce((a, q) => a + (q.btw4b || 0), 0))}</span></td></tr>` : ""}
      <tr><td>5b Voorbelasting${kwartalen.some((q) => Math.abs((q.btw4a || 0) + (q.btw4b || 0)) > 0.004) ? " (incl. btw uit 4a/4b)" : ""}</td>${kwartalen.map((q) => `<td class="num">${eur(q.voorbelasting + (q.btw4a || 0) + (q.btw4b || 0))}</td>`).join("")}<td class="num"><strong>${eur(kwartalen.reduce((a, q) => a + q.voorbelasting + (q.btw4a || 0) + (q.btw4b || 0), 0))}</strong></td></tr>
      <tr class="total"><td>Saldo</td>${kwartalen
        .map((q) => {
          const saldo = q.verschuldigdBtw21 + q.verschuldigdBtw9 - q.voorbelasting + (q.btwPrivegebruikAuto || 0);
          return `<td class="num">${eur(Math.abs(saldo))}${Math.abs(saldo) < 0.005 ? "" : saldo >= 0 ? " te betalen" : " terug"}</td>`;
        })
        .join("")}${(() => { const t = kwartalen.reduce((a, q) => a + q.verschuldigdBtw21 + q.verschuldigdBtw9 - q.voorbelasting + (q.btwPrivegebruikAuto || 0), 0); return `<td class="num"><strong>${eur(Math.abs(t))} ${t >= 0 ? "te betalen" : "terug"}</strong></td>`; })()}</tr>
    </tbody>
  </table>
  <p class="vergelijk-hint">Vergelijk het saldo per kwartaal hierboven met wat er daadwerkelijk is aangegeven en betaald.</p>

  <h3>Onderliggende bankanalyse</h3>
  <table>
    <thead><tr>
      <th>Kwartaal</th><th class="num">Omzet 21%</th><th class="num">BTW 21% (1a)</th>
      <th class="num">Omzet 9%</th><th class="num">BTW 9% (1b)</th><th class="num">Omzet verlegd (1e)</th>
      <th class="num">Uitgaven</th><th class="num">Voorbelasting (5b)</th><th class="num">Saldo</th>
    </tr></thead>
    <tbody>${kwartaalRows}</tbody>
    <tfoot><tr class="total"><td>Totaal jaar</td>
      ${["omzetBruto21", "verschuldigdBtw21", "omzetBruto9", "verschuldigdBtw9", "omzetBrutoVerlegd", "kostenBruto", "voorbelasting"].map((k) => `<td class="num">${eur(kwartalen.reduce((a, q) => a + (q[k] || 0), 0))}</td>`).join("")}
      ${(() => { const t = kwartalen.reduce((a, q) => a + q.verschuldigdBtw21 + q.verschuldigdBtw9 - q.voorbelasting + (q.btwPrivegebruikAuto || 0), 0); return `<td class="num"><strong>${eur(Math.abs(t))} ${t >= 0 ? "te betalen" : "terug te vragen"}</strong></td>`; })()}
    </tr></tfoot>
  </table>` : ""}

  <h2>Categorieoverzicht — Zakelijk (bijlage, alle categorieën)</h2>
  <table>
    <thead><tr><th>Categorie</th><th class="num">Bruto</th><th class="num">Netto</th><th class="num">BTW</th></tr></thead>
    <tbody>${catRows}</tbody>
    <tfoot><tr class="total"><td>Totaal</td><td class="num">${eur(zakGrandTotal)}</td><td class="num">${eur(zakGrandTotal - zakGrandBtw)}</td><td class="num">${eur(zakGrandBtw)}</td></tr></tfoot>
  </table>

  ${algemeneGegevensHtml}`;
}

// Bijlage met algemene, niet-jaargebonden toelichtingen — zelfde opzet als
// buildBijlageToelichtingenHtml() in aangiftevoorstel.js (de zzp-variant), maar met de tekst aangepast
// aan een BV/Vpb-context: financiële lease werkt voor een BV anders uit (bijtelling als loon in natura
// bij de DGA in plaats van een aftopping op de winst/aftrekbare kosten van de ondernemer zelf), en de
// zelfstandigenaftrek/heffingskortingen-secties uit de zzp-bijlage zijn hier bewust weggelaten (die
// bestaan alleen in de IB, niet in de Vpb).
function buildBijlageToelichtingenHtmlBv() {
  return `
  <h1>Bijlage: Toelichtingen</h1>
  <p class="subtitle">Algemene uitleg bij een aantal rubrieken hierboven — hier maar één keer uitgeschreven in plaats van per jaar.</p>

  <h2>Financiële baten en lasten — rente versus aflossing</h2>
  <p class="toelichting">
    Alleen de rente is een kostenpost — de rest van elke termijn is aflossing op de financiering, een
    balansmutatie, geen bedrijfskosten. Is bij een leasecontract de "soort" (auto/machine) ingevuld,
    dan is het geleasde object wél een eigen bedrijfsmiddel van de BV dat gekapitaliseerd en
    afgeschreven wordt — zie dan "3. Afschrijvingen" in de jaarsectie. Zonder ingevulde "soort" (het
    gebruikelijke geval tot nu toe) staat bij "Financiële baten en lasten" alleen de rente, zoals
    voorheen.
  </p>

  <h2>Afschrijvingen — algemeen</h2>
  <p class="toelichting">
    Een bedrijfsmiddel (auto, apparatuur of machine) mag niet in één keer als kosten worden
    afgetrokken — dit zijn bedrijfsmiddelen (activa) die over de gebruiksduur afgeschreven moeten
    worden (aanschafwaarde minus restwaarde, verdeeld over de jaren). Zodra bedrijfsmiddelen zijn
    geregistreerd bij "Activa" (aanschafwaarde, -datum, afschrijvingstermijn, restwaarde) gebruikt
    deze app de daadwerkelijk berekende afschrijving voor het betreffende jaar; is dat nog niet
    ingevuld, dan berekent deze app geen afschrijvingsschema en staat het bruto aanschafbedrag in de
    jaarsectie alleen ter herkenning.
  </p>

  <h2>Financiële lease auto — kapitalisatie en bijtelling als loon in natura bij de DGA</h2>
  <p class="toelichting">
    Bij financiële lease is de auto een eigen bedrijfsmiddel van de BV, dat gekapitaliseerd en
    afgeschreven wordt (aanschafwaarde = het gefinancierde bedrag bij aanvang van het contract, niet de
    cataloguswaarde; fiscale minimale afschrijvingstermijn van ${MINIMALE_AFSCHRIJVINGSTERMIJN_AUTO_JAREN}
    jaar). De leasekosten (afschrijving + rente) blijven op vennootschapsniveau altijd volledig
    aftrekbaar bij het resultaat vóór Vpb — anders dan bij een zzp'er kent een BV geen aftopping van de
    autokosten op de winst.
  </p>
  <p class="toelichting">
    Rijdt de DGA meer dan 500 km privé per jaar in een geleasede auto van de BV, dan geldt in plaats
    daarvan de normale bijtelling privégebruik auto (bijtellingspercentage × cataloguswaarde) zoals bij
    een gewone werknemer: dit is loon in natura bij de DGA persoonlijk, geen correctie op de winst of de
    Vpb van de BV. Deze app telt die bijtelling daarom mee bij het DGA-salaris voor de
    gebruikelijk-loonregeling (zie "Rekening-courant, kapitaal en dividend" in de jaarsectie) en meldt
    dit als open punt — controleer of de bijtelling daadwerkelijk in de loonaangifte/loonheffing van de
    DGA is verwerkt.
  </p>
  <p class="toelichting" style="color:#b45309;">
    ⚠ Bij een tussentijds vervangen/geherfinancierd leasecontract van dezelfde auto (herkend op een
    gelijk kenteken) telt de afschrijving maar één keer mee, doorlopend vanaf de OORSPRONKELIJKE
    aanschaf/financiering — het bedrag van een later, gekoppeld contract wordt bewust NIET nogmaals als
    afschrijvingsbasis meegeteld (dat zou dubbel tellen), ook al kan het financieel om een nieuw, hoger
    bedrag gaan. Dit is een gangbare, maar door de gebruiker te controleren aanname: klopt het niet dat
    de herfinanciering puur het openstaande saldo van dezelfde auto oversluit (bijv. omdat er feitelijk
    extra in de auto is geïnvesteerd), controleer dan handmatig of de afschrijvingsbasis nog aansluit.
    De rente van elk gekoppeld contract blijft wel gewoon apart doorlopen over zijn eigen bedrag/periode.
  </p>

  <h2>Vroegtijdige verkoop/veiling van een leaseauto of -machine</h2>
  <p class="toelichting">
    Wordt een financieel-geleased bedrijfsmiddel vroegtijdig verkocht of geveild (bijv. bij niet
    nakomen van betalingen), dan spelen twee onafhankelijke bedragen — vaak door elkaar gehaald, maar
    fiscaal wezenlijk verschillend:
  </p>
  <p class="toelichting">
    <strong>1. Boekresultaat</strong> = de verkoop-/veilingopbrengst minus de fiscale boekwaarde op de
    einddatum (aanschafwaarde minus de tot dan toe berekende afschrijving). Dit is een gewone
    winst-/verliespost van de BV en is al verwerkt in het resultaat vóór Vpb hierboven: een
    <strong>plus</strong> (opbrengst hoger dan de boekwaarde) is winst en verhóógt de winst, een
    <strong>min</strong> (opbrengst lager dan de boekwaarde) is een aftrekpost en verlaagt de winst. De
    afschrijving zelf stopt vanaf de einddatum (geen afschrijving meer in latere jaren).
  </p>
  <p class="toelichting">
    <strong>2. Restschuld of overwaarde</strong> = de opbrengst vergeleken met de nog openstaande
    lease-hoofdsom (dus NIET de boekwaarde) op dat moment. Is de opbrengst lager dan de openstaande
    hoofdsom, dan blijft er een restschuld over die de BV nog aan de leasemaatschappij moet betalen —
    dat is een balansmutatie (aflossing), GEEN kostenpost, en telt dus niet mee in de winst hierboven.
    Is de opbrengst hoger, dan wordt het verschil (overwaarde) normaal gesproken door de
    leasemaatschappij aan de BV terugbetaald — ook dat is geen aparte winstpost (de eventuele winst zit
    al in punt 1 verwerkt). Deze app berekent de openstaande hoofdsom op basis van de daadwerkelijke
    bankbetalingen tot aan de einddatum — dit kan afwijken van wat de leasemaatschappij zelf als
    afkoopsom rekent (bijv. bij afwijkende voorwaarden bij vroegtijdige beëindiging), dus controleer dit
    bedrag altijd bij de leasemaatschappij zelf.
  </p>
  <p class="toelichting" style="color:#b45309;">
    ⚠ Zonder "Soort" (auto/machine) ingevuld bij dit leasecontract kent deze app geen fiscale
    boekwaarde van het object, en kan dus ook geen boekresultaat worden bepaald — alleen de
    restschuld/overwaarde wordt dan getoond.
  </p>
  <p class="toelichting">
    Zijn (een deel van) de leasetermijnen betaald vanaf een rekening die niet in dit dossier is
    geïmporteerd, geef dan bij het leasecontract onder "Termijnen van een andere rekening" aan tot en
    met welke datum alle termijnen zijn betaald — anders denkt deze app ten onrechte dat die termijnen
    nooit zijn betaald, met een te hoog berekend openstaande saldo (en dus een onjuiste
    restschuld/overwaarde bij verkoop) tot gevolg.
  </p>

  <h2>Investeringsaftrek (KIA) — algemene regels</h2>
  <p class="toelichting">
    De kleinschaligheidsinvesteringsaftrek (KIA) geldt niet alleen voor de inkomstenbelasting, maar net
    zo goed voor de vennootschapsbelasting van een BV: het is een aftrekpost op de fiscale winst vóór
    Vpb, gebaseerd op het totaal geïnvesteerde bedrag in bedrijfsmiddelen in dat jaar. Alleen bedrijfsmiddelen waarbij "Ja, telt mee" is gekozen (Controleren → Aanvullende controles, of in het
    venster van het bedrijfsmiddel) tellen mee in de winst en de belasting. Nee bij bijvoorbeeld grond, een woning of iets
    gekocht van partner of familie; een personenauto alleen bij 0 g CO2/km of beroepsmatig personenvervoer. Een
    bedrijfsmiddel van minder dan € 450 telt nooit mee.
  </p>`;
}

export function buildAangiftevoorstelBvHtml(yearsToInclude, classified, categoryBtwRates, btwVerlegd, voorbelastingExcluded, periodeQuarterOverrides, loanSummary, loanDetails, leaseSummary, leaseDetails, activaDetails, heeftVoorraad, importDiagnostics, accountTypeByFile, fileContinuity, kwartaalStatus, heeftHolding, opties = {}) {
  // Rekening-courant en eigen vermogen zijn cumulatief — over de jaren in dít rapport (zie de
  // toelichting die bij elk jaar wordt getoond). Winst per jaar wordt hier apart bepaald (los van
  // buildYearSectionBv) omdat resultaatNaVpbPerJaar voor ALLE jaren in dit rapport bekend moet zijn
  // vóórdat de cumulatieve reeks kan worden opgebouwd.
  const jaren = [...yearsToInclude].sort((a, b) => a - b);
  const resultaatNaVpbPerJaar = {};
  // Apart bepaald zodat computeActivaAfschrijvingForYear elk jaar dezelfde afschrijving meetelt als
  // buildYearSectionBv verderop (zie de toelichting daar).
  for (const year of jaren) {
    const summary = computeBvSummary(year, classified, categoryBtwRates, btwVerlegd, loanSummary, loanDetails, leaseSummary, leaseDetails, activaDetails, opties);
    const vpbEstimate = estimateVpb(summary.winst, year);
    resultaatNaVpbPerJaar[year] = (summary.winstWv ?? summary.winst) - vpbEstimate.belasting; // V3R3 — KIA alleen in de Vpb
  }
  const rcVerloop = computeRekeningCourantVerloop(classified, jaren);
  const evVerloop = computeEigenVermogenVerloop(classified, jaren, resultaatNaVpbPerJaar);

  JAAR_TOTALEN_BV = [];
  const sections = jaren
    .map((year) =>
      buildYearSectionBv(
        year, classified, categoryBtwRates, btwVerlegd, voorbelastingExcluded, periodeQuarterOverrides,
        loanSummary, loanDetails, leaseSummary, leaseDetails, activaDetails, importDiagnostics, accountTypeByFile,
        fileContinuity, kwartaalStatus, rcVerloop, evVerloop, heeftHolding, opties
      )
    )
    .join('\n  <div style="page-break-before: always;"></div>\n');
  const grandTotaalBv = JAAR_TOTALEN_BV.reduce((a, j) => a + j.totaal, 0);
  // release33V5 — bij meerdere jaren bovenaan een overzicht per jaar met totaal (vervangt het losse totaalblok onderaan).
  const btwT = (v) => v == null ? "—" : `${eur(Math.abs(v))} ${v < 0 ? "terug" : "te betalen"}`;
  // nieuw-V11R0 — verliesverrekening Vpb: alleen zoals opgegeven bij Aannames (Boska 5-12).
  const verliesVpbHtml = () => {
    const vv = verrekenVolgensKeuze(JAAR_TOTALEN_BV.map((j) => ({ year: j.year, grondslag: j.winst || 0 })), getVerliesKeuze, true);
    if (!vv.heeftVerlies) return "";
    const vvRegel = (y, p) => {
      const basis = `Verlies ${y} ${eur(p.verlies)}`;
      if (p.status === "verrekend") return `${basis}: ${eur(p.verrekend)} verrekend met ${p.verrekenJaar}${p.alVerrekend ? ` (eerder al ${eur(p.alVerrekend)})` : ""}${p.rest > 0.5 ? `; nog te verrekenen ${eur(p.rest)}` : ""}.${p.eerder ? ` Let op: wettelijk komt ${p.eerder} eerst (heeft winst).` : ""}`;
      if (p.status === "al verrekend") return `${basis}: al verrekend.`;
      if (p.status === "niet vastgesteld") return `${basis}: nog niet vastgesteld, niet verrekend.`;
      if (p.status === "jaar niet gekozen") return `${basis}: vastgesteld, jaar van verwerking nog niet gekozen.`;
      if (p.status === "jaar niet in rapport") return `${basis}: te verwerken in ${p.verrekenJaar}, niet in dit rapport.`;
      if (p.status === "jaar niet toegestaan") return `${basis}: ${p.verrekenJaar} valt buiten de verrekentermijn.`;
      if (p.status === "geen winst in doeljaar") return `${basis}: ${p.verrekenJaar} heeft geen winst, niet verrekend.`;
      if (p.status === "doeljaar onbekend") return `${basis}: in ${p.verrekenJaar} is het urencriterium onbekend, niet verrekend.`;
      return `${basis}: niet verrekend. Vraag open bij Aannames: vastgesteld en al gebruikt?`;
    };
    const regels = Object.entries(vv.perVerlies).map(([y, p]) => `<div>${vvRegel(y, p)}</div>`).join("");
    if (!JAAR_TOTALEN_BV.some((j) => vv.perJaar[j.year].verrekend > 0)) return `<h3>Verliesverrekening Vpb</h3><div class="kerncijfers-voetnoot">${regels}</div>`;
    let totVoor = 0, totNa = 0;
    const rijen = JAAR_TOTALEN_BV.map((j) => {
      const p = vv.perJaar[j.year];
      const na = p.verrekend > 0 ? estimateVpb(p.naVerrekening, j.year).belasting : j.totaal;
      totVoor += j.totaal; totNa += na;
      return `<tr><td><strong>${j.year}</strong></td><td class="num">${p.verlies ? eur(p.verlies) : "—"}</td><td class="num">${p.verrekend ? `- ${eur(p.verrekend)}` : "—"}</td><td class="num">${eur(j.totaal)}</td><td class="num"><strong>${eur(na)}</strong></td></tr>`;
    }).join("");
    return `<h3>Verliesverrekening Vpb</h3>
  <div class="totaal-kaart"><table class="samenvatting-scenarios overzicht-jaren"><thead><tr><th>Jaar</th><th>Verlies</th><th>Verrekend met dit jaar</th><th>Geschatte Vpb</th><th>Vpb na verliesverrekening</th></tr></thead><tbody>
    ${rijen}
    <tr class="totaal"><td>Totaal</td><td></td><td></td><td class="num">${eur(totVoor)}</td><td class="num">${eur(totNa)}</td></tr>
  </tbody></table><div class="kerncijfers-voetnoot">${regels}<div>Zoals opgegeven bij Aannames.</div></div></div>`;
  };
  const overzichtJarenHtml = JAAR_TOTALEN_BV.length > 1
    ? `<h2>Overzicht ${JAAR_TOTALEN_BV[0].year} – ${JAAR_TOTALEN_BV[JAAR_TOTALEN_BV.length - 1].year}</h2>
  <div class="totaal-kaart"><table class="samenvatting-scenarios overzicht-jaren"><thead><tr><th>Jaar</th><th>Resultaat vóór belasting</th><th>Geschatte Vpb</th><th>BTW-saldo jaar</th></tr></thead><tbody>
    ${JAAR_TOTALEN_BV.map((j) => `<tr><td><strong>${j.year}</strong></td><td class="num">${eur(j.winstWv ?? j.winst)}</td><td class="num"><strong>${eur(j.totaal)}</strong></td><td class="num btw">${btwT(j.btw)}</td></tr>`).join("")}
    <tr class="totaal"><td>Totaal</td><td class="num">${eur(JAAR_TOTALEN_BV.reduce((a, j) => a + (j.winstWv ?? j.winst ?? 0), 0))}</td><td class="num">${eur(grandTotaalBv)}</td><td class="num btw">${btwT(JAAR_TOTALEN_BV.reduce((a, j) => a + (j.btw || 0), 0))}</td></tr>
  </tbody></table><p class="kerncijfers-voetnoot">Indicatief, zonder verrekening van voorschotten of voorlopige aanslagen. De BTW wordt per kwartaal aangegeven en staat daarom apart. Per jaar volgt hieronder de volledige berekening.</p></div>${verliesVpbHtml()}`
    : "";

  return `<!DOCTYPE html>
<html lang="nl"><head><meta charset="utf-8"><title>Indicatieve aangifteberekening BV ${jaren.join(", ")}</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: Arial, Helvetica, sans-serif; color: #1e293b; margin: 0; padding: 24px 32px; font-size: 11px; line-height: 1.35; }
  h1 { font-size: 18px; margin: 0 0 4px; }
  .subtitle { color: #334155; font-size: 11px; margin-bottom: 20px; }
  h2 { font-size: 14px; border-bottom: 2px solid #0f172a; padding-bottom: 4px; margin: 24px 0 10px; page-break-after: avoid; }
  h3 { font-size: 11px; color: #334155; text-transform: uppercase; letter-spacing: 0.02em; margin: 14px 0 6px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  th, td { padding: 4px 6px; border-bottom: 1px solid #f1f5f9; text-align: left; }
  th { font-size: 9px; text-transform: uppercase; color: #334155; border-bottom: 1px solid #cbd5e1; }
  tr.total td { font-weight: bold; border-top: 1px solid #0f172a; border-bottom: none; }
  .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .wvr { margin-bottom: 8px; }
  .wvr .rubriek { display: flex; justify-content: space-between; padding: 5px 6px; border-bottom: 1px solid #f1f5f9; font-weight: 600; }
  .wvr .subrubriek { display: flex; justify-content: space-between; padding: 3px 6px 3px 18px; border-bottom: 1px solid #f8fafc; color: #475569; font-weight: 400; }
  .wvr .categorie-detail { display: flex; justify-content: space-between; padding: 2px 6px 2px 32px; color: #475569; font-weight: 400; font-size: 9.5px; }
  details.bron > summary { list-style: none; cursor: pointer; }
  details.bron > summary::-webkit-details-marker { display: none; }
  details.bron > summary:hover { background: #f8fafc; }
  .bron-knop { color: #0f766e; font-size: 9px; font-weight: 600; margin-left: 4px; }
  details.bron[open] > summary { background: #f0fdfa; }
  .bron-inhoud { margin: 2px 0 8px 32px; padding: 6px 8px; border-left: 2px solid #99f6e4; background: #f8fafc; }
  .bron-inhoud table { font-size: 9.5px; margin-bottom: 4px; }
  .bron-inhoud th, .bron-inhoud td { padding: 2px 5px; }
  @media print { .bron-knop, .bron-inhoud { display: none !important; } }
  .wvr .rubriek.total { border-top: 2px solid #0f172a; border-bottom: none; margin-top: 4px; padding-top: 8px; background: #f0fdf4; }
  .wvr .toelichting { color: #334155; font-size: 9.5px; font-style: italic; margin: 0 0 6px 6px; }
  .kerncijfers-kaart { margin: 0 0 12px; padding: 14px 16px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; break-inside: avoid; page-break-inside: avoid; }
  .kerncijfers-hoofd { display: flex; justify-content: space-between; align-items: baseline; padding-bottom: 10px; margin-bottom: 10px; border-bottom: 1px solid #e2e8f0; }
  .kerncijfers-hoofd .label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.02em; color: #334155; }
  .kerncijfers-hoofd .bedrag-groot { font-size: 22px; font-weight: bold; color: #0f172a; }
  .kerncijfers-stappen { margin: 0 0 8px; }
  .kerncijfers-stappen > div { display: flex; justify-content: space-between; padding: 2px 0; font-size: 10.5px; color: #334155; }
  .kerncijfers-stappen > div.tussentotaal { font-weight: 600; color: #1e293b; border-top: 1px solid #f1f5f9; margin-top: 3px; padding-top: 6px; }
  .kerncijfers-resultaat { display: flex; flex-wrap: wrap; gap: 24px; padding-top: 10px; margin-top: 4px; border-top: 1px solid #e2e8f0; }
  .kerncijfers-resultaat > div { display: flex; flex-direction: column; }
  .kerncijfers-resultaat .label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.02em; color: #334155; }
  .kerncijfers-resultaat .bedrag-groot { font-size: 19px; font-weight: bold; color: #0f172a; }
  .kerncijfers-voetnoot { font-size: 9.5px; color: #475569; margin: 6px 0 0; }
  .totaal-kaart { margin: 0 0 12px; padding: 10px 14px; background: #f0f9ff; border: 2px solid #0f172a; border-radius: 8px; break-inside: avoid; page-break-inside: avoid; }
  .totaal-regel { display: flex; justify-content: space-between; gap: 16px; padding: 2px 0; }
  .totaal-eind { border-top: 1px solid #94a3b8; margin-top: 4px; padding-top: 6px; font-size: 14px; font-weight: bold; color: #0f172a; }
  .btw-kaart { margin: 0 0 12px; padding: 10px 14px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; break-inside: avoid; page-break-inside: avoid; }
  .samenvatting-btw { margin: 0; }
  .samenvatting-btw th, .samenvatting-btw td { border-bottom: 1px solid #e2e8f0; padding: 3px 6px; }
  .samenvatting-btw th:not(:first-child), .samenvatting-btw td.num { text-align: right; }
  .status-kaart { margin: 0 0 20px; padding: 12px 14px; border-radius: 8px; break-inside: avoid; page-break-inside: avoid; }
  .status-kaart p { margin: 0; }
  .status-kaart-groen { background: #f0fdf4; border: 1px solid #bbf7d0; }
  .status-kaart-groen .toelichting { color: #166534; opacity: 0.85; }
  .status-kaart-oranje, .status-kaart-rood { background: #fffbeb; border: 1px solid #fde68a; }
  .status-kaart-oranje .toelichting, .status-kaart-rood .toelichting { color: #92400e; opacity: 0.85; }
  .status-kaart ul { margin: 4px 0 0 16px; padding: 0; font-size: 10px; color: #78350f; }
  .status-kaart li { margin-bottom: 2px; }
  .status-kaart .aannames-kop { margin: 6px 0 0; font-size: 10px; font-weight: bold; color: #78350f; }
  .controledoel { margin: 20px 0; padding: 10px 12px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px; color: #1e3a5f; font-size: 10.5px; line-height: 1.5; }
  .onzekerheden { margin: 0 0 20px; padding: 10px 12px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; color: #78350f; font-size: 10.5px; line-height: 1.5; }
  .onzekerheden ul { margin: 6px 0 6px 16px; padding: 0; }
  .onzekerheden li { margin-bottom: 3px; }
  .onzekerheden p { margin: 6px 0; }
  .vergelijk-hint { color: #2563eb; font-size: 9.5px; font-style: italic; margin: -4px 0 8px; }
  .disclaimer { margin-top: 28px; padding: 10px 12px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; color: #334155; font-size: 9.5px; }
  .bv-melding { margin: 0 0 20px; padding: 10px 12px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; color: #78350f; font-size: 10.5px; line-height: 1.5; }
  .samenvatting-scenarios { width: 100%; margin: 8px 0; font-size: 10px; }
  .samenvatting-scenarios th, .samenvatting-scenarios td { border-bottom: 1px solid #e2e8f0; padding: 3px 6px; text-align: left; }
  .samenvatting-scenarios th:not(:first-child), .samenvatting-scenarios td.num { text-align: right; }
  .overzicht-jaren { font-size: 11px; } .overzicht-jaren td.btw { color: #334155; } .overzicht-jaren tr.totaal td { font-weight: bold; border-top: 2px solid #0f172a; border-bottom: none; }
  @page { size: A4 portrait; margin: 16mm; }
</style></head>
<body>
  <p class="subtitle">Gegenereerd op ${new Date().toLocaleDateString("nl-NL")}</p>
  <div class="bv-melding">
    <strong>De BV-tak van deze app is nog in ontwikkeling.</strong> Deze reconstructie neemt geen holdingstructuur,
    fiscale eenheid of meerdere aandeelhouders mee, en de balans is beperkt tot rekening-courant en een indicatief
    eigen-vermogen-verloop (geen volledige jaarrekening). Gebruik dit als hulpmiddel, niet als vervanging van een
    boekhouder of accountant.
  </div>
  ${overzichtJarenHtml}
  ${sections}
  <div style="page-break-before: always;"></div>
  <h2>Lees dit vóór het gebruik van de cijfers</h2>
  <div class="controledoel">
    <strong>Waar is dit voor?</strong> Dit overzicht is een <strong>onafhankelijke reconstructie</strong>: het laat
    zien wat er volgens uitsluitend de bankgegevens van de werkmaatschappij aan resultaat, Vpb en balansmutaties
    zou moeten zijn. Vergelijk de bedragen hierboven gerust met een eerder ingediende aangifte of jaarrekening —
    maar een verschil betekent niet automatisch dat er iets misging, en ook niet automatisch dat deze reconstructie
    klopt.
  </div>
  <div class="onzekerheden">
    <strong>Wat deze app niet kan weten</strong>
    <p>Deze reconstructie is gebaseerd op uitsluitend de banktransacties van de werkmaatschappij. Een aantal dingen
    dat voor de jaarrekening/aangifte relevant is, staat niet (of niet volledig) op deze bankrekening:</p>
    <ul>
      <li>Contante ontvangsten en uitgaven</li>
      <li>Openstaande facturen — debiteuren en crediteuren die aan het einde van het jaar nog niet via de bank zijn verwerkt</li>
      <li>Voorraad — inkoop- en verkoopwaarde van onverkochte goederen${heeftVoorraad ? " (opgegeven is dat er voorraad is — dat vraagt een eigen registratie, dit overzicht neemt dat niet mee)" : ""}</li>
      <li>${heeftHolding ? "De opgegeven holdingstructuur — bankmutaties van de holding zelf (kapitaalstorting bij oprichting, doorbetaalde dividenden, eventuele activa) worden hier niet meegenomen, alleen die van de werkmaatschappij hierboven" : "Een eventuele holdingstructuur — bankmutaties van een holding boven deze werkmaatschappij worden hier niet meegenomen"}</li>
      <li>Voorzieningen, langlopende schulden en overige balansposten van een volledige jaarrekening</li>
      <li>Correcties, memoriaalboekingen of suppleties uit een eerdere administratie</li>
    </ul>
  </div>
  <div class="disclaimer">
    Dit is een <strong>voorstel</strong>, samengesteld uit de eigen bankgegevens en categorie-indeling in deze app —
    geen officiële aangifte, geen jaarrekening en geen belastingadvies. Controleer de cijfers altijd zelf of met een
    boekhouder/accountant voordat er aangifte wordt gedaan.
  </div>
  ${opties.aandachtspuntenBlok || ""}
  <!--UITLEG-START-->
  <div style="page-break-before: always;"></div>
  ${buildBijlageToelichtingenHtmlBv()}
  <!--UITLEG-END-->
</body></html>`;
}

// beide-V4R1 — soort: "pdf" | "excel" | "html" (zie download.js).
export function downloadAangiftevoorstelBv(html, years, soort = "html") {
  return downloadRapport({ soort, html, naam: `Indicatieve_aangifteberekening_BV_${years.join("-")}` });
}
