import { fiscalTreatmentOf, isKorFiscaal } from "../classification/categories.js";
import { heeftKorPeriode } from "./korPeriode.js";
import { computeBtw } from "./btw.js";
import { AUTOKOSTEN_CATEGORIEN } from "./autoBijtelling.js";
import { effectiveZakelijkPercentage, rawBtw } from "./categorySplit.js";
import { computeGedeeldeHuurVoorJaar, computeGedeeldeEnergieVoorJaar, computeGedeeldeGemeentelijkeKostenVoorJaar } from "./gedeeldeHuur.js";

// Koppeling naar de aangifte inkomstenbelasting (winst uit onderneming, eenmanszaak/zzp) — in
// exact dezelfde volgorde en rubrieken als de winst-en-verliesrekening op de Belastingdienst-
// aangifte zelf, zodat je één op één kunt meelezen. Categorieën die geen echte bedrijfskostenpost
// zijn (belastingafdrachten, aflossing op leningen/lease, geldbewegingen naar/van privé) staan
// bewust apart van deze winstberekening, net als op de aangifte zelf.
const RUBRIEK_OPBRENGSTEN = ["Zakelijke inkomsten", "Zakelijke inkomsten 0%", "Zakelijke inkomsten 9%", "Zakelijke inkomsten 21%", "Verkoop onderneming (goodwill)"];
const RUBRIEK_INKOOP = ["Zakelijke inkoop non-voedingsmiddelen", "Zakelijke inkoop voedingsmiddelen", "Inhuur personeel"];
// Gesplitst in twee: de categorieën die meetellen voor de bijtelling/onttrekking-aftopping bij een
// geleasede auto (exact AUTOKOSTEN_CATEGORIEN uit autoBijtelling.js — deze horen bij de samengevoegde
// "Auto's en machines"-post, zie leaseAutoKosten hieronder) en de twee die dat niet doen ("Lease
// (operationeel)" is gewoon huur, "Reiskosten (OV)" is geen eigen auto) en daarom een eigen plek
// onder Overige bedrijfskosten houden.
const RUBRIEK_OVERIG_VERVOER = ["Lease (operationeel)", "Reiskosten (OV)", "Reiskosten (vliegtickets)", "Reiskosten (hotel & verblijf)"];
// beide-V9R9 — ook het zakelijke deel van huur/energie/gemeentelijke lasten dat vanaf privé is betaald (de privé-tegenhangers met
// een percentage); die telden al mee in de winst (yearlySummary.js) maar ontbraken hier, waardoor rubriek 4 niet aansloot op de uitleg.
const RUBRIEK_HUISVESTING = ["Huur", "Energie-water", "Gemeentelijke kosten", "Privé - huur", "Privé - energie-water", "Privé - gemeentelijke kosten"];
// De "(deels zakelijk)"-categorieën staan NIET in de gewone rubrieken: alleen het zakelijke deel is
// aftrekbaar en dat wordt als aparte regel in "Huisvestingskosten" opgenomen (zie computeIbBoxMapping).
// Eerder stond "Huur (deels zakelijk)" hier wél in tegen 100% én kwam het zakelijke deel er nog eens
// bij als aparte regel — de rubrieken telden dan niet op tot de winst.
const HUISVESTING_SOORTEN = [["Huur", ["Huur", "Privé - huur"]], ["Energie-water", ["Energie-water", "Privé - energie-water"]], ["Gemeentelijke kosten", ["Gemeentelijke kosten", "Privé - gemeentelijke kosten"]]];
const RUBRIEK_HUISVESTING_DEELS = ["Huur (deels zakelijk)", "Energie-water (deels zakelijk)", "Gemeentelijke kosten (deels zakelijk)"];
const RUBRIEK_VERKOOP = ["Marketing-website"];
const RUBRIEK_ANDERE_KOSTEN_BASIS = [
  "Bankkosten", "Betaalautomaat kosten", "Boekhouder, accountant & administratie", "Zakelijk mobiel", "Zakelijk internet/TV",
  "Privé - mobiel", "Privé - internet/TV", "Privé - streaming diensten", "Privé overige abonnementen", "Privé - bankkosten", // beide-V9R9 — zakelijk deel vanaf privé
  "Zakelijk overige abonnementen", "Verzekering: Zakelijk", "Schade-uitkering verzekering", "Verzekeringen", "AOV (arbeidsongeschiktheidsverzekering)", "Onderhoud apparatuur/machines",
  "Webshops & online aankopen", "Winkels divers", "Loonadministratie", "Uitbetalen loon", "Personeel: eten en overige kosten",
  "Belastingen: LH", "Belastingen: Naheffingen LH voorgaande jaren", // nieuw-V10R2 — loonkosten personeel
  "Incasso, juridisch & schulden",
  // De twee "deels zakelijk"-abonnementscategorieën (zie categorySplit.js) horen in dezelfde
  // rubriek als de andere abonnementen/kosten hierboven.
  "Streaming diensten", "Software & Online diensten",
];
const RUBRIEK_ONTTREKKINGEN = ["Privé opnames", "Ontvangen van zakelijk"];
const RUBRIEK_STORTINGEN = ["Terugboeking van privé", "Terugboeking naar zakelijk"];
const BELASTINGEN_GEEN_KOSTENPOST_ALLE = [
  "Belastingen: IB", "Belastingen: IH", "Belastingen: OB", "Belastingen: ZVW", "Belastingen: overig",
  "Belastingen: Naheffingen OB voorgaande jaren", "Belastingen: Naheffingen IB voorgaande jaren",
];
// V3R2 — onder de KOR is "Belastingen: OB" een kostenpost (zie setKorFiscaal in categories.js): dan bij Andere kosten.
// V3R5 — met een KOR-periode staat "Belastingen: OB" in beide lijsten; per boeking beslist fiscalTreatmentOf(cat, tx) waar hij telt (inCats).
const RUBRIEK_ANDERE_KOSTEN_FN = () => (isKorFiscaal() ? [...RUBRIEK_ANDERE_KOSTEN_BASIS, "Belastingen: OB"] : RUBRIEK_ANDERE_KOSTEN_BASIS);
const BELASTINGEN_GEEN_KOSTENPOST_FN = () => (isKorFiscaal() && !heeftKorPeriode() ? BELASTINGEN_GEEN_KOSTENPOST_ALLE.filter((c) => c !== "Belastingen: OB") : BELASTINGEN_GEEN_KOSTENPOST_ALLE);
// Een OB-boeking telt bij de kosten als hij onder de KOR valt, anders bij de afdrachten. Bij een lijst met beide soorten (of een
// losse categorie) bepaalt de lijst zelf: komt er een kostencategorie in voor, dan alleen de KOR-boekingen.
const isGeenLijst = (cats) => cats.length > 0 && cats.every((c) => BELASTINGEN_GEEN_KOSTENPOST_ALLE.includes(c));
export function inCats(tx, cats, soort = null) {
  if (!cats.includes(tx.category)) return false;
  if (tx.category !== "Belastingen: OB" || !heeftKorPeriode()) return true;
  const kosten = fiscalTreatmentOf(tx.category, tx) === "kosten";
  const lijstSoort = soort || (isGeenLijst(cats) ? "geen" : "kosten");
  return lijstSoort === "geen" ? !kosten : kosten;
}
// Alles wat hierboven niet met naam genoemd wordt, en dus zonder toelichting in "nog niet
// ingedeeld" terecht zou komen als het toch een keer als Zakelijk voorkomt.
const AL_APART_BEHANDELD = ["Zakelijk - apparatuur/machines", "Verkoop activa", "Leningen", "Lease (financieel)"];

// `year`/`categoryZakelijkPercentage` zijn optioneel (zie tax/categorySplit.js): een generieke
// percentage-zakelijk-splitsing per categorie, die hier alleen op "kosten"-categorieën wordt
// toegepast (bijv. maar 70% van Brandstof is zakelijk) — omzet/financiering/privé-categorieën in
// deze rubrieken (Opbrengsten, Privéonttrekkingen/-stortingen, Belastingafdrachten, Leningen/Lease
// financieel) blijven hier altijd ongewijzigd. Weggelaten (`year` null, het gedrag van vóór dit
// mechanisme bestond), dan is elke factor hieronder exact 1 — 100% backwards compatible.
const eur0 = (n) => `€ ${Number(n || 0).toLocaleString("nl-NL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// beide-V9R9 — de boekingen die in de winst-en-verliesrekening meetellen: alles behalve privé, plus privé-categorieën met een
// zakelijk percentage > 0 (bijv. "Privé - energie-water" 10% bij een zelfstandige werkruimte), net als yearlySummary.js.
// nieuw-V8R3 — privéopnames en -stortingen op de zakelijke rekening horen er ook bij (melding Boska 18-11: blok 6
// Privéonttrekkingen bleef leeg, want die categorieën zijn fiscaal "geen"). Ze tellen niet mee in de winst.
const PRIVE_MUTATIE = new Set([...RUBRIEK_ONTTREKKINGEN, ...RUBRIEK_STORTINGEN]);
export function zakItemsVoorIb(classified, year, categoryZakelijkPercentage = null, autoStatus = null) {
  return classified.filter((tx) => !tx.isMirror && tx.year === year && (fiscalTreatmentOf(tx.category, tx) !== "geen"
    || (PRIVE_MUTATIE.has(tx.category) && tx.type === "Zakelijk")
    || effectiveZakelijkPercentage(tx.category, year, categoryZakelijkPercentage, autoStatus, false, tx) > 0));
}

export function computeIbBoxMapping(zakItems, loanRenteForYear, leaseRenteForYear, activaAfschrijvingForYear, categoryBtwRates, btwVerlegd, leaseAutoKostenForYear = null, year = null, categoryZakelijkPercentage = null, autoStatus = null, kmVergoedingForYear = null, gedeeldeStatus = null) {
  // leaseAutoKostenForYear is hier al berekend als combineAutoKosten(...) van financial-lease-
  // en koop/operational-lease-autokosten (zie autoActiva.js) — dus niet-null zodra één van de drie
  // autovormen geregistreerd staat. Dat is precies dezelfde voorwaarde als
  // heeftGeregistreerdeAutoOpDeZaak in categorySplit.js, dus geen aparte
  // leaseSummary/leaseDetails/autoActivaDetails/autoWizardStatus-doorgifte nodig om Brandstof/Parkeren
  // ook hier uit te sluiten van de generieke %-splitsing.
  const heeftLeaseAuto = !!leaseAutoKostenForYear;
  const factorFor = (category, tx = null) => {
    // beide-V9R9 — privé-categorie met een zakelijk percentage: alleen dat deel (zelfde als yearlySummary.js).
    if (PRIVE_MUTATIE.has(category)) return 1;
    if (year != null && fiscalTreatmentOf(category, tx) === "geen") return effectiveZakelijkPercentage(category, year, categoryZakelijkPercentage, autoStatus, heeftLeaseAuto, tx) / 100;
    if (year == null || fiscalTreatmentOf(category, tx) !== "kosten") return 1;
    return effectiveZakelijkPercentage(category, year, categoryZakelijkPercentage, autoStatus, heeftLeaseAuto, tx) / 100;
  };
  const sumCat = (cats) => Math.abs(zakItems.filter((tx) => inCats(tx, cats)).reduce((a, tx) => a + tx.amount * factorFor(tx.category, tx), 0));
  const perCategorieVan = (cats) =>
    cats.map((c) => ({ categorie: c, totaal: sumCat([c]) })).filter((r) => r.totaal > 0);
  const rubriek = (naam, cats, toelichting) => ({
    naam, categorieen: cats, totaal: sumCat(cats), toelichting, perCategorie: perCategorieVan(cats),
  });

  // Voor de IB-aangifte moeten omzet en zakelijke kosten NETTO (exclusief BTW) worden opgegeven —
  // de bank laat altijd het bruto (inclusief-BTW) bedrag zien. Dit is exact dezelfde "bruto - BTW"-
  // correctie die elders al gebeurt (summary.winst in yearlySummary.js, en de netto-kolom van het
  // categorieoverzicht in het aangiftevoorstel zelf), nu ook toegepast op de rubrieken hieronder
  // zodat de losse regels van deze winst-en-verliesrekening optellen tot hetzelfde resultaat.
  const nettoOf = (tx) => (tx.amount - (fiscalTreatmentOf(tx.category, tx) === "geen" ? rawBtw(tx, categoryBtwRates || {}, btwVerlegd) : computeBtw(tx, categoryBtwRates || {}, btwVerlegd))) * factorFor(tx.category, tx);
  const sumCatNetto = (cats) => Math.abs(zakItems.filter((tx) => inCats(tx, cats)).reduce((a, tx) => a + nettoOf(tx), 0));
  // 15V5: voor KOSTEN-categorieën met per saldo een teruggave (bijv. een netto creditboeking op Brandstof):
  // geen abs, want de winst telt zo'n teruggave als opbrengst — met abs() telde ze in de rubrieken als kosten.
  const sumKostenNettoGetekend = (cats) => -zakItems.filter((tx) => inCats(tx, cats, "kosten")).reduce((a, tx) => a + nettoOf(tx), 0);
  const perCategorieVanNetto = (cats) =>
    cats.map((c) => ({ categorie: c, totaal: sumCatNetto([c]) })).filter((r) => r.totaal > 0);
  const rubriekNetto = (naam, cats, toelichting) => ({
    naam, categorieen: cats, totaal: sumCatNetto(cats), toelichting, perCategorie: perCategorieVanNetto(cats),
  });
  // nieuw-V10R6 — kostenrubriek getekend: een teruggave (bijv. schade-uitkering op "Verzekering: Zakelijk") verlaagt de
  // kosten; per saldo een teruggave = negatief bedrag. Eerder abs(): de rubriek stond dan als kosten in het overzicht en
  // "Overige correcties" corrigeerde het dubbele bedrag (Dakhlaoui 2021: Andere kosten € 2.855, correctie € 5.710).
  // nieuw-V10R6 — Boska 24-11: een terugbetaling (schade-uitkering, teruggave energie/water) wordt niet verrekend met de
  // betaalde premie of kosten: per categorie twee regels, betaald en ontvangen. Het rubriektotaal (per saldo) blijft gelijk.
  const ONTVANGEN_NAAM = { "Verzekering: Zakelijk": "Schade-uitkering verzekering (ontvangen)", "Verzekeringen": "Schade-uitkering verzekering (ontvangen)" };
  const kostRegels = (naam, cats) => {
    const items = zakItems.filter((tx) => inCats(tx, cats, "kosten"));
    const betaald = -items.filter((tx) => tx.amount < 0).reduce((a, tx) => a + nettoOf(tx), 0);
    const ontvangen = -items.filter((tx) => tx.amount > 0).reduce((a, tx) => a + nettoOf(tx), 0);
    const ontvNaam = cats.length === 1 && cats[0] === "Schade-uitkering verzekering" ? "Schade-uitkering verzekering" : ONTVANGEN_NAAM[cats[0]] || `${naam} (ontvangen)`;
    return [
      { categorie: naam === "Schade-uitkering verzekering" ? `${naam} (betaald)` : naam, totaal: Math.abs(betaald), getekend: betaald, bronCats: cats },
      { categorie: ontvNaam, totaal: Math.abs(ontvangen), getekend: ontvangen, bronCats: cats },
    ].filter((r) => r.totaal >= 0.005);
  };
  const rubriekKosten = (naam, cats, toelichting) => ({
    naam, categorieen: cats, totaal: sumKostenNettoGetekend(cats), toelichting,
    perCategorie: cats.flatMap((c) => kostRegels(c, [c])),
  });

  // Kilometervergoeding voor een privéauto die zakelijk wordt gebruikt (autoStatus "prive",
  // zie tax/kmVergoeding.js) — komt NIET uit een categorie/banktransactie (het is een notionele
  // aftrekpost), dus geen rubriekNetto maar een los samengesteld object in dezelfde vorm. Alleen
  // aanwezig (en dus alleen zichtbaar) zodra er daadwerkelijk een bedrag > 0 is.
  const kmVergoedingRubriek = kmVergoedingForYear
    ? {
        naam: "Kilometervergoeding privéauto zakelijk gebruik", categorieen: [], totaal: kmVergoedingForYear.bedrag,
        toelichting: `${kmVergoedingForYear.zakelijkeKilometers} km × ${kmVergoedingForYear.vergoedingPerKm.toFixed(2).replace(".", ",")} per km — controleer zelf het voor dit jaar geldende fiscale maximum onbelast per km.`,
        perCategorie: [],
      }
    : null;

  // Zakelijk deel van "Huur/Energie-water/Gemeentelijke kosten (deels zakelijk)" — netto, naar het
  // ingestelde percentage; het privédeel valt buiten de aangifte.
  const gedeeldeRegels = year == null ? [] : [
    { label: "Huur (deels zakelijk)", cat: "Huur (deels zakelijk)", gh: computeGedeeldeHuurVoorJaar(zakItems, year, gedeeldeStatus?.huur, categoryBtwRates || {}, btwVerlegd) },
    { label: "Energie-water (deels zakelijk)", cat: "Energie-water (deels zakelijk)", gh: computeGedeeldeEnergieVoorJaar(zakItems, year, gedeeldeStatus?.energie, categoryBtwRates || {}, btwVerlegd) },
    { label: "Gemeentelijke kosten (deels zakelijk)", cat: "Gemeentelijke kosten (deels zakelijk)", gh: computeGedeeldeGemeentelijkeKostenVoorJaar(zakItems, year, gedeeldeStatus?.gemeentelijk, categoryBtwRates || {}, btwVerlegd) },
  ].filter((r) => !!r.gh).map(({ label, cat, gh }) => ({
    naam: `${label} — aftrekbaar (${gh.percentage}% zakelijk)`,
    categorieen: [cat],
    totaal: gh.aftrekbaarBedrag,
    toelichting: `Totaal netto ${eur0(gh.totaalNetto)}, niet aftrekbaar (privédeel): ${eur0(gh.nietAftrekbaarBedrag)}.`,
    perCategorie: [],
  }));

  const overigeBedrijfskosten = [
    rubriekKosten("Overig vervoer", RUBRIEK_OVERIG_VERVOER),
    // beide-V10R1: huur/energie/gemeentelijk en hun privé-variant als één regel per kostensoort (wens Boska 28-10).
    { ...rubriekKosten("Huisvestingskosten", RUBRIEK_HUISVESTING), perCategorie: HUISVESTING_SOORTEN
      .flatMap(([naam, cats]) => kostRegels(naam, cats)) },
    ...gedeeldeRegels,
    rubriekKosten("Verkoopkosten", RUBRIEK_VERKOOP),
    rubriekKosten("Andere kosten", RUBRIEK_ANDERE_KOSTEN_FN()),
    ...(kmVergoedingRubriek ? [kmVergoedingRubriek] : []),
  ].filter((r) => Math.abs(r.totaal) >= 0.005);

  // De 5 autokosten-categorieën (MRB, verzekering, brandstof, parkeren, onderhoud) horen bij de
  // samengevoegde "Auto's en machines"-post (zie aangiftevoorstel.js), niet bij "Overige
  // bedrijfskosten" — ook als er (nog) geen enkel leasecontract met "soort" is ingevuld (dan is dit
  // gewoon de volledige aftrekpost, zonder bijtellingscorrectie). Netto, exact dezelfde
  // sumCatNetto-conventie als de rest van deze functie.
  const autokostenOverig = {
    ...rubriekNetto("Overige autokosten (MRB, verzekering, brandstof, parkeren, onderhoud)", AUTOKOSTEN_CATEGORIEN),
    totaal: sumKostenNettoGetekend(AUTOKOSTEN_CATEGORIEN),
    perCategorie: AUTOKOSTEN_CATEGORIEN.map((c) => ({ categorie: c, totaal: sumKostenNettoGetekend([c]) })).filter((r) => Math.abs(r.totaal) >= 0.005),
  };

  const apparatuurInvestering = sumCat(["Zakelijk - apparatuur/machines"]);
  const leaseFinancieelTotal = sumCat(["Lease (financieel)"]);
  const leningenTotal = sumCat(["Leningen"]);
  const verkoopActivaTotal = sumCat(["Verkoop activa"]);

  const alleGenoemdeCategorieen = [
    ...RUBRIEK_OPBRENGSTEN, ...RUBRIEK_INKOOP, ...RUBRIEK_OVERIG_VERVOER, ...AUTOKOSTEN_CATEGORIEN, ...RUBRIEK_HUISVESTING, ...RUBRIEK_HUISVESTING_DEELS, ...RUBRIEK_VERKOOP,
    ...RUBRIEK_ANDERE_KOSTEN_FN(), ...RUBRIEK_ONTTREKKINGEN, ...RUBRIEK_STORTINGEN, ...BELASTINGEN_GEEN_KOSTENPOST_FN(),
    ...AL_APART_BEHANDELD,
  ];
  const nogNietIngedeeld = [...new Set(zakItems.map((tx) => tx.category))]
    .filter((c) => !alleGenoemdeCategorieen.includes(c))
    .map((c) => ({ categorie: c, totaal: sumCat([c]) }))
    .filter((r) => r.totaal > 0);

  return {
    opbrengsten: rubriekNetto("Opbrengsten", RUBRIEK_OPBRENGSTEN),
    inkoopkosten: rubriekNetto(
      "Inkoopkosten, uitbesteed werk en andere externe kosten", RUBRIEK_INKOOP,
      "Inhuur van derden/freelancers staat hier onder \"uitbesteed werk\" — niet bij Personeelskosten."
    ),
    afschrijvingen: {
      naam: "Afschrijvingen",
      apparatuurInvestering,
      // Zodra bedrijfsmiddelen zijn geregistreerd bij "Activa" (aanschafwaarde, -datum,
      // afschrijvingstermijn, restwaarde), gebruiken we de daadwerkelijk berekende afschrijving
      // voor dit jaar in plaats van het bruto aanschafbedrag. Financiële lease van een auto of
      // machine staat hier ook bij zodra dat contract een "soort" heeft (zie berekendeLeaseAfschrijving
      // hieronder) — het geleasde object IS voor een zzp'er (eenmanszaak) een eigen bedrijfsmiddel dat
      // gekapitaliseerd en afgeschreven moet worden (dit stond hier eerder onterecht níet, zie de
      // gecorrigeerde toelichting bij "Financiële baten en lasten" hieronder). Zonder ingevulde
      // "soort" bij een leasecontract verandert hier niets — berekendeLeaseAfschrijving blijft dan null.
      berekendeApparatuurAfschrijving: activaAfschrijvingForYear ? activaAfschrijvingForYear.totaalAfschrijving : null,
      berekendeLeaseAfschrijving: leaseAutoKostenForYear ? leaseAutoKostenForYear.afschrijvingTotaal : null,
      activaOnvolledig: activaAfschrijvingForYear ? activaAfschrijvingForYear.onvolledig : 0,
      perCategorie: perCategorieVan(["Zakelijk - apparatuur/machines"]),
      toelichting:
        activaAfschrijvingForYear
          ? "Dit is de berekende afschrijving voor dit jaar op basis van de ingevulde gegevens bij Activa — niet het bruto aanschafbedrag (dat mag niet in één keer als kosten worden afgetrokken)."
          : "Dit mag niet in één keer als kosten worden afgetrokken — dit zijn bedrijfsmiddelen die over de gebruiksduur afgeschreven moeten worden (aanschafwaarde minus restwaarde, verdeeld over de jaren). Deze app berekent geen afschrijvingsschema totdat dit is ingevuld bij \"Activa\" — het bruto aanschafbedrag staat hier tot dan alleen ter herkenning.",
    },
    // Volledige uitsplitsing van gekapitaliseerde financiële-lease-auto's/machines (afschrijving,
    // lease-rente, gecategoriseerde autokosten, en bij een auto met privégebruik >500km/jaar ook de
    // bijtelling/onttrekking) — null zolang geen enkel contract een "soort" heeft ingevuld.
    leaseAutoKosten: leaseAutoKostenForYear,
    // Zie kmVergoedingRubriek hierboven — dit bedrag zit al in overigeBedrijfskosten (dus al
    // meegeteld in elke som die overigeBedrijfskosten optelt); dit veld is puur voor losse weergave.
    kmVergoeding: kmVergoedingForYear,
    autokostenOverig,
    overigeBedrijfskosten,
    financieleBatenLasten: {
      naam: "Financiële baten en lasten",
      renteLeningen: loanRenteForYear?.totaalRente || 0,
      renteLease: leaseRenteForYear?.totaalRente || 0,
      // beide-V11R6 — deel van renteLease dat geschat is (lease zonder contractgegevens: termijnen als rente + afschrijving).
      schattingLease: leaseRenteForYear?.schattingZonderContract || 0,
      schattingLeases: leaseRenteForYear?.schattingLeases || 0,
      aflossingLeningen: loanRenteForYear?.totaalAflossing || 0,
      aflossingLease: leaseRenteForYear?.totaalAflossing || 0,
      onvolledig: (loanRenteForYear?.onvolledig || 0) + (leaseRenteForYear?.onvolledig || 0),
      renteNietBerekenbaar: leaseRenteForYear?.renteNietBerekenbaar || 0,
      toelichting:
        "Alleen de rente is een kostenpost — de rest van elke termijn is aflossing op de financiering, een balansmutatie, geen bedrijfskosten. Is bij een leasecontract de \"soort\" (auto/machine) ingevuld, dan is het geleasde object wél een eigen bedrijfsmiddel van de zzp'er dat gekapitaliseerd en afgeschreven wordt — zie dan \"Afschrijvingen\" hierboven (en bij een auto met privégebruik >500 km/jaar ook de onttrekking daar). Zonder ingevulde \"soort\" (het gebruikelijke geval tot nu toe) staat hier alleen de rente, zoals voorheen.",
    },
    priveOnttrekkingen: rubriek("Privéonttrekkingen", RUBRIEK_ONTTREKKINGEN),
    priveStortingen: rubriek("Privéstortingen", RUBRIEK_STORTINGEN),
    belastingenGeenKostenpost: rubriek(
      "Belastingafdrachten (geen bedrijfskosten)", BELASTINGEN_GEEN_KOSTENPOST_FN(),
      "Dit zijn afdrachten van eerder verschuldigde belasting, geen kostenpost in de winst-en-verliesrekening."
    ),
    verkoopActivaTotal,
    apparatuurInvestering,
    leaseFinancieelTotal,
    leningenTotal,
    nogNietIngedeeld,
  };
}

// Indeling van een categorie in de hoofdrubrieken van het voorstel — voor het onderbouwingsoverzicht.
export function rubriekVanCategorie(c) {
  if (RUBRIEK_OPBRENGSTEN.includes(c)) return "1. Opbrengsten";
  if (RUBRIEK_INKOOP.includes(c)) return "2. Inkoopkosten en uitbesteed werk";
  if (AUTOKOSTEN_CATEGORIEN.includes(c) || c === "Zakelijk - apparatuur/machines") return "3. Auto's en machines";
  if ([...RUBRIEK_OVERIG_VERVOER, ...RUBRIEK_HUISVESTING, ...RUBRIEK_HUISVESTING_DEELS, ...RUBRIEK_VERKOOP, ...RUBRIEK_ANDERE_KOSTEN_FN()].includes(c)) return "4. Overige bedrijfskosten";
  if (AL_APART_BEHANDELD.includes(c)) return "5. Financiering en bedrijfsmiddelen";
  if ([...RUBRIEK_ONTTREKKINGEN, ...RUBRIEK_STORTINGEN, ...BELASTINGEN_GEEN_KOSTENPOST_FN(), "Borg (waarborgsom)"].includes(c)) return null; // geen onderdeel van de winst
  return "6. Nog niet ingedeeld";
}
