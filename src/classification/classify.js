import { SPLIT_CATEGORY_NAMES, DEFAULT_RULES, fiscalTreatmentOf, REKENING_VOORKEUR_KEYWORDS, getCategorieProfiel, INTERNET_TV, displayCategory, CATEGORY_COLOR } from "./categories.js";
import { gedeeldeKeuze } from "./gedeeldeNamen.js";
import { brancheCategorie, getZakelijkVanPrive, bouwmarktNietZakelijk, inkoopEten, INKOOP_ETEN } from "./branche.js";
import { looksLikePerson, counterpartyKey, ibanKey, ibansMatch, textHasKeyword, ALGEMEEN_TREFWOORD, betaaldienstVariant } from "../utils/normalization.js";
import { dienstVanNaam } from "../importers/betaaldienst.js";
import { schoonKenmerk } from "../utils/kenmerk.js";

// beide-V5R0 / V9R2 — rente of aflossing die de bank incasseert: hypotheek of lening (zie shouldSkip… hieronder).
export const HYPOTHEEK_BIJ_BANK = /inzake\s+rente|inzake\s+aflossing|hypothe|leningdeel|rente\s+lening|aflossing\s+lening/;

// V58 — woordgrens voor KORTE standaardzoekwoorden. "izz" matchte "Pizza", "aldi" matchte "Kanaaldijk",
// "avia" matchte "Transavia", "q8" matchte een betaalreferentie ("CXQ8PH"). Voor een standaardzoekwoord
// van maximaal 5 tekens (zonder eigen omsluitende spaties) moet daarom het woord op een woordgrens
// BEGINNEN; bij maximaal 3 tekens ook op een woordgrens EINDIGEN. Door de gebruiker zelf toegevoegde
// zoekwoorden blijven een gewone deelstring-match (die wil bijv. "bmk" ook binnen "CollactiveBMK" vinden).
const DEFAULT_KEYWORD_SET = new Set(DEFAULT_RULES.flatMap((r) => r.keywords.map((k) => String(k).toLowerCase())));
const ALNUM_RE = /[a-z0-9à-ÿ]/;
// nieuw-V7R6 — opschonen standaard zoekwoorden (Boska 17-11): "spar" ving "sparen" (167x), "coop" "Coöperatie" (Rabobank), "total" "totale",
// "loon" "loonbureau"/"loonbedrijf"/"loonwerk". Die moeten een heel woord zijn.
const HEEL_WOORD = new Set(["boss", "spar", "coop", "total", "loon"]);
// beide-V9R1 — merknamen die ook midden in een ander woord staan: "athlon" (lease) in "Decathlon" (vergelijking Houtman 27-10).
// beide-V11R7 — "lening" in "Tim Engelen dienstverlening" (inhuur) maakte er een lening van (vergelijking Koenders 30-10).
// nieuw-V7R6 — "huur " ving "verhuur"/"autoverhuur"/"kraanverhuur" (289x), "pay.nl" ving "ovpay.nl" (164x).
const WOORDBEGIN = new Set(["athlon", "arval", "ayvens", "alphabet", "dll", "alfam", "lening", "huur", "pay.nl"]);
const regexVeilig = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// nieuw-V7R6 — vaste banktekst telt nooit mee in een zoekwoord (Boska 17-11): eigen zoekwoord "trans" ving "Transactie:" in elke
// pinbetaling. De labels (met dubbele punt) en het nummer achter "Trans.Reference:" vallen weg; de rest van de tekst blijft.
export const VASTE_BANKTEKST = /trans\.reference:\s*\S*|\b(?:transactie|term|pasvolgnr|valutadatum|kaartnr|datum\/tijd)\s*:/g;
let _bankIn = null, _bankUit = null;
export function zonderBanktekst(text) {
  if (text === _bankIn) return _bankUit;
  _bankIn = text; _bankUit = String(text).replace(VASTE_BANKTEKST, " ");
  return _bankUit;
}
export function keywordInText(text, keyword) {
  if (!keyword) return false;
  const kw = String(keyword).toLowerCase();
  if (text.indexOf(kw) < 0) return false;
  text = zonderBanktekst(text);
  let i = text.indexOf(kw);
  if (i < 0) return false;
  const trimmed = kw.trim();
  if (WOORDBEGIN.has(trimmed)) return new RegExp(`(^|[^a-z0-9])${regexVeilig(kw.trimStart())}`).test(text);
  // huishoudboekje-V1R2 — een kort zoekwoord met alleen een spatie vooraan (" izz", " dsw", " uwv") moet ook als woord
  // eindigen: " izz" (zorgverzekeraar IZZ) ving "Helal Slagerij Izzet" (melding Boska 2-11).
  if (kw.startsWith(" ") && !kw.endsWith(" ") && trimmed.length <= 3 && /^[a-z0-9]+$/.test(trimmed)) {
    while (i >= 0) {
      if (!ALNUM_RE.test(text[i + kw.length] || " ")) return true;
      i = text.indexOf(kw, i + 1);
    }
    return false;
  }
  if (kw !== trimmed || trimmed.length > 5 || !DEFAULT_KEYWORD_SET.has(kw)) return true;
  // "apk" staat in de praktijk vaak vastgeplakt aan de garagenaam ("APKFriezenkamp") — daar geen eindgrens eisen.
  // "cafe" zit vrijwel altijd als achtervoegsel in een samenstelling ("Grandcafe", "Eetcafe", "Cafetaria") — geen beginsgrens eisen.
  if (trimmed === "cafe") return true;
  // release31V2 — "boss" (Hugo Boss) matchte "Bosstraat"; zulke korte merknamen moeten een heel woord zijn.
  const needEnd = (trimmed.length <= 3 && trimmed !== "apk") || HEEL_WOORD.has(trimmed);
  while (i >= 0) {
    const before = text[i - 1] || " ";
    const after = text[i + kw.length] || " ";
    if (!ALNUM_RE.test(before) && (!needEnd || !ALNUM_RE.test(after))) return true;
    i = text.indexOf(kw, i + 1);
  }
  return false;
}
// nieuw-V7R4 — een los algemeen eigen trefwoord ("stichting") telt niet als het alleen in een betaaldienst staat ("via Stichting Mollie
// Payments", "Stichting Derdengelden"), en niet op de zakelijke rekening bij een factuur: dat is meestal een zakelijke uitgave (Boska 17-11).
const BETAALDIENST_STICHTING = /stichting\s+(mollie|derdengelden|online\s*betaal|ticketing|pay|adyen|buckaroo)[^\s]*(\s+payments?)?/g;
function algemeenUitgesloten(kw, text, accountType) {
  const t = String(kw).trim().toLowerCase();
  if (!ALGEMEEN_TREFWOORD.has(t)) return false;
  if (!keywordInText(text.replace(BETAALDIENST_STICHTING, " "), kw)) return true;
  return accountType === "Zakelijk" && FACTUUR_BETALING.test(text);
}
export function ruleMatchesText(rule, text, accountType = null) {
  // beide-V5R0 / V9R2 — "inzake   rente" staat met wisselende spaties in de omschrijving.
  if (rule.name === "Hypotheek" && HYPOTHEEK_BIJ_BANK.test(text)) return true;
  return rule.keywords.some((kw) => {
    if (!keywordInText(text, kw) || algemeenUitgesloten(kw, text, accountType)) return false;
    const voorkeur = accountType ? REKENING_VOORKEUR_KEYWORDS[String(kw).trim().toLowerCase()] : null;
    return !voorkeur || !voorkeur[accountType] || voorkeur[accountType] === rule.name;
  });
}

// beide-V15R8 — PUNTEN I.P.V. "EERSTE REGEL WINT" (voorstel 5-11, akkoord Boska). Passen trefwoorden van meerdere categorieën, dan
// wint het meest specifieke trefwoord; bij gelijke stand de volgorde van de regels (zoals vroeger). Niveaus:
//   0 = betaaldienst (Adyen, Mollie, Buckaroo, pay.nl, …): telt alleen als verder niets past;
//   1 = algemeen woord dat in veel soorten boekingen staat ("huur", "garage", "plus", "machtiging", "belastingdienst", banknamen);
//   2 = kort woord (hooguit 4 letters, één woord);
//   3 = specifiek woord (langer, of meerdere woorden, of een merknaam).
// Staat het trefwoord in de naam van de echte partij (vóór " via ", " by ", " door ", of na "*" zoals "PAY.nl*HealthCity"), dan +1.
// Gelijk hoogste niveau bij twee categorieën met elk een eigen trefwoord = twijfel: de boeking komt op "controleren" (confidence.js).
// Meting vóór/na op alle testdossiers: tests/regressie/trefkans.test.js.
export const BETAALDIENST_WOORDEN = new Set([
  "adyen", "mollie", "buckaroo", "pay.nl", "zettle", "izettle", "sumup", "ccv", "worldpay", "ingenico", "sepay", "multisafepay",
  "stripe", "stichting derdengelden", "derdengelden", "payvision", "ems", "paynl", "online betaalplatform", "ticketing payments",
  // Het woord "Betaalautomaat" staat bij sommige banken in de omschrijving van élke pinbetaling ("BP VELDHOVEN — Betaalautomaat 08:36").
  "betaalautomaat",
]);
const ALGEMENE_WOORDEN = new Set([
  "huur", "garage", "plus", "machtiging", "coop", "belastingdienst", "assuradeur", "abn amro", "ing bank", "rabobank", "bunq", "knab",
  "ticketing", "snack", "cafe",
]);
const BETAALDIENST_RE = /\b(adyen|mollie|buckaroo|pay\.?nl|zettle|sumup|ccv|worldpay|ingenico|sepay|multisafepay|stripe|derdengelden)\b/;
export function heeftBetaaldienst(text) {
  return BETAALDIENST_RE.test(text);
}
// De naam van de echte partij: "Spotify AB by Adyen" → "spotify ab"; "PAY.nl*HealthCity Zuid" → "healthcity zuid".
export function echtePartij(counterparty) {
  const cp = ` ${String(counterparty || "").toLowerCase()} `;
  const ster = cp.indexOf("*");
  if (ster > 0 && BETAALDIENST_RE.test(cp.slice(0, ster))) return ` ${cp.slice(ster + 1).trim()} `;
  const m = cp.split(/\s(?:via|by|door)\s/);
  if (m.length > 1 && BETAALDIENST_RE.test(m.slice(1).join(" "))) return ` ${m[0].trim()} `;
  return "";
}
// beide-V16R7 — soortwoorden zeggen WAT er gekocht is en winnen van de winkelnaam: "Makro tanken" is brandstof, geen boodschappen
// (wens Boska 5-11). Niveau 4, boven elke merknaam.
const BETAALKAART = /pasvolgnr|\bterm:|\bbea\b|betaalpas|kaartnr|\bpas: ?\d|apple pay|google pay|betaalautomaat|\bpinnen\b|\bpin\b/i;
// huishoudboekje-V7R2 — ook de soort polis telt zwaarder dan de naam van de verzekeraar (ChatGPT-analyse 9-11, Boska "Ja").
export const SOORT_WOORDEN = new Set(["tankserv", "tankservice", "tanken", "tankstation", "benzine", "benzinestation", "diesel", "brandstof", "lpg", "adblue",
  "autoverzekering", "motorrijtuigenverzekering", "wa verzekering", "casco", "allrisk auto", "autopolis",
  "inboedel", "inboedelverzekering", "opstal", "opstalverzekering", "woonhuisverzekering",
  "aansprakelijkheid particulier", "particuliere aansprakelijkheid", "avp", "reisverzekering", "doorlopende reisverzekering", "uitvaartverzekering",
  "zorgverzekering", "zorgpremie",
  "bedrijfsaansprakelijkheid", "beroepsaansprakelijkheid", "bedrijfsverzekering", "mkb-verzekering", "mkb verzekering", "bedrijfsschade", "inventarisverzekering",
  "arbeidsongeschiktheidsverzekering", "aov"]);
function trefwoordNiveau(kw) {
  const t = String(kw).trim().toLowerCase();
  if (SOORT_WOORDEN.has(t)) return 4;
  if (BETAALDIENST_WOORDEN.has(t)) return 0;
  if (ALGEMEEN_TREFWOORD.has(t)) return 0; // nieuw-V7R0 — "stichting" als eigen trefwoord: alleen als niets anders past (Dakhlaoui 17-11)
  if (ALGEMENE_WOORDEN.has(t)) return 1;
  if (t.length <= 4 && !/\s/.test(t)) return 2;
  return 3;
}
// Beste regel voor deze tekst, of null. Geeft { rule, niveau, twijfel } — twijfel = naam van de andere categorie bij een gelijke stand.
// nieuw-V1R8 — snelheid (melding Boska 9-11: een categorie aanpassen duurde 3-4 seconden). Bij elke wijziging werd elke boeking
// opnieuw langs alle trefwoorden van alle regels gehaald. Welke regels op een tekst passen hangt alleen af van de regels, de tekst
// en het rekeningtype; dat onthouden we per regellijst. Een nieuwe regellijst (zoekwoord toegevoegd) begint met een lege lijst.
const PASSEND = new WeakMap();
export function passendeRegels(rules, text, accountType = null) {
  let perTekst = PASSEND.get(rules);
  if (!perTekst) { perTekst = new Map(); PASSEND.set(rules, perTekst); }
  const sleutel = `${accountType || ""}\u0001${text}`;
  let lijst = perTekst.get(sleutel);
  if (!lijst) {
    lijst = rules.filter((rule) => ruleMatchesText(rule, text, accountType) && !isKnownFalsePositiveRuleMatch(rule, text, accountType));
    if (perTekst.size > 200000) perTekst.clear();
    perTekst.set(sleutel, lijst);
  }
  return lijst;
}
// Gelijke stand bepalen gebeurt bij elke aanroep (gelijkeSoort hangt af van de weergave-instelling), de kandidaten worden onthouden.
const KANDIDATEN = new WeakMap();
export function besteRegel(rules, text, accountType, tx = null, { overslaan = null } = {}) {
  const partij = tx ? echtePartij(tx.counterparty) : "";
  let kandidaten;
  if (overslaan) kandidaten = regelKandidaten(rules, text, accountType, partij).filter((k) => !overslaan(k.rule));
  else {
    let perTekst = KANDIDATEN.get(rules);
    if (!perTekst) { perTekst = new Map(); KANDIDATEN.set(rules, perTekst); }
    const sleutel = `${accountType || ""}\u0001${partij}\u0001${text}`;
    kandidaten = perTekst.get(sleutel);
    if (!kandidaten) { if (perTekst.size > 200000) perTekst.clear(); kandidaten = regelKandidaten(rules, text, accountType, partij); perTekst.set(sleutel, kandidaten); }
  }
  // nieuw-V7R0 — een trefwoord dat binnen het winnende trefwoord valt ("stichting" in "stichting trudo") is geen twijfel.
  const binnen = (kort, lang) => !!kort && !!lang && kort !== lang && keywordInText(lang, kort);
  let beste = null;
  for (const k of kandidaten) if (!beste || k.niveau > beste.niveau) beste = k;
  if (!beste) return null;
  const ander = kandidaten.find((k) => k.niveau === beste.niveau && k.rule.name !== beste.rule.name && k.woord !== beste.woord
    && !binnen(k.woord, beste.woord) && !gelijkeSoort(k.rule.name, beste.rule.name));
  return { rule: beste.rule, niveau: beste.niveau, twijfel: ander ? ander.rule.name : null };
}
function regelKandidaten(rules, text, accountType, partij) {
  const kandidaten = [];
  for (const rule of passendeRegels(rules, text, accountType)) {
    let niveau = -1, woord = null;
    if (rule.name === "Hypotheek" && HYPOTHEEK_BIJ_BANK.test(text)) { niveau = 3; woord = "hypotheek"; }
    for (const kw of rule.keywords) {
      if (!keywordInText(text, kw) || algemeenUitgesloten(kw, text, accountType)) continue;
      const voorkeur = accountType ? REKENING_VOORKEUR_KEYWORDS[String(kw).trim().toLowerCase()] : null;
      if (voorkeur && voorkeur[accountType] && voorkeur[accountType] !== rule.name) continue;
      let n = trefwoordNiveau(kw);
      if (n > 0 && partij && keywordInText(partij, kw)) n += 1;
      if (n > niveau) { niveau = n; woord = String(kw).trim().toLowerCase(); }
    }
    if (niveau >= 0) kandidaten.push({ rule, niveau, woord });
  }
  return kandidaten;
}
// Zakelijke en privé-variant van hetzelfde (bijv. "Zakelijk overige abonnementen" / "Privé overige abonnementen") is geen twijfel:
// de rekening beslist daar al.
function gelijkeSoort(a, b) {
  const kern = (x) => x.toLowerCase().replace(/^(privé|prive|zakelijke?)\s*[-:]?\s*/, "").replace(/\s*\(.*\)$/, "");
  return kern(a) === kern(b) || SPLIT_CATEGORY_NAMES[a] === b || SPLIT_CATEGORY_NAMES[b] === a || displayCategory(a) === displayCategory(b);
}

// Generieke trefwoorden voor een interne overboeking naar/van de eigen zakelijke spaarrekening
// (bijv. ING's ingebouwde "Oranje Spaarrekening" gekoppeld aan de zakelijke rekening) — werkt bij
// vrijwel elke bank, ongeacht hoe de subrekening precies heet, zonder dat de gebruiker deze eerst
// via de wizard hoeft te bevestigen. Zo'n overboeking is geen zakelijke omzet/uitgave en geen
// "overboeking aan een persoon" (de naam bevat vaak toevallig 2-3 hoofdlettertermen, waardoor hij
// anders door looksLikePerson zou worden opgepikt) — het is puur geld dat binnen de eigen
// zakelijke sfeer verschuift.
// V66 — door de gebruiker opgegeven namen van gekoppelde spaarrekeningen. Zakelijke namen staan er
// gewoon in; privé-namen met het voorvoegsel "prive:". Elke naam geldt alleen voor het eigen rekeningtype.
function spaarKeywordsVoor(accountType, lijst) {
  const prive = accountType !== "Zakelijk";
  return (lijst || [])
    .filter((kw) => kw && kw.startsWith("prive:") === prive)
    .map((kw) => (prive ? kw.slice(6) : kw))
    .filter(Boolean);
}
const ZAKELIJK_SPAAR_KEYWORDS = ["spaarrekening", "zakelijk sparen", "vermogenssparen", "flexibel sparen"];

// Landcodes zoals banken die aan het einde van de tegenpartijnaam zetten bij een buitenlandse pin-/
// creditcardbetaling (bijv. "KARAVOLIAS BAKERY IALYSOS DO GRC", "Kochmuetze Neuss Neuss DEU") — dit
// is een generiek, bank-onafhankelijk patroon (geen lijst met duizenden buitenlandse winkelnamen
// nodig). "NLD" hoort hier bewust NIET bij: dat betekent juist een BINNENLANDSE transactie. Een
// redelijk uitgebreide, maar niet volledig uitputtende ISO 3166-1 alpha-3-lijst van landen waar
// doorgaans op vakantie/voor een uitje wordt gepind — dit is een HEURISTIEK (zie confidence.js: komt
// als "controleer" in de reviewlijst terecht), geen definitieve/onomkeerbare classificatie.
const FOREIGN_COUNTRY_CODES = new Set([
  "DEU", "BEL", "FRA", "GBR", "ESP", "ITA", "GRC", "PRT", "AUT", "CHE", "POL", "TUR", "LUX", "DNK",
  "SWE", "NOR", "FIN", "IRL", "HUN", "CZE", "HRV", "SVN", "SVK", "BGR", "ROU", "EST", "LVA", "LTU",
  "MLT", "CYP", "ISL", "MAR", "EGY", "THA", "IDN", "ARE", "MEX", "CAN", "AUS", "ZAF", "BRA", "USA",
  "ALB", "MNE", "SRB", "MKD", "AND", "MCO", "TUN", "IND", "CHN", "JPN", "KOR", "SGP", "NZL",
]);

// Exported zodat confidence.js exact dezelfde herkenning gebruikt om het vertrouwensniveau te
// bepalen (in plaats van deze regex/lijst te dupliceren en op termijn uit de pas te laten lopen).
// V58 — een pin-/kaartbetaling (de bank zet er "Pasvolgnr" en een terminal bij) is een betaling aan een
// winkel/dienst, nooit een overboeking aan een persoon, ook al bestaat de naam uit 2-4 woorden
// ("Tenax Lederw.Eindh.", "BakkerijdeVocht Trudo", "Browns Lunchclub").
// release30V8 — ook Knab ("... 20:54 Pas: 1710"), ABN AMRO ("BEA, ... PAS011") en de betaalwijze-kolom
// (Knab "Betaalautomaat"/"Onbemand tanken"/"Geldautomaat", ING "Betaalautomaat", Rabobank "bc"/"ga", ASN "BEA"/"GEA").
const PAS_IN_TEKST = /pasvolgnr|\bpas:?\s*\d{3,4}\s*$|^(bea|gea)[,\s]|\bpas\d{3}nr/i;
const PAS_BETAALWIJZE = /betaalautomaat|geldautomaat|onbemand tanken|retourpinnen|pinbetaling|contactloos|^(bc|ga|bea|gea)$/i;
export function isCardPaymentTx(tx) {
  return PAS_IN_TEKST.test(String(tx.fullDescription || "").trim()) || PAS_IN_TEKST.test(String(tx.description || "").trim())
    || PAS_BETAALWIJZE.test(String(tx.betaalwijze || "").trim());
}
// Een overschrijving aan of van een persoon heeft altijd een tegenrekening. Bevat het bestand die kolom
// maar is hij leeg, dan is het geen persoon (pinbetaling, kosten, ...).
function kanPersoonZijn(tx) {
  return !isCardPaymentTx(tx) && !(tx.heeftIbanKolom && !tx.counterpartyIban);
}

// nieuw-V2R8 — "CCV" (betaalterminal) vóór de echte naam weglaten, ook als het eraan vast zit ("CCVESSO ADRIAANSE", wens Boska 11-11),
// zodat het zoekwoord ("esso") weer als woord begint. Niet bij het bedrijf CCV zelf ("CCV Nederland").
export const zonderBetaalmiddel = (t) => t.replace(/\b(google|apple|samsung|garmin) pay\b|\bbetaalpas\b/g, " ")
  .replace(CCV_VOOR_TEKST, "$1");
const CCV_VOOR_TEKST = /(^|[^a-z0-9])ccv(?:\s*[*_]+\s*|\s+|(?=[a-z]{3}))(?!(?:nederland|group|holland|bv\b|b\.v\.|services|benelux|belgium|belgie)\b)(?=[a-z0-9])/g;

// release31V2 — soort betaling, los van de categorie: contante opname, pinbetaling of opwaardering van een
// betaaldienst. Gebruikt door de classificatie en door de controle zakelijk ↔ privé (die zulke boekingen
// zelf kan verklaren: ze komen nooit als ontvangst op een privérekening).
const CONTANT_TEKST = /\bgeldautomaat\b|\bgeldmaat\b|^gea[,\s]|\bpinopname\b|\bcontant opgenomen\b/i;
const OPWAARDEREN_TEKST = /opwaarder|\btop-?up\b/i;
export function betaalSoort(tx) {
  const bw = String(tx.betaalwijze || "").trim();
  const tekst = `${tx.counterparty || ""} ${tx.description || ""}`;
  if (tx.amount < 0 && (/geldautomaat/i.test(bw) || /^(ga|gea)$/i.test(bw) || CONTANT_TEKST.test(tekst) || CONTANT_TEKST.test(String(tx.description || "").trim()))) return "contant";
  if (tx.amount < 0 && OPWAARDEREN_TEKST.test(`${tekst} ${tx.fullDescription || ""}`)) return "opwaardering";
  if (isCardPaymentTx(tx)) return "pin";
  return null;
}

export function looksLikeForeignCardPayment(tx) {
  const check = (val) => {
    const m = (val || "").trim().match(/\b([A-Z]{3})$/);
    return !!m && FOREIGN_COUNTRY_CODES.has(m[1]);
  };
  return check(tx.counterparty) || check(tx.description);
}

// beide-V16R0 — de eigen naam met andere voorletters in de tekst: "Hr JM van Schaik" of "J m van Schaik" bij "J. van Schaik"
// (trefkans-onderzoek 5-11: 39 boekingen JvS bleven Zakelijke inkomsten i.p.v. Terugboeking van privé). Alleen voorletters
// (1–3 losse letters) vóór de volledige achternaam en de eerste voorletter gelijk; een voluit geschreven voornaam ("Ricardo
// Meijer") of andere voorletter ("F Meijer") telt niet, zodat familieleden niet als de ondernemer zelf worden gezien.
// Alleen voor geld dat binnenkomt: uitgaand naar de eigen naam kiezen ondernemers verschillend (bij een BV vaak loon, test RG).
// huishoudboekje-V6R4 — betaaldiensten en kasstortingen: nooit een opdrachtgever of leverancier (ook gebruikt door utils/wizardSuggesties.js).
export const GEEN_PARTIJ = /betaalverzoek|tikkie|geldmaat|geldautomaat|online payment|\bmollie\b|\badyen\b|buckaroo|pay\.nl|multisafepay|derdengelden|\bpaypal\b|\bklarna\b|\bsumup\b|\bccv\b/i;
// nieuw-V11R0 — woorden waarmee een uitgaande betaling aan een opdrachtgever toch omzet (creditnota/terugbetaling) is.
const CREDIT_WOORDEN = /\b(creditnota|credit nota|creditfactu|terugbetaling|restitutie|retour|terugstorting|correctie|teveel ontvangen|te veel ontvangen)\w*/i;
// huishoudboekje-V7R2 — "ij" en "y" als dezelfde letter (Reijnhout/Reynhout, Bijl/Byl).
export const ijY = (t) => String(t || "").replace(/ij/g, "y");
export const LENING_EXPLICIET = /\blening|\bgeleend|\buitgeleend|\bleen\b|\blenen\b/i;
// `strikt`: alleen een tegenpartijnaam die vrijwel alleen uit voorletters + deze achternaam bestaat (ook voor uitgaand geld),
// zodat "S.R. Reijnhout" of "Mw M Reijnhout-van der Sluis" niet als partner "N. Reijnhout" tellen.
export function naamMetVoorletters(haystack, naam, strikt = false) {
  if (strikt) {
    const tekst = ` ${haystack} `.replace(/ (hr|mw|dhr|mr|mevr|de heer|mevrouw)(?= )/g, " ").replace(/\s+/g, " ").trim();
    const delen = String(naam || "").split(" ").filter(Boolean);
    if (delen.length < 2 || !/^[a-zà-ÿ]{1,3}$/.test(delen[0])) return false;
    const achternaam = delen.slice(1).join(" ");
    const m = tekst.match(/^((?:[a-zà-ÿ] ){1,4})(.+)$/);
    return !!m && m[2].trim() === achternaam && m[1].replace(/ /g, "")[0] === delen[0][0];
  }
  const delen = String(naam || "").split(" ").filter(Boolean);
  if (delen.length < 2 || !/^[a-zà-ÿ]{1,3}$/.test(delen[0])) return false;
  const voorletter = delen[0][0];
  const achternaam = delen.slice(1).join(" ").replace(/^([a-zà-ÿ]{1,3} )+(?=[a-zà-ÿ]{4,})/, (m) => (/^(van|de|der|den|ter|ten|het|la|le) /.test(m) ? m : ""));
  if (achternaam.length < 3) return false;
  const esc = achternaam.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?:^| )((?:[a-zà-ÿ] ?){1,4}|[a-zà-ÿ]{2,4}) ${esc}(?= |$)`); // huishoudboekje-V6R4 — tot 4 voorletters ("J.P.M.A. Koenders")
  const tekst = ` ${haystack} `.replace(/ (hr|mw|dhr|mr|mevr|de heer|mevrouw)(?= )/g, " ").replace(/\s+/g, " ");
  const m = tekst.match(re);
  return !!m && m[1].replace(/ /g, "")[0] === voorletter;
}

export function autoClassify(tx, rules, businessKeywords, businessExpenseKeywords, accountType, ownAccountsElsewhere = [], eigenNamen = [], zakelijkeSpaarKeywords = []) {
  // `type` volgt UITSLUITEND het geregistreerde rekeningtype van deze transactie (accountType) —
  // nooit de categorie of een trefwoordmatch. Dit is bewust: het is precies hoe zichtbaar wordt dat
  // een cliënt een zakelijke uitgave per ongeluk vanaf de privérekening heeft betaald (of andersom) —
  // dat moet zichtbaar blijven als "verkeerde rekening gebruikt", niet automatisch worden
  // "gecorrigeerd" naar het type dat toevallig bij de categorie/trefwoorden past. De categorie
  // hieronder bepaalt nog steeds de fiscale aard van de transactie (was het een zakelijke of een
  // privé-uitgave/-inkomst, zie fiscalTreatmentOf in categories.js) — dat blijft een aparte,
  // onafhankelijke as, precies zoals de winst/BTW-berekening dit al deed (die rekent al op basis van
  // de categorie, niet van tx.type — zie yearlySummary.js). Vóór deze fix overschreven een paar
  // categorie-/trefwoord-gebaseerde regels hieronder `type` alsnog (ALWAYS_PRIVE_CATEGORIES, een
  // herkend zakelijke-uitgave-trefwoord op een privérekening, of "factuur"/een bevestigde zakelijke
  // tegenpartij op welke rekening dan ook) — daardoor verdween precies het "verkeerde rekening"-
  // signaal dat nu juist zichtbaar moet blijven.
  const type = accountType === "Zakelijk" ? "Zakelijk" : "Prive";

  if (tx.outOfYearRange) {
    return { category: "Inkomsten/betalingen niet dit jaar", type };
  }

  // Kopspatie: sommige trefwoorden zijn bewust met spaties omsloten (" bp ", " action ") om te
  // voorkomen dat ze als stukje van een ander woord matchen — maar zonder deze kopspatie zou zo'n
  // trefwoord nooit matchen wanneer het merk toevallig het allereerste woord is (bijv. een
  // tegenpartij "BP Boxtel" of "Action 1234 Boxtel").
  // release31V2 — betaalmiddel-woorden ("Google Pay", "Apple Pay", "betaalpas") zeggen niets over de winkel en
  // mogen geen trefwoord laten matchen (een trefwoord "google" ving zo alle ABN-pinbetalingen).
  const text = zonderBetaalmiddel(` ${tx.counterparty} ${tx.description} ${tx.fullDescription}`.toLowerCase());
  const isIncome = tx.amount > 0;

  // Een overboeking naar/van een van je eigen andere geladen rekeningen — herkend op
  // rekeningnummer (IBAN), niet op een tekstlabel dat bank tot bank verschilt of soms
  // ontbreekt. Werkt dus hetzelfde bij CSV, MT940 en CAMT.053, en bij elke bank, zolang je de
  // betreffende andere rekening ook zelf hebt geladen.
  //
  // De categorienaam is bewust voor elke rekening/richting-combinatie anders (v213) — elk van deze
  // vier benoemt de boeking zoals hij vanaf DIE rekening gezien wordt, in plaats van dat dezelfde
  // ("zakelijke-kant"-)naam ook op de privérekening zelf verschijnt:
  //   - Zakelijk, geld gaat weg naar privé:      "Privé opnames"
  //   - Zakelijk, geld komt terug van privé:     "Terugboeking van privé"
  //   - Prive,    geld komt van zakelijk:        "Ontvangen van zakelijk"   (vóór v213: "Uitbetaling aan prive")
  //   - Prive,    geld gaat terug naar zakelijk: "Terugboeking naar zakelijk" (vóór v213: ook "Terugboeking van privé")
  // Vóór deze wijziging kreeg de privérekening dezelfde namen als de zakelijke kant ("Uitbetaling
  // aan prive"/"Terugboeking van privé") — vanaf de privérekening zelf bekeken klopt die formulering
  // niet ("uitbetaling AAN prive" alsof je zelf de betaler bent, terwijl je hier juist ontvangt), en
  // "Terugboeking van privé" stond zo voor twee verschillende, tegenovergestelde boekingsrichtingen
  // tegelijk (zowel het ontvangen ván als het terugstorten náár zakelijk). Fiscaal verandert er
  // niets: alle vier blijven "geen" (zie CATEGORY_FISCAL_TREATMENT) en tellen voor de spiegel-/
  // saldocontrole (App.jsx/checklist.js) nog steeds als hetzelfde soort overboeking.
  const ownTransfer = detectOwnAccountTransfer(tx, accountType, ownAccountsElsewhere);
  if (ownTransfer) return ownTransfer;

  // Interne overboeking naar/van een eigen (zakelijke of privé) spaarrekening. Zo'n spaarrekening is
  // vrijwel altijd een pakketkeuze bij dezelfde bank als de betaalrekening zelf (niet iets wat je bij
  // een andere bank apart afsluit), dus deze overboekingen staan gewoon als gewone regels tussen de
  // transacties van die rekening zelf, in dezelfde MT940-/CSV-export — er is geen apart te laden
  // bestand of aparte IBAN voor nodig. Daarom hier bewust op tekst herkend in plaats van op IBAN
  // zoals de "eigen rekening elders"-check hierboven. Werkt sinds v212 ook op een privérekening (bijv.
  // een aan de privé-betaalrekening gekoppelde "Oranje Spaarrekening") — hetzelfde principe als bij
  // de zakelijke kant: puur een verschuiving binnen dezelfde rekeninghouder, dus nooit inkomen van
  // een klant. Vóór v212 viel zo'n boeking op een privérekening terug op de generieke "Inkomsten"-
  // categorie, waardoor de "wie zijn je zakelijke klanten?"-review 'm (vaak tientallen keren) ten
  // onrechte als mogelijke klant voorlegde.
  // De generieke bank-trefwoorden (hierboven) gelden voor beide rekeningtypes — de door de
  // gebruiker zelf opgegeven `zakelijkeSpaarKeywords` (wizardvraag "zakelijke spaarrekening") is
  // expliciet over de ZAKELIJKE rekening en telt dus alleen mee aan die kant.
  const isEigenSpaarrekeningTekst = ZAKELIJK_SPAAR_KEYWORDS.some((kw) => text.includes(kw)) ||
    spaarKeywordsVoor(accountType, zakelijkeSpaarKeywords).some((kw) => text.includes(kw));
  if (isEigenSpaarrekeningTekst) {
    return { category: accountType === "Zakelijk" ? "Interne overboeking: zakelijk sparen" : "Interne overboeking: privé sparen", type };
  }

  // Een overboeking naar/van de ondernemer zelf (of fiscaal partner), herkend op naam — voor de
  // situatie waarin de tegenrekening-IBAN ontbreekt of naar een rekening wijst die je niet zelf
  // hebt geladen (zie ook de "eigen rekening (niet geladen)"-vraag in de wizard, die hetzelfde
  // via IBAN afvangt). Minder hard bewijs dan een IBAN-match, maar wel een bewust door de
  // gebruiker zelf opgegeven naam — geen gok van de app.
  // v223: `eigenNamen` bevat sinds nu de volledige, genormaliseerde naam (voorletter(s) + achternaam
  // samen, bijv. "r meijer") in plaats van alléén de kale achternaam (App.jsx/normalizePersonName) —
  // een bare achternaam bleek in de praktijk ook te matchen op de rekening van naamgenoten/
  // familieleden (bijv. de ouders "F Meijer en/of A Meijer-le Roux", of een zoon "Ricardo Meijer"),
  // die dan ten onrechte als "overboeking naar/van de ondernemer zelf" werden geboekt. Leestekens in
  // de transactietekst zelf ("R. Meijer" met punt) moeten daarvoor ook hier weg, anders matcht "r
  // meijer" niet met "r. meijer" in de tekst — vandaar deze apart genormaliseerde variant, alleen
  // voor déze check (de gewone `text` hierboven/hieronder blijft ongewijzigd voor de andere regels,
  // die wél op leestekens als "b.v."/".nl" steunen).
  const textForEigenNaam = text.replace(/[^a-zà-ÿ0-9\s]/g, " ").replace(/\s+/g, " ");
  if (eigenNamen.length > 0) {
    // V37 — de naam telt alleen als die in de NAAM van de tegenpartij staat. Staat er wél een andere
    // tegenpartij (bijv. Amvest) en komt de eigen naam alleen voor in de mededelingen (bijv. "…ARC FUND
    // R. Meijer en J.M. Wintermans"), dan is het géén overboeking van/naar jezelf. Alleen als de
    // tegenpartijnaam leeg is, kijken we nog naar de volledige tekst.
    const cpNorm = String(tx.counterparty || "").toLowerCase().replace(/[^a-zà-ÿ0-9\s]/g, " ").replace(/\s+/g, " ").trim();
    // huishoudboekje-V7R2 — ij en y gelijk ("Mw N N Reynhout" = "N. Reijnhout"), zie ijY.
    const nameHaystack = ijY(cpNorm ? ` ${cpNorm} ` : textForEigenNaam);
    const matchedNaam = eigenNamen.map(ijY).find((naam) => naam && (nameHaystack.includes(naam) || (isIncome && naamMetVoorletters(nameHaystack, naam))
      || naamMetVoorletters(nameHaystack, naam, true)));
    // huishoudboekje-V7R2 — een expliciete lening gaat vóór de eigen naam (ChatGPT-analyse 9-11, Boska "Ja"): "lening terug" aan de partner
    // is geen privé-opname. De boeking gaat dan verder naar de gewone regels (Leningen), zoals zonder ingevulde partnernaam.
    const leningTekst = LENING_EXPLICIET.test(`${tx.description || ""} ${tx.fullDescription || ""}`);
    if (matchedNaam && !leningTekst) {
      if (accountType === "Zakelijk") {
        return isIncome ? { category: "Terugboeking van privé", type } : { category: "Privé opnames", type };
      }
      return isIncome ? { category: "Ontvangen van zakelijk", type } : { category: "Terugboeking naar zakelijk", type };
    }
  }

  // "Derdengelden Intersolve" komt in de praktijk voor als inkomen (ook wanneer het incidenteel
  // als een terugboeking/afschrijving in het bankbestand staat) — altijd als inkomen behandelen,
  // los van het teken van het bedrag.
  if (text.includes("derdengelden intersolve")) {
    return accountType === "Zakelijk" ? { category: "Zakelijke inkomsten", type } : { category: "Inkomsten", type };
  }

  // Een tegenpartij die je zelf al expliciet als zakelijke klant hebt bevestigd (via "Zakelijke
  // tegenpartijen" of de inkomsten-review) blijft altijd de categorie "Zakelijke inkomsten" — dat is
  // een bewuste, eerder gegeven bevestiging en weegt zwaarder dan de hieronder volgende automatische
  // herkenning van "dit lijkt geen omzet"-bronnen. `type` volgt gewoon de rekening: komt deze
  // betaling van een bevestigde zakelijke klant toch op de privérekening binnen, dan blijft dat
  // zichtbaar (category "Zakelijke inkomsten", type "Prive") in plaats van stilzwijgend als
  // "Zakelijk" te worden geboekt.
  // huishoudboekje-V6R4 — een betaaldienst als opdrachtgever (Tikkie, "Rabo Betaalverzoek") telt alleen voor geld dat binnenkomt (Koenders 6-11:
  // honderden betaalverzoeken die híj betaalde telden als omzet; in Houtman zijn binnenkomende Tikkies wél omzet). Een betaling áán een echte
  // opdrachtgever blijft omzet (creditnota/terugbetaling, zo gekozen in JvS en Houtman).
  // nieuw-V11R0 — fout 2 regressietest 5-12 (Boska "Alle"): een UITGAANDE betaling aan een opdrachtgever is alleen nog omzet (negatief) als
  // de omschrijving zegt dat het een creditnota/terugbetaling is. Anders (bijv. "Fac. Nr." van een opdrachtgever die ook levert) volgt de
  // gewone uitgavenindeling; Koenders: 35 inkoopfacturen (€ 16.124) telden als negatieve omzet.
  const isBiz = businessKeywords.some((kw) => (isIncome || !GEEN_PARTIJ.test(kw)) && textHasKeyword(text, kw))
    && (isIncome || CREDIT_WOORDEN.test(text));
  if (isBiz) {
    // nieuw-V3R2 — advies ChatGPT 11-11 (Boska "Ja"): ook bij een bevestigde opdrachtgever gaan borg, schade-uitkering en een lening die
    // met zoveel woorden in de omschrijving staat vóór. Een creditnota/terugbetaling van een opdrachtgever blijft omzet (JvS, Houtman).
    if (isIncome) {
      const r = (name) => { const rule = rules.find((x) => x.name === name); return !!rule && ruleMatchesText(rule, text); };
      if (r("Borg (waarborgsom)")) return { category: "Borg (waarborgsom)", type };
      if (accountType === "Zakelijk" && r("Schade-uitkering verzekering")) return { category: "Schade-uitkering verzekering", type };
      if (/\b(lening|leningsovereenkomst|uitbetaling lening|aflossing)\b/i.test(`${tx.description || ""} ${tx.fullDescription || ""}`) && !heeftBetaaldienst(text)) return { category: accountType === "Zakelijk" ? "Leningen" : "Leningen (privé)", type };
    }
    return { category: "Zakelijke inkomsten", type };
  }

  // Niet elke bijschrijving op een zakelijke rekening is omzet: een lening-uitkering,
  // verzekeringsuitkering, belastingteruggave of terugbetaling/storno telt niet mee als omzet en
  // zou de BTW-aangifte en het omzetcijfer anders onterecht ophogen. Hergebruikt bewust dezelfde
  // trefwoordenlijsten als de uitgavenkant (Leningen/Verzekeringen), zodat een bekende
  // geldverstrekker of verzekeraar ook als afzender wordt herkend, niet alleen als ontvanger.
  if (isIncome) {
    const findRule = (name) => rules.find((r) => r.name === name);
    const matchesRule = (name) => {
      const rule = findRule(name);
      return !!rule && ruleMatchesText(rule, text);
    };
    // nieuw-V2R8 — besluit Boska 11-11: teruggekregen borg en een schade-uitkering van de verzekeraar hebben een eigen categorie
    // (geen omzet). Schade-uitkering alleen op de zakelijke rekening; op een privérekening blijft het de gewone indeling.
    if (matchesRule("Borg (waarborgsom)")) return { category: "Borg (waarborgsom)", type };
    if (accountType === "Zakelijk" && matchesRule("Schade-uitkering verzekering")) return { category: "Schade-uitkering verzekering", type };
    // beide-V15R8 — een uitbetaling door een betaaldienst ("Stichting Derdengelden Buckaroo … pin voorschot") is omzet, geen lening
    // (RG: 224 boekingen met de hand van Leningen naar Zakelijke inkomsten gezet).
    if (matchesRule("Leningen") && !heeftBetaaldienst(text)) {
      // Zelfde account-gebaseerde standaardgok als bij de uitgavenkant hieronder (SPLIT_CATEGORY_NAMES)
      // — een lening-uitkering op de zakelijke rekening wordt standaard "Leningen" (zakelijk), op de
      // privérekening standaard "Leningen (privé)". Is de lening zelf feitelijk privé (bijv. DUO) maar
      // toevallig op de zakelijke rekening ontvangen, dan kan de categorie hierna nog gewoon handmatig
      // op "Leningen (privé)" gezet worden — net als bij elke andere categorie.
      return { category: accountType === "Zakelijk" ? "Leningen" : "Leningen (privé)", type };
    }
    if (matchesRule("Verzekering: Zakelijk") || matchesRule("Verzekeringen")) {
      const category = accountType === "Zakelijk" ? "Verzekering: Zakelijk" : "Verzekeringen";
      return { category, type };
    }
    // beide-V15R7 — een toeslag (huurtoeslag, zorgtoeslag, …) komt ook van de Belastingdienst, maar is persoonlijk inkomen: eerst
    // "Toeslagen", dan pas de algemene Belastingdienst-regel (Boska 5-11: "VOORSCHOT HUURTOESLAG" stond op Belastingen: overig).
    if (matchesRule("Toeslagen")) {
      return { category: "Toeslagen", type };
    }
    if (text.includes("belastingdienst")) {
      return { category: "Belastingen: overig", type };
    }
    // "terugboeking" staat er sinds v215 ook bij: banken zetten voor een terug-geannuleerde incasso
    // vaak "Reden: Terugboeking op verzoek klant" neer, zonder een van de andere signaalwoorden.
    if (/\b(terugbetaling|restitutie|storno|creditnota|credit nota|terugstorting|terugboeking)\b/i.test(text)) {
      // Wél nog te herleiden WAT er is terugbetaald? Dan hergebruiken we dezelfde trefwoordenlijsten
      // als de uitgavenkant hieronder (SPLIT_CATEGORY_NAMES) — een KPN-/Eneco-/verzekeraar-
      // terugboeking hoort bij dezelfde categorie als de oorspronkelijke uitgave, niet in de
      // generieke "Overig"-controleerlijst. Blijft de tegenpartij onherkend, dan is "Overig" nog
      // steeds de juiste keuze: onduidelijk WAT er precies terugbetaald is, dus bewust niet gokken.
      const gevondenTerug = besteRegel(rules, text, null, tx);
      for (const rule of gevondenTerug ? [gevondenTerug.rule] : []) {
        {
          const isBizExpense = accountType === "Zakelijk" || businessExpenseKeywords.some((kw) => textHasKeyword(text, kw));
          const categoryName = !isBizExpense && SPLIT_CATEGORY_NAMES[rule.name] ? SPLIT_CATEGORY_NAMES[rule.name] : rule.name;
          return { category: categoryName, type };
        }
      }
      return { category: "Overig", type };
    }
  }

  // V59 — een bijschrijving met een pasvolgnummer is een teruggeboekte pinbetaling (retour, onjuiste
  // afschrijving): die hoort bij dezelfde categorie als de uitgave (bijv. Jumbo-retour → Boodschappen),
  // niet bij "Inkomsten". Alleen voor trefwoorden uit de standaard-/eigen categorielijsten.
  if (isIncome && isCardPaymentTx(tx)) {
    const gevondenRetour = besteRegel(rules, text, null, tx, { overslaan: (r) => r.name === "Privé opnames" }); // geldstorting ≠ retour
    for (const rule of gevondenRetour ? [gevondenRetour.rule] : []) {
      {
        const isBizExpense = accountType === "Zakelijk" || businessExpenseKeywords.some((kw) => textHasKeyword(text, kw));
        const categoryName = !isBizExpense && SPLIT_CATEGORY_NAMES[rule.name] ? SPLIT_CATEGORY_NAMES[rule.name] : rule.name;
        return { category: categoryName, type };
      }
    }
  }

  if (isIncome && /factuur(nr|nummer)?/i.test(text)) {
    return { category: "Zakelijke inkomsten", type };
  }

  if (isIncome) {
    if (accountType === "Zakelijk") {
      return { category: "Zakelijke inkomsten", type };
    }
    // Geld dat op de privérekening binnenkomt van een kennelijk persoon (geen bedrijfsnaam) — bijv.
    // het terugkrijgen van een voorgeschoten etentje, een cadeau, of een andere onderlinge
    // afrekening tussen bekenden. Dit is nooit omzet van een klant, dus hoort niet thuis in de
    // generieke "Inkomsten"-emmer (die de "wie zijn je zakelijke klanten?"-review juist WEL
    // doorloopt — zie GEEN_KLANT_CATEGORIES in reviewSummaries.js) en verdient een eigen, herkenbare
    // categorie in plaats van elke keer opnieuw te moeten worden bevestigd als "geen klant".
    if (looksLikePerson(tx.counterparty || tx.description) && kanPersoonZijn(tx)) {
      return { category: "Overboeking van bekenden", type };
    }
    return { category: "Inkomsten", type };
  }

  // Uitgaven: eerst kijken of een specifieke categorie matcht — die blijft altijd leidend,
  // ongeacht rekeningtype of tegenpartijlijst. Alleen de CATEGORIE hangt hier nog af van of dit
  // (op basis van rekeningtype/trefwoorden) een herkenbare zakelijke uitgave lijkt — `type` volgt
  // altijd gewoon de rekening waarvandaan is betaald, ongeacht die herkenning. Zo blijft
  // bijvoorbeeld een Netflix-abonnement op de zakelijke rekening zichtbaar als category "Prive
  // overige abonnementen" + type "Zakelijk" (verkeerde rekening) in plaats van stilzwijgend op
  // type "Prive" gezet te worden.
  // v312 (V33) — "verhuur" is niet hetzelfde als "huur": eerst op Overig laten beoordelen i.p.v. gokken.
  if (/verhuur/.test(text)) return { category: "Overig", type };

  // release30V8 — betaalwijze "Onbemand tanken" (Knab) is altijd brandstof, ook bij een onbekende pompnaam.
  const tankRegel = /onbemand tanken/i.test(tx.betaalwijze || "") ? rules.find((r) => r.name === "Brandstof") : null;
  // release31V2 — contante opname (geldautomaat, ook ABN "GEA, ..." en betaalwijze "Geldautomaat") → Privé opnames.
  const contantRegel = !tankRegel && betaalSoort(tx) === "contant" ? rules.find((r) => r.name === "Privé opnames") : null;
  const vasteRegel = tankRegel || contantRegel;
  // beide-V15R8 — de best passende regel (zie besteRegel), niet meer de eerste.
  const gevonden = vasteRegel ? { rule: vasteRegel } : besteRegel(rules, text, accountType, tx);
  for (const rule of gevonden ? [gevonden.rule] : []) {
    {
      const isBizExpense = accountType === "Zakelijk" || businessExpenseKeywords.some((kw) => textHasKeyword(text, kw));
      let categoryName = !isBizExpense && SPLIT_CATEGORY_NAMES[rule.name] ? SPLIT_CATEGORY_NAMES[rule.name] : rule.name;
      // V50 — uitgave vanaf een PRIVÉrekening zonder herkenbare zakelijke aanwijzing (geen
      // bedrijfsuitgaven-trefwoord, geen handmatige correctie) is een privé-uitgave, ook als het
      // trefwoord op een gewone "kosten"-categorie past (Marketing, OV, boekhouder, ...). Auto-,
      // lening- en lease-categorieën blijven buiten schot: daar bepaalt de wizard/de aparte
      // berekening wat zakelijk is.
      if (!isBizExpense && accountType === "Prive" && categoryName === rule.name && fiscalTreatmentOf(categoryName) === "kosten" && categoryName !== "Belastingen: OB" && !PRIVE_REKENING_BEHOUD_CATEGORIEEN.includes(categoryName)) { // V3R2 — OB onder de KOR blijft OB
        categoryName = "Privé - overige kosten";
      }
      // V3R3 — controle 22-12 punt 3.5: een verzekering vanaf de zakelijke rekening (rechtsbijstand, bedrijfspakket bij
      // Centraal Beheer/Interpolis e.d.) is meestal zakelijk. Zorg-, woon-, reis-, uitvaart- en levensverzekeringen blijven privé.
      return { category: categoryName, type };
    }
  }

  const explicitBizExpense = businessExpenseKeywords.some((kw) => (!isIncome || !GEEN_PARTIJ.test(kw)) && textHasKeyword(text, kw)); // huishoudboekje-V6R4 — betaaldienst alleen voor uitgaven
  if (explicitBizExpense) {
    return { category: "Zakelijke inkoop non-voedingsmiddelen", type };
  }

  // Buitenlandse pinbetaling op een privérekening, nog niet via een specifiek trefwoord herkend —
  // vrijwel altijd een vakantie-/uitje-uitgave. Bewust VÓÓR de looksLikePerson-check hieronder: veel
  // kleine buitenlandse (horeca-)ondernemers staan met een persoonsnaam in de bankexport (bijv.
  // "Kasapis Vasileios Rodos GRC"), en zijn dan feitelijk een lokale vakantie-uitgave, geen
  // overboeking aan een bekende. Dit is een HEURISTIEK/schatting (zie confidence.js), geen definitieve
  // classificatie — komt zichtbaar als "controleren" in de reviewlijst terecht, precies zodat een
  // zakelijke uitgave bij een buitenlandse leverancier (software, congres, hosting) alsnog
  // gecorrigeerd kan worden.
  // nieuw-V4R6 — gok: true = laatste-redmiddel-gok; de gedeelde namenlijst en het opzoeken met AI mogen er een betere categorie voor geven.
  if (accountType !== "Zakelijk" && looksLikeForeignCardPayment(tx)) {
    return { category: "Privé - vrijetijd-uitgaan-vakantie & uit eten", type, gok: true };
  }

  if (looksLikePerson(tx.counterparty || tx.description) && kanPersoonZijn(tx)) {
    return { category: "Overboekingen aan personen", type };
  }

  // Laatste redmiddel op een privérekening: een pinbetaling zonder tegenrekening-IBAN (dus geen
  // gewone bankoverschrijving naar een met naam bekende partij, maar een kaartbetaling bij een
  // winkel/dienst) die nergens anders op matcht, is vrijwel altijd een gewone winkelaankoop — een
  // voorzichtige standaardgok naar "Winkels divers" in plaats van de generieke "Overig", zodat
  // niet elke losse pinbetaling apart handmatig hoeft te worden ingedeeld. Net als de vakantie-gok
  // hierboven een HEURISTIEK: zichtbaar als "controleren" in de reviewlijst, dus corrigeerbaar.
  // Alleen op de PRIVÉrekening — op de zakelijke rekening blijft een onherkende uitgave bewust op
  // "Overig" staan, omdat de fiscale inzet (aftrekbaarheid) daar te groot is om te gokken.
  if (accountType !== "Zakelijk" && !tx.counterpartyIban && tx.amount < 0) {
    return { category: "Winkels divers", type, gok: true };
  }

  return { category: "Overig", type };
}

// Een eerder toegekende "Overig" is per definitie nooit een bewuste, definitieve keuze — dat is
// juist de controleer-/restcategorie (zie confidence.js en de checklist-review). Nu er een eigen
// categorie voor de eigen-spaarrekening-overboeking bestaat (zakelijk én, sinds v212, privé), mag
// zo'n oude "Overig"-override daarom alsnog automatisch worden bijgewerkt zodra de tekst
// overduidelijk een overboeking naar/van die spaarrekening is — anders zou een tegenpartij/rij die
// vóór deze herkenning al eens (noodgedwongen) op "Overig" is gezet, voor altijd op de
// controleerlijst blijven staan, terwijl identieke, nog niet eerder aangeraakte transacties
// automatisch wél goed terechtkomen. Elke andere, bewust gekozen categorie (ook "Zakelijke
// inkomsten" of "Privé: overig") blijft gewoon onaangetast — alleen "Overig" wordt op deze manier
// "heropend".
//
// Sinds v213 ook heropend op een IBAN-match met een eigen andere (elders geladen/opgegeven)
// rekening — anders bleef een OUDE, puur op tegenpartijnaam+teken gebaseerde "Overig"-override
// (bijv. "bouwservice ricobello::neg", ooit gezet vóór de privérekening zelf was geladen) een
// volledig andere, nieuw binnengekomen transactie van dezelfde tegenpartij blokkeren — ook als die
// nieuwe transactie via de tegenrekening-IBAN allang met zekerheid als "overboeking naar/van je
// eigen andere rekening" herkend kon worden (zie ook confidence.js/isOwnAccountTransferMatch, dat
// dezelfde IBAN-check gebruikt om zo'n transactie hoog te scoren). Een counterparty-key-override is
// namelijk puur tekst+teken-gebaseerd en onderscheidt niet WELKE transactie van die tegenpartij het
// was — dus een override die ooit terecht op één (destijds nog onduidelijke) transactie is gezet,
// kan een compleet andere, achteraf overduidelijke transactie meesleuren.
// Sinds v215 ook heropend wanneer de transactietekst een duidelijk terugboeking-/terugbetaal-
// signaal bevat ÉN nu een specifieke leverancier-trefwoordregel matcht (zie het "isIncome"-blok
// hierboven) — bijv. "kpn bv::pos"/"cz groep zorgverzekeraar::pos"/"eneco services::pos", ooit op
// "Overig" gezet omdat de classificatie toen nog geen idee had wat voor soort terugboeking dit was.
// Nu die herkenning bestaat, mag de override net als de andere twee gevallen hierboven wijken voor
// de nieuwe, specifiekere automatische classificatie.
// Sommige regels herkennen hun trefwoord ondubbelzinnig verkeerd in een specifiek, goed te
// herkennen tekstpatroon — dit vangt die bekende gevallen af vóórdat een trefwoordmatch wordt
// geaccepteerd, in plaats van de trefwoordenlijst zelf onveilig smal te maken (v220).
export function isKnownFalsePositiveRuleMatch(rule, text, accountType) {
  // beide-V17R3 — "CCV SUPERSAM", "SumUp Asn Asianfood": een pinbetaling bij een winkel via een betaalterminal is geen
  // betaalautomaatkosten (blinde test 6-11). Die kosten komen als factuur/incasso van CCV, SumUp enz., niet als pinbetaling.
  if (rule.name === "Betaalautomaat kosten" && /pasvolgnr|\bterm:|^(bea|gea)\b|\bpas\s?:?\s?\d{2,3}\b|\bpasnr\b|apple pay|google pay/i.test(text)) return true;
  // beide-V17R3 — "Kenteken Administratie" (RDW-tenaamstelling) is geen administratiekantoor.
  if (rule.name === "Boekhouder, accountant & administratie" && /kenteken|tenaamstelling|\brdw\b/i.test(text)) return true;
  // "Betaalautomaat kosten" herkent (onder andere) de merknamen van pinbetaaldiensten (SumUp,
  // Zettle, CCV, Mollie, ...) om de eigen, door de bank in rekening gebrachte servicekosten van
  // zo'n dienst te herkennen. Diezelfde merknamen staan echter OOK op de rekening van de klant die
  // bij een kraam/winkel/horecazaak met zo'n pinapparaat heeft afgerekend — zulke aankopen hebben
  // vrijwel altijd het patroon "<merk>*<winkelnaam>" (bijv. "Zettle*MaasakkersH",
  // "CCV*KFC Nederweert", "SumUp *Van Nielen"). Dat is een gewone aankoop bij die winkel/kraam, geen
  // factuur van de betaaldienst zelf aan de rekeninghouder — een asterisk in de tekst is hiervoor een
  // betrouwbaar signaal (komt in gewone bankomschrijvingen vrijwel nooit los voor).
  if (rule.name === "Betaalautomaat kosten" && text.includes("*")) return true;
  // "Betaalautomaat kosten" (vervolg, v223): twee vergelijkbare "koopt-iets-bij-een-online-partij"-
  // patronen, ontdekt in een echt dossier (R. Meijer) waar een privérekening was geladen. Net als bij
  // de "*"-check hierboven staat de merknaam van de betaaldienst er ook gewoon op te lezen wanneer
  // iemand een HEEL GEWONE consumentenaankoop/-abonnement online afrekent — niet omdat de
  // rekeninghouder zelf servicekosten van die betaaldienst betaalt:
  //   1) "<webwinkel/abonnement> via/door/by <betaaldienst>" — de manier waarop veel Nederlandse
  //      incasso's/afschrijvingen de onderliggende betaaldienst vermelden naast de eigenlijke
  //      verkopende partij (bijv. "VIDEOLAND DOOR BUCKAROO", "Kaartje2go NL verkoop via Stichting
  //      Mollie Payments", "NS Reizigers B.V. by Buckaroo").
  //   2) "... Doorlopende incasso Overige partij: <BETAALDIENST> N.V." — dezelfde situatie maar dan
  //      in de vaste Nederlandse-incasso-omschrijving: "Overige partij" is hier de PSP die de incasso
  //      namens de werkelijke leverancier verwerkt (bijv. "HBO MAX ... Doorlopende incasso Overige
  //      partij: ADYEN N.V." — Adyen int hier voor HBO Max, niet voor de rekeninghouder zelf).
  // In beide gevallen staat de betaaldienst-merknaam er dus als TUSSENPARTIJ bij, niet als degene die
  // de rekeninghouder zelf kosten in rekening brengt — vandaar dat we deze twee patronen, net als de
  // "*"-aankopen, uitsluiten van de "Betaalautomaat kosten"-classificatie.
  if (
    rule.name === "Betaalautomaat kosten" &&
    (/\b(via|door|by)\b\s+(stichting\s+)?(mollie|buckaroo|adyen|ccv|worldline|multisafepay|pay\.nl|sumup|mypos|payter|viva\s+wallet|zettle|cm\.com)/.test(text) ||
      /overige partij:\s*(stichting\s+)?(mollie|buckaroo|adyen|ccv|worldline|multisafepay|pay\.nl|sumup|mypos|payter|viva\s+wallet|zettle|cm\.com)/.test(text))
  ) {
    return true;
  }
  // "Betaalautomaat kosten" (vervolg, v223): "ovpay.nl" (het OV-chipkaart-/reizigersbetaalsysteem
  // van het openbaar vervoer, bijv. "NLOVLX5MAGXWYMK5WG www.ovpay.nl") bevat toevallig de trefwoord-
  // substring "pay.nl" (de betaaldienst Pay.nl) — dat is een heel andere partij, en dit is gewoon een
  // OV-reis, geen betaaldienst-kostenafschrijving.
  if (rule.name === "Betaalautomaat kosten" && text.includes("ovpay")) return true;
  // v312 (V33) — "Huur" herkent het trefwoord "huur " ook BINNEN andere woorden: "verhuur" (iets anders dan
  // huur: de tegenpartij verhuurt zelf iets) en "inhuur" (personeel). Een voorafgaande letter betekent
  // dat het geen losstaand "huur" is, dus geen Huur-match. Bij "verhuur" valt de transactie in
  // autoClassify bovendien eerst op "Overig" (zie daar), zodat die bewust wordt beoordeeld.
  if (rule.name === "Huur" && /[a-zà-ÿ]huur/.test(text)) return true;
  // beide-V16R7 — "benzine"/"tanken" telt alleen bij een (pin)betaling aan een tankpunt, niet in de omschrijving van een overboeking
  // aan een persoon ("boodschappen en benzine augustus"): daar is het een terugbetaling of opname (test DB/JvS).
  if (rule.name === "Brandstof" && !BETAALKAART.test(text)
    && !rule.keywords.some((kw) => !SOORT_WOORDEN.has(String(kw).trim().toLowerCase()) && keywordInText(text, kw))) return true;
  // beide-V16R5 — aankopen aan boord ("TRANSAVIA INFLIGHT SHOP") zijn geen vliegticket.
  if (rule.name === "Reiskosten (vliegtickets)" && /inflight|in-flight|onboard|on board/.test(text)) return true;
  // "Telecom" herkent "ziggo" (provider), maar "Ziggo Dome" is de concertzaal: een uitgaansuitgave.
  if (text.includes("ziggo dome") && rule.name !== "Privé - vrijetijd-uitgaan-vakantie & uit eten") return true;
  // "Betaalautomaat kosten" herkent o.a. "buckaroo" — op een zakelijke rekening zijn dat servicekosten van de
  // betaaldienst, op een privérekening vrijwel altijd een gewone online aankoop/uitje (zie Uitgaan).
  if (rule.name === "Betaalautomaat kosten" && accountType !== "Zakelijk" && accountType !== undefined && text.includes("buckaroo")) return true;
  // "Bankkosten" herkent (onder andere) de eigen bank op naam, voor de periodieke pakket-/
  // servicekosten die de bank zelf afschrijft. Een "Betaalverzoek"/Tikkie-achtige betaling via
  // diezelfde bank-app is geen kostenafschrijving maar een gewone overboeking tussen twee mensen —
  // de banknaam staat er toevallig ook in (bijv. "ING Betaalverzoek via ING Bank").
  if (rule.name === "Bankkosten" && /betaalverzoek|tikkie/.test(text)) return true;
  // beide-V5R0 / V9R2 — de bank die rente of aflossing incasseert ("Aut. incasso inzake Rente" van Rabobank) is de
  // hypotheek of een lening, geen bankkosten (wens Boska 25-10). "Afschrijving rente" (rood staan) blijft bankkosten.
  if (rule.name === "Bankkosten" && HYPOTHEEK_BIJ_BANK.test(text)) return true;
  // Geld op een eigen rekening bij een andere bank zetten ("top-up via bunq") is ook geen bankkosten.
  if (rule.name === "Bankkosten" && /\btop-?up\b|opwaarderen/.test(text)) return true;
  // beide-V9R1 — "Rowdy … via bunq" is een betaling aan een persoon via de bank-app, geen bankkosten.
  if (rule.name === "Bankkosten" && /\bvia ?(bunq|knab|ing|rabobank|abn amro|asn|sns|revolut|n26|triodos)\b/.test(text)) return true;
  // Op een zakelijke rekening is rente aan de bank zonder het woord hypotheek eerder een zakelijke lening: nakijken.
  if (rule.name === "Hypotheek" && accountType === "Zakelijk" && !/hypothe/.test(text)) return true;
  // "Boekhouder, accountant & administratie" herkent het boekhoudpakket AFAS op het kale woord
  // "afas" — dat matcht óók op "AFAS Live" (de concertzaal in Amsterdam-Zuidoost, gesponsord door
  // hetzelfde bedrijf), een heel gewone privé-uitgave (kaartje/consumptie), geen boekhoudpakket-
  // factuur. Bewust hier afgevangen (en niet louter door het standaard-trefwoord in categories.js aan
  // te scherpen naar "afas software"): een al opgeslagen dossier neemt zijn EIGEN, op het moment van
  // opslaan bewaarde trefwoordenlijst mee en voegt die samen met de (nieuwe) standaardlijst (zie
  // mergeCategoryRules) — de kale "afas" blijft daardoor ook na deze wijziging nog meekomen bij een
  // ouder, al geladen project, tenzij hij hier expliciet wordt uitgesloten.
  if (rule.name === "Boekhouder, accountant & administratie" && text.includes("afas live")) return true;
  return false;
}

// beide-V15R2 — "terugbetaling lening" is een aflossing, geen teruggave van een aankoop. Zonder deze uitzondering telde een eigen
// keuze "Overig" (knop "Dit is geen lening") niet, omdat het trefwoord "lening" dan als herkende terugbetaling gold (Boska 4-11, M. Dakhlaoui).
// beide-V15R3 — ook "lening terugbetaling" (n reijnhout): elk woord lening/lenen/geleend naast "terugbetaling" is een aflossing.
const AFLOSSING_LENING = /\b(lening|leningen|lenen|geleend)\b/i;
function looksLikeRecognizedRefund(text, rules) {
  if (!/\b(terugbetaling|restitutie|storno|creditnota|credit nota|terugstorting|terugboeking)\b/i.test(text)) return false;
  if (AFLOSSING_LENING.test(text)) return false;
  return rules.some((r) => ruleMatchesText(r, text));
}

// v311 (V33) — een overboeking tussen twee eigen rekeningen van een verschillend type (zakelijk ↔ privé),
// herkend op het rekeningnummer van de tegenrekening, is hard bewezen: de categorie ligt daarmee vast
// (zie de vier namen hieronder, per kant/richting) en mag niet handmatig worden aangepast — anders
// raken beide kanten van dezelfde overboeking uit balans (bijv. de zakelijke kant als "Zakelijke
// inkomsten" terwijl de privékant als "Terugboeking naar zakelijk" blijft staan). Geeft null als dit
// géén herkende overboeking tussen eigen rekeningen is. Een herkenning op naam (eigenNamen) is minder
// hard bewijs en blijft daarom wel aan te passen.
export function detectOwnAccountTransfer(tx, accountType, ownAccountsElsewhere = []) {
  if (tx.outOfYearRange || !tx.counterpartyIban || !ownAccountsElsewhere || ownAccountsElsewhere.length === 0) return null;
  const matchedOwn = ownAccountsElsewhere.find((o) => ibansMatch(tx.counterpartyIban, o.iban));
  if (!matchedOwn || !matchedOwn.accountType) return null;
  const type = accountType === "Zakelijk" ? "Zakelijk" : "Prive";
  // V56 — twee eigen rekeningen van HETZELFDE type (bijv. twee privérekeningen): puur heen-en-weer boeken.
  if (matchedOwn.accountType === accountType) {
    // Alleen als de eigen rekening van déze boeking bekend is én een ANDERE is dan de tegenrekening: meerdere
    // bestanden van dezelfde rekening (jaar-bestanden) of bankkosten met het eigen IBAN als tegenrekening
    // zijn géén overboeking tussen twee rekeningen.
    if (!tx.ownAccount || ibansMatch(tx.counterpartyIban, tx.ownAccount)) return null;
    // beide-V3R3 — privé: bij een opgegeven (niet geladen) rekening staat de soort erbij (wens Boska 23-10).
    // beide-V8R6 — een zakelijke spaarrekening is zakelijk sparen (was altijd "privé sparen", melding Boska 27-10).
    if (matchedOwn.soort === "spaar") return { category: matchedOwn.accountType === "Zakelijk" ? "Interne overboeking: zakelijk sparen" : "Interne overboeking: privé sparen", type };
    if (matchedOwn.soort === "beleggen") return { category: "Beleggen", type };
    // huishoudboekje-V1R2 — rekening van je eigen bedrijf (wens Boska 2-11): wat binnenkomt is inkomen, wat ernaartoe gaat
    // een terugboeking naar de zakelijke rekening (huishoudboekje-V3R1, wens Boska 4-11; was "Interne overboeking").
    if (matchedOwn.soort === "bedrijf") return { category: tx.amount > 0 ? "Inkomen uit eigen bedrijf" : "Terugboeking naar zakelijk", type };
    return { category: "Interne overboeking", type };
  }
  const isIncome = tx.amount > 0;
  if (accountType === "Zakelijk") {
    return isIncome ? { category: "Terugboeking van privé", type } : { category: "Privé opnames", type };
  }
  return isIncome ? { category: "Ontvangen van zakelijk", type } : { category: "Terugboeking naar zakelijk", type };
}

// huishoudboekje-V1R2 — ligt de categorie van een herkende overboeking tussen eigen rekeningen echt vast? Niet als die
// rekening als `aanpasbaar` is gemarkeerd: in een Huishoudboekje een opgegeven, niet geladen rekening. Daar is geen
// tegenboeking die moet blijven kloppen, dus je kunt de categorie zelf kiezen (bijv. inkomen uit je eigen bedrijf).
export function eigenRekeningVast(tx, accountType, ownAccountsElsewhere = []) {
  if (!detectOwnAccountTransfer(tx, accountType, ownAccountsElsewhere)) return false;
  const matched = ownAccountsElsewhere.find((o) => ibansMatch(tx.counterpartyIban, o.iban));
  return !matched?.aanpasbaar;
}

function isStaleOverigForKnownTransfer(override, tx, accountType, zakelijkeSpaarKeywords, ownAccountsElsewhere, rules) {
  if (!override || override.category !== "Overig") return false;
  // release31V2 — betaalmiddel-woorden ("Google Pay", "Apple Pay", "betaalpas") zeggen niets over de winkel en
  // mogen geen trefwoord laten matchen (een trefwoord "google" ving zo alle ABN-pinbetalingen).
  const text = zonderBetaalmiddel(` ${tx.counterparty} ${tx.description} ${tx.fullDescription}`.toLowerCase());
  if (ZAKELIJK_SPAAR_KEYWORDS.some((kw) => text.includes(kw))) return true;
  if (spaarKeywordsVoor(accountType, zakelijkeSpaarKeywords).some((kw) => text.includes(kw))) return true;
  if (tx.counterpartyIban && ownAccountsElsewhere && ownAccountsElsewhere.length > 0) {
    const matched = ownAccountsElsewhere.find((o) => ibansMatch(tx.counterpartyIban, o.iban));
    if (matched && matched.accountType && matched.accountType !== accountType) return true;
  }
  if (looksLikeRecognizedRefund(text, rules)) return true;
  return false;
}

// V45 — `type` is ALTIJD het type van de rekening waar de boeking op staat (nooit door een override te
// wijzigen). Een override uit een oud dossier (of "bevestig als zakelijke klant") kon wel type "Zakelijk"
// meegeven voor een boeking op een privérekening; dat gebruikten de overzichten om zo'n boeking als
// zakelijk te tonen. Die uitkomst bewaren we apart in `viewType` (alleen voor die zakelijke overzichten:
// groepering, BTW-kwartalen, tellingen) — `type` zelf blijft de rekening.
function withAccountType(override, accountType) {
  if (!override) return override;
  const type = accountType === "Zakelijk" ? "Zakelijk" : "Prive";
  // V88 — viewType mag alleen AFWIJKEN voor een boeking op een privérekening die als zakelijk is aangemerkt.
  // Een boeking op de ZAKELIJKE rekening met een oude override "type: Prive" bleef anders in het privé-overzicht
  // staan (terwijl dat jaar geen privérekening heeft). De rekening bepaalt dan het overzicht.
  const viewType = type === "Prive" && override.type === "Zakelijk" ? "Zakelijk" : type;
  return { ...override, type, viewType };
}

// V50 — categorieën die op een privérekening NIET automatisch naar "Privé - overige kosten" gaan.
const PRIVE_REKENING_BEHOUD_CATEGORIEEN = [
  "Autokosten", "Brandstof", "Parkeren", "Verzekering: Auto", "Belastingen: MRB", "Lease (operationeel)", "Zakelijke inkoop non-voedingsmiddelen",
];

// release31V2 — een keuze per tegenpartijnaam geldt voor alle rekeningen. Maar "Privé opnames"/"Terugboeking van
// privé" bestaan alleen op de zakelijke rekening, en "Ontvangen van zakelijk"/"Terugboeking naar zakelijk" alleen
// op de privérekening. Dezelfde winkel op de andere rekening (bijv. "Tabak Boschdijk" met zakelijke én privépas)
// krijgt zo'n keuze dus niet over, maar wordt gewoon zelf ingedeeld.
const ALLEEN_ZAKELIJK = new Set(["Privé opnames", "Terugboeking van privé"]);
const ALLEEN_PRIVE = new Set(["Ontvangen van zakelijk", "Terugboeking naar zakelijk"]);
// beide-V11R3 — keuze per rekening (wens Boska 30-10: dezelfde verzekeraar of Tikkie zowel zakelijk als privé). Een tegenpartij die
// "gesplitst" is, heeft in perRekening een eigen keuze voor de boekingen van de zakelijke en van de privérekening; die gaat voor de
// gewone keuze. Zonder categorie (alleen gesplitst, nog niets gekozen) telt het niet als eigen keuze.
export function keuzeVoorRekening(override, accountType) {
  if (!override) return null;
  const eigen = override.perRekening?.[accountType === "Zakelijk" ? "Zakelijk" : "Prive"];
  const { perRekening, gesplitst, ...rest } = override;
  const uit = eigen ? { ...rest, ...eigen } : rest;
  return uit.category || !(perRekening || gesplitst) ? uit : null;
}

function hoortBijAndereRekening(override, accountType) {
  const c = override?.category;
  if (!c || !override.type) return false;
  if (accountType === "Zakelijk") return ALLEEN_PRIVE.has(c) && override.type !== "Zakelijk";
  return ALLEEN_ZAKELIJK.has(c) && override.type === "Zakelijk";
}

// beide-V1R6 — `verfijn` (optioneel, alleen in een privédossier) past alleen de automatische uitkomst aan, nooit
// een eigen keuze van de gebruiker. Zonder verfijn is alles zoals het was.
function resolveClassificationBasis(tx, rules, businessKeywords, businessExpenseKeywords, accountType, overridesByCounterparty, overridesByRow, ownAccountsElsewhere = [], eigenNamen = [], zakelijkeSpaarKeywords = [], verfijn = null) {
  const lockedTransfer = detectOwnAccountTransfer(tx, accountType, ownAccountsElsewhere);
  if (lockedTransfer && eigenRekeningVast(tx, accountType, ownAccountsElsewhere)) return lockedTransfer;
  const rowOverride = overridesByRow[tx.id];
  if (rowOverride && !isStaleOverigForKnownTransfer(rowOverride, tx, accountType, zakelijkeSpaarKeywords, ownAccountsElsewhere, rules)) return withAccountType(rowOverride, accountType);
  // IBAN is stabieler dan de naam (die per bank-export kan wisselen) — dus die heeft voorrang
  // wanneer het bankbestand een tegenrekening-IBAN bevatte.
  const ik = ibanKey(tx.counterpartyIban, tx.amount);
  const ibanOverride = ik && keuzeVoorRekening(overridesByCounterparty[ik], accountType);
  if (ibanOverride && !isStaleOverigForKnownTransfer(ibanOverride, tx, accountType, zakelijkeSpaarKeywords, ownAccountsElsewhere, rules)) return withAccountType(ibanOverride, accountType);
  const key = counterpartyKey(tx.counterparty || tx.description, tx.amount);
  // release31V2 — keuzes die vóór het uitlezen van de winkelnaam (ABN "BEA, ...") op de volledige regel zijn gemaakt, blijven gelden.
  const org = origineelSleutel(tx);
  const variant = key && !overridesByCounterparty[key] && betaaldienstVariant(key, overridesByCounterparty);
  const keyOverride = keuzeVoorRekening((key && overridesByCounterparty[key]) || (variant && overridesByCounterparty[variant]) || (org && overridesByCounterparty[org]), accountType);
  if (keyOverride && !isStaleOverigForKnownTransfer(keyOverride, tx, accountType, zakelijkeSpaarKeywords, ownAccountsElsewhere, rules) && !hoortBijAndereRekening(keyOverride, accountType)) return withAccountType(keyOverride, accountType);
  // V37 — een storno/terugboeking (bijv. een teruggeboekte incasso, "Reden: Terugboeking op verzoek klant")
  // hoort bij dezelfde categorie als de oorspronkelijke afschrijving van dezelfde tegenpartij (op IBAN).
  if (tx.amount > 0 && /\b(terugboeking|storno|terugbetaling|restitutie)\b/i.test(`${tx.description} ${tx.fullDescription}`)) {
    const negIban = tx.counterpartyIban && overridesByCounterparty[ibanKey(tx.counterpartyIban, -1)];
    const negKey = overridesByCounterparty[counterpartyKey(tx.counterparty || tx.description, -1)];
    let negPrefix = null;
    if (!negIban && !negKey) {
      // Dezelfde partij onder een langere naam (bijv. "Amvest" ↔ "AMVEST RCF CUSTODIANFGR1"): vergelijk op beginwoord.
      const cpBase = counterpartyKey(tx.counterparty || tx.description, -1).replace(/::neg$/, "");
      for (const k of Object.keys(overridesByCounterparty)) {
        if (!k.endsWith("::neg")) continue;
        const base = k.slice(0, -5);
        if (base.length >= 4 && cpBase.startsWith(base + " ")) { negPrefix = overridesByCounterparty[k]; break; }
      }
    }
    const mirror = negIban || negKey || negPrefix;
    if (mirror && mirror.category && mirror.category !== "Overig" && !isStaleOverigForKnownTransfer(mirror, tx, accountType, zakelijkeSpaarKeywords, ownAccountsElsewhere, rules)) {
      return { ...mirror, type: accountType === "Zakelijk" ? "Zakelijk" : "Prive" };
    }
  }
  const auto = nietAannemelijk(tx, autoClassify(tx, rules, businessKeywords, businessExpenseKeywords, accountType, ownAccountsElsewhere, eigenNamen, zakelijkeSpaarKeywords), accountType);
  return verfijn ? verfijn(auto) : auto;
}

// beide-V9R1 — een autoverzekering blijft Verzekering: Auto, ook als de verzekeraar (bijv. Centraal Beheer) als geheel op zakelijk
// staat. Zo valt hij bij een privéauto met km-aftrek niet alsnog als zakelijke kosten mee (vergelijking Houtman 27-10, besluit Boska).
// Een keuze voor één boeking gaat voor.
const AUTOVERZ_NAAR_AUTO = new Set(["Verzekering: Zakelijk", "Verzekeringen", "Zakelijke inkoop non-voedingsmiddelen", "Zakelijk overige abonnementen"]);
const TELECOM_SOORT = {
  "Zakelijk mobiel": { internet: "Zakelijk internet/TV" }, "Privé - mobiel": { internet: "Privé - internet/TV" },
  "Zakelijk internet/TV": { mobiel: "Zakelijk mobiel" }, "Privé - internet/TV": { mobiel: "Privé - mobiel" },
};
// "mobiel", "internet" of null (niets in de tekst dat het zegt). Een mobiel-woord gaat voor ("Ziggo mobiel").
function telecomSoort(tx) {
  const tekst = `${tx.counterparty || ""} ${tx.description || ""}`;
  if (/\bmobiel|\bsim\b|sim-?only|\bgsm\b/i.test(tekst)) return "mobiel";
  return INTERNET_TV.test(tekst) ? "internet" : null;
}
// beide-V10R7 — een uitgaande betaling vanaf de zakelijke rekening met een factuurnummer ("Fac. Nr. 238604", "factuur 2024-12",
// "Db. Nr.") is bijna altijd een leverancier. Zonder herkenning bleef die in "Overig" of "personen" en telde niet als kosten
// (test Koenders 28-10: € 55.000–220.000 per jaar). Wordt "Zakelijke inkoop non-voedingsmiddelen", op "nakijken" (confidence.js).
// beide-V10R8 — ook "FCT 2026…", "F236112", "klantnr./klant nr." (wens Boska 28-10). Kale nummers en datums bewust niet.
export const FACTUUR_BETALING = /\bfa[ck]t?(uur)?\.? ?(nr|nummer|no)\b|\bfactuur|\bfacturen\b|\bfact?\.\s?\d|\bfactnr|\bdb\.\s?nr|\bfct\b|\bF\d{4,}\b|\bklant ?nr\b|\bklant ?nummer\b/i;
const ONBEKEND_UIT = new Set(["Overig", "Overboekingen aan personen"]);
// Review V3R3: geen "ccv" (pinterminals), adyen en stripe (ook Uber, Booking, Spotify); webadres alleen in de naam (vóór " via "), geen e-mailadres.
const BETAALDIENST = /\b(mollie|multisafepay|ingenico|buckaroo|pay\.nl)\b/i;
const WEBWINKEL_NAAM = /\bwww\.|[a-z0-9-]\.(nl|com|eu|de|be|shop|store)\b/i;
// V3R3 — controle 22-12 punt 3.4: Overig vanaf de zakelijke rekening via een betaaldienst of webwinkel (webadres in de naam)
// → voorstel Zakelijke inkoop, altijd te controleren (geel). Pas NA het leren van eigen keuzes (useClassified), zodat dat voorgaat.
export const BETAALDIENST_VOORSTEL = "Zakelijke inkoop non-voedingsmiddelen";
const GC_RE = /^gc re\s/i;
export function betaaldienstVoorstel(tx, accountType, category) {
  if (accountType !== "Zakelijk" || !(Number(tx?.amount) < 0) || getCategorieProfiel()) return null;
  const naam = String(tx.counterparty || "");
  // V4R3 — "GC re Werkspot": GC (GlobalCollect) is een betaaldienst, Werkspot een bedrijf; de app zag het als persoon (Koenders 22×).
  const gc = GC_RE.test(naam);
  if (category !== "Overig" && !(gc && category === "Overboekingen aan personen")) return null;
  const eigenNaam = naam.split(/\s+(via|by)\s+/i)[0];
  if (gc || BETAALDIENST.test(naam)) return leverancierSoortVan(tx) || BETAALDIENST_VOORSTEL;
  return !eigenNaam.includes("@") && WEBWINKEL_NAAM.test(eigenNaam) ? leverancierSoortVan(tx) || BETAALDIENST_VOORSTEL : null;
}
// beide-V11R6 — een tegenpartij met een bedrijfsnaam (rechtsvorm of branchewoord) die vanaf de zakelijke rekening wordt betaald, is
// bijna altijd een leverancier (test Koenders: € 13.000–56.000 per jaar bleef in Overig/personen, bijv. "Houthandel Smetsers",
// "Container Nederland BV", "Kwekerij Muijderman"). Alleen de naam telt (vóór " via "), niet de omschrijving; banken, verzekeraars,
// stichtingen en overheid niet. Wordt "Zakelijke inkoop non-voedingsmiddelen", op "nakijken" (confidence.js).
// beide-V17R2 — ook buitenlandse rechtsvormen (S.A., N.V., Ltd, sp. z o.o., AG, SARL, Inc, LLC, BVBA) en milieustraat/bouwmarkt/
// aanhangwagens (voorstel trefkans 6-11: o.a. Eko-Okna S.A. en Bouwmat Veldman bleven in Overig).
export const BEDRIJFSNAAM = /\b(b\.?\s?v\.?|n\.\s?v\.?|v\.?o\.?f\.?|holding|gmbh|s\.\s?a\.?|ltd|limited|sp\.?\s?z\.?\s?o\.?\s?o\.?|ag|sarl|s\.r\.l\.?|inc|llc|bvba|a\/s)(?![a-z])|(milieustraat|bouwmat|bouwmarkt|bouwcenter|aanhangwagens?|groothandel|handel|verhuur|bedrijf|diensten|dienstverlening|techniek|installaties?|materialen|kwekerij|hekwerken|hekwerk|bestratingen|bestrating|graszoden|composieten|transport|logistiek|machines?|aannemers?|sloopwerken|containers?|steigerbouw|metaalbouw|staalbouw|beton|elektrotechniek|schildersbedrijf|timmerwerken|dakdekkers?|tuincentrum|bouwmaterialen)(?![a-z])/i;
const GEEN_LEVERANCIER = /\bbank\b|verzeker|stichting|gemeente|belasting|waterschap|\bcjib\b|ministerie/i;
// eigenNamen: namen van ondernemer/partner; een bedrijfsnaam met de eigen achternaam ("Hoveniersbedrijf Paul Koenders") is geen leverancier.
export function bedrijfsnaamVan(tx, eigenNamen = []) {
  const naam = String(tx.counterparty || "").split(/\s+via\s+/i)[0];
  if (!BEDRIJFSNAAM.test(naam) || GEEN_LEVERANCIER.test(naam)) return false;
  const laag = naam.toLowerCase();
  return !(eigenNamen || []).some((n) => { const w = String(n || "").toLowerCase().split(/[\s.]+/).filter((x) => x.length >= 4).pop(); return w && laag.includes(w); });
}
// V4R3 — vergelijking Koenders v10/v13 (23-12, akkoord Boska): een leverancier die de app op factuurnummer of bedrijfsnaam herkent,
// krijgt eerst de soort uit zijn naam (garage → Autokosten, energie → Energie-water …), pas daarna Zakelijke inkoop.
// Koenders: 50 van 50 goed; andere testdossiers 31 beter, 0 slechter. Alleen de naam telt (vóór " via ").
export const AUTO_NAAM = /\bauto(?:\s|-|bedrijf|service|schade|motive|materialen|parts|onderdelen|vriend|centrum|handel|garage|ruit|was|poets)|\bcar(?:\s|-|glass|lux|pro\b|wash|service|line)|garage|ruitenservice|ruitschade|\bbanden|polish(?!op)/i;
const LEVERANCIER_SOORT = [
  [AUTO_NAAM, "Autokosten"],
  [/^(?!q1\b)(?!.*zonne).*energie(?!tech|groot|syst|install|advies|bouw)/i, "Energie-water"], // Q1 Energie = tankstation; geen zonne-energie/energietechniek
  [/reclame|beletter|vistaprint|sponsor/i, "Marketing-website"],
  [/accountan|administrat|boekhoud/i, "Boekhouder, accountant & administratie"],
  [/verzeker/i, "Verzekering: Zakelijk"],
];
export const naamVoorDienst = (tx) => String(tx?.counterparty || "").split(/\s+(?:via|by)\s+/i)[0];
export function leverancierSoortVan(tx) {
  const naam = naamVoorDienst(tx);
  return LEVERANCIER_SOORT.find(([re]) => re.test(naam))?.[1] || null;
}
// V4R3 — vereniging of club met een factuur vanaf de zakelijke rekening = sponsoring (Koenders: ruiters, AJK, stichting TT; 5 van 5).
export const CLUB_NAAM = /ruiters\b|rijvereniging|voetbal|(?:^|\s)v\.?v\.?\s|sportclub|sportvereniging|tennisclub|tennisvereniging|hockeyclub|korfbal|harmonie\s|fanfare|schutterij|carnaval|\bajk\b|stichting tt\b|\bkermis/i;
export function sponsoringVan(tx) {
  return CLUB_NAAM.test(naamVoorDienst(tx)) && FACTUUR_BETALING.test(`${tx.description || ""} ${tx.fullDescription || ""}`);
}
// V4R3 — verzekering op de zakelijke rekening: voorstel Verzekering: Zakelijk, als vraag (confidence.js). Zorg, leven, uitvaart,
// overlijdensrisico en reis blijven Verzekeringen (privé). Koenders: NH 1816 Combipolis en ANWB (32 van 33); Houtman 14 beter.
export const PRIVE_VERZEKERING_NAAM = /zorg|\bvgz\b|zilveren kruis|\bcz\b|menzis|\bdsw\b|onvz|ditzo|zekur|leven|uitvaart|\bdela\b|monuta|yarden|overlijden|\borv\b|independer|your benefits|reisverzeker|\bohra\b|\buniv[eé]\b/i;
export function verzekeringZakelijkVoorstel(tx, category, accountType) {
  return category === "Verzekeringen" && accountType === "Zakelijk" && Number(tx.amount) < 0 && !getCategorieProfiel()
    && !PRIVE_VERZEKERING_NAAM.test(`${tx.counterparty || ""} ${tx.description || ""} ${tx.fullDescription || ""}`);
}
// V4R3 — Microsoft vanaf de zakelijke rekening: voorstel Software & Online diensten (geel, de categorie heeft bewust geen zoekwoorden).
export const SOFTWARE_NAAM = /\bmicrosoft\b/i;
// beide-V16R3 — horeca, tabak, kiosk in de naam van de tegenpartij bij een pinbetaling.
// beide-V16R4 — niet meer Privé opnames maar de soort uitgave (wens Boska 5-11): horeca → vrije tijd/uit eten, tabak/snoep/bakker → boodschappen.
export const HORECA_TABAK = /caf[eé]\b|restaurant|eethuis|lunch|tave?erne|cafetaria|bistro|brasserie|eetcaf|lunchroom|pizz|burger|kebab|d[oö]ner|shoarma|snack|friet|frituur|grill\b|sushi|ijssalon|\bbar\b|\bpub\b|kiosk|quiosk|koffie|coffee|\bthee\b|theehuis|bakker|patisserie|tabak|sigaren|sigaret|snoep|tabac/i;
const BOODSCHAPPEN_PIN = /kiosk|quiosk|bakker|patisserie|tabak|sigaren|sigaret|snoep|tabac/i;
// huishoudboekje-V6R4 — ook Rabobank: "Betaalautomaat 12:30 pasnr. 015" (Koenders 6-11). Een Rabo-iDEAL ("x9400 pasnr.001") is geen pinbetaling.
export const PINBETALING = /pasvolgnr|\bpas: ?\d|\bterm:|\bbetaalautomaat \d{1,2}:\d{2}\b/i;
export function horecaPinVan(tx) {
  const naam = String(tx.counterparty || "").split(/\s+via\s+/i)[0];
  if (!PINBETALING.test(`${tx.description || ""} ${tx.fullDescription || ""}`) || !HORECA_TABAK.test(naam)) return null;
  return BOODSCHAPPEN_PIN.test(naam) ? "Boodschappen" : "Privé - vrijetijd-uitgaan-vakantie & uit eten";
}
// beide-V17R2 — betaalbedrijven die online casino's afhandelen (gezien in de testdossiers, altijd met een buitenlandse IBAN).
export const KANSSPEL_VERWERKER = /novatech solutions|revoapps|zephyrion link|verdewich partners|naudapay|privalgo|mersey services|goldwin ltd|letplay/i;
const KANSSPEL_VAN = new Set(["Overig", "Overboekingen aan personen", "Zakelijke inkoop non-voedingsmiddelen"]);
export function kansspelVerwerkerVan(tx) {
  const inTekst = /IBAN:?\s*([A-Z]{2}\d{2}[A-Z0-9]{8,30})/i.exec(`${tx.description || ""} ${tx.fullDescription || ""}`)?.[1];
  const iban = String(tx.counterpartyIban || inTekst || "").replace(/\s/g, "").toUpperCase();
  return KANSSPEL_VERWERKER.test(String(tx.counterparty || "")) && !!iban && !iban.startsWith("NL");
}
// beide-V16R0 — verhuurder herkennen aan de naam van de tegenpartij (vóór " via "). Netbeheer (Stedin, Enexis) is energie, geen huur.
export const VERHUURDER = /vastgoed|makelaar|onroerend ?goed|(?<!net)beheer\s*b\.?\s?v\b/i;
const VERHUUR_VAN = new Set(["Overig", "Overboekingen aan personen", "Zakelijke inkoop non-voedingsmiddelen"]);
export function verhuurderVan(tx) {
  return VERHUURDER.test(String(tx.counterparty || "").split(/\s+via\s+/i)[0]);
}
const PRIVE_VERZEKERING = new Set(["Verzekeringen", "Verzekering: Overig", "Verzekering: Wonen"]);
// beide-V11R7 — ook pakketten voor ondernemers (NN "Zekerheidspakket", vergelijking Koenders 30-10: € 6.300–8.700 per jaar als privé).
const ZAKELIJKE_VERZEKERING = /\bmkb\b|zakelijke? ?verzekering|bedrijfs ?verzekering|ondernemers ?(verzekering|pakket)|zekerheidspakket|bedrijfsaansprakelijk|\bavb\b|bedrijfsschade|inventarisverzekering|bedrijfsinventaris/i;
// beide-V17R5 — soort belasting uit het betalingskenmerk van de Belastingdienst (16 cijfers; specificatie "Betalingskenmerk bepalen"
// 1.5 van de Belastingdienst). Positie 2-9 = BSN/RSIN, positie 10-11 = middel. Loonheffingen en omzetbelasting: positie 10 = middel
// (0 naheffing LB, 1 aangifte OB, 5 naheffing OB, 6 aangifte LB), positie 11 = laatste cijfer van het jaar. Anders: 70/71/73
// inkomstenbelasting (voorlopige aanslag IB/Zvw), 75 Zvw, 23-28 toeslagen, 76/78 houderschapsbelasting (motorrijtuigen).
// Ook "kenteken + periode … t/m …" is motorrijtuigenbelasting. Wens Boska 6-11 (trefkans voorbij 75%).
export function belastingSoortUitKenmerk(tx) {
  // V4R5 — ook het losse betalingskenmerk (Rabobank-kolom e.d., V4R4); Boska 23-12 "Ja".
  const tekst = `${tx.description || ""} ${tx.fullDescription || ""} ${schoonKenmerk(tx.kenmerk)}`;
  if (/\b[A-Z0-9]{1,3}-[A-Z0-9]{1,3}-[A-Z0-9]{1,3}\b\s+\d{2}-\d{2}-\d{4}\s+t\/m\b/i.test(tekst)) return "Belastingen: MRB";
  // V5R1 — Koenders v15 (Boska 24-12): "6-VLN-96 LET OP, NIEUW TARIEF 16-02-2021 t/m …" en "RESTSCHULD … tm …" zijn ook MRB,
  // net als "TERUGGAAF NR. … MOTORRYTUIGENB.22"; teruggaven IB en Zvw: "IB/PVV 2020" en "BIJDRAGE ZVW 2020".
  if (/\b(?=[A-Z0-9-]*[A-Z])(?=[A-Z0-9-]*\d)[A-Z0-9]{1,3}-[A-Z0-9]{1,3}-[A-Z0-9]{1,3}\b\s+(?:LET OP,? NIEUW TARIEF|RESTSCHULD)\s*\d{2}-\d{2}-\d{4}\s*(?:t\/m|tm)\b/i.test(tekst)) return "Belastingen: MRB";
  if (/MOTORR[IY]{1,2}TUIGENB/i.test(tekst) && /belastingdienst|teruggaaf|teveelbet/i.test(`${tekst} ${tx.counterparty || ""}`)) return "Belastingen: MRB";
  if (/\bIB\/PVV\s+20\d{2}\b/i.test(tekst)) return "Belastingen: IH";
  if (/\bBIJDRAGE\s+ZVW\s+20\d{2}\b/i.test(tekst)) return "Belastingen: ZVW";
  // nieuw-V7R4 — "TERUGGAAF NR. … OB.2EKWART25": btw-teruggaaf (analyse Dakhlaoui v23, Boska 17-11)
  if (/teruggaaf/i.test(tekst) && /\bOB\.|\bOB\s+\d|omzetbelasting/i.test(tekst)) return "Belastingen: OB";
  const m = /(?<![\d])(\d{4})[ .]?(\d{4})[ .]?(\d{4})[ .]?(\d{4})(?![\d])/.exec(tekst);
  if (!m) return null;
  const k = m.slice(1).join("");
  const p10 = k[9], p11 = k[10], twee = k.slice(9, 11);
  const jaarTx = tx.date instanceof Date ? tx.date.getFullYear() : Number(String(tx.month || "").slice(0, 4));
  // Ouder jaar: het cijfer van het aanslagjaar is niet dat van het jaar van betalen (alleen het laatste cijfer staat in het kenmerk).
  const voorgaand = () => { const v = ((jaarTx % 10) - Number(p11) + 10) % 10; return !!jaarTx && v !== 0; };
  if (p10 === "1") return "Belastingen: OB";
  if (p10 === "5") return voorgaand() ? "Belastingen: Naheffingen OB voorgaande jaren" : "Belastingen: OB";
  if (p10 === "6") return "Belastingen: LH";
  if (p10 === "0") return voorgaand() ? "Belastingen: Naheffingen LH voorgaande jaren" : "Belastingen: LH";
  if (twee === "70" || twee === "71" || twee === "73") return "Belastingen: IH";
  if (twee === "75") return "Belastingen: ZVW";
  if (/^2[3-8]$/.test(twee)) return "Toeslagen";
  if (twee === "76" || twee === "78") return "Belastingen: MRB";
  return null;
}

// V4R5 — jaar en periode uit het kenmerk (specificatie "Betalingskenmerk bepalen" 1.5): OB/LH positie 11 = laatste cijfer jaar,
// 14-15 = tijdvak (01-12 maand, 21/24/27/30 = kwartaal 1-4; gemeten op de testdossiers 21 van 21 bij de btw-aangifte);
// aanslagen 70-75: positie 12 = laatste cijfer jaar. Het jaar is het laatste jaar met dat cijfer, niet na het jaar van betalen.
const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const KWARTAAL = { 21: "1e kwartaal", 24: "2e kwartaal", 27: "3e kwartaal", 30: "4e kwartaal" };
export function belastingKenmerkInfo(tx) {
  const soort = belastingSoortUitKenmerk(tx);
  if (!soort) return null;
  const tekst = `${tx.description || ""} ${tx.fullDescription || ""} ${schoonKenmerk(tx.kenmerk)}`;
  const m = /(?<![\d])(\d{4})[ .]?(\d{4})[ .]?(\d{4})[ .]?(\d{4})(?![\d])/.exec(tekst);
  const jaarTx = tx.date instanceof Date ? tx.date.getFullYear() : Number(String(tx.month || "").slice(0, 4));
  const jaarUit = (c) => { if (!jaarTx || !/\d/.test(c || "")) return null; let y = jaarTx + 1; while (y % 10 !== Number(c)) y--; return y; }; // V4R7 — ook vooruitbetaald (voorlopige aanslag volgend jaar)
  if (!m) return { soort, jaar: null, periode: "", vanKenmerk: false };
  const k = m.slice(1).join("");
  const p10 = k[9];
  if ("0156".includes(p10)) {
    const tv = Number(k.slice(13, 15));
    const periode = KWARTAAL[tv] || (tv >= 1 && tv <= 12 ? MAANDEN[tv - 1] : "");
    return { soort, jaar: jaarUit(k[10]), periode, vanKenmerk: true, code: p10 };
  }
  const twee = k.slice(9, 11);
  if (/^7[0135]$/.test(twee)) return { soort, jaar: jaarUit(k[11]), periode: "", vanKenmerk: true, code: twee };
  return { soort, jaar: null, periode: "", vanKenmerk: true, code: twee };
}
export const BELASTINGDIENST_IBAN = /NL86INGB0002445588|NL36INGB0003445588|NL04RABO0200112244|NL89INGB0000004820/;
const isBelastingdienst = (tx) => /belastingdienst/i.test(String(tx.counterparty || "")) || BELASTINGDIENST_IBAN.test(String(tx.counterpartyIban || "").replace(/\s+/g, "").toUpperCase());
// V4R5 — Boska 23-12 ("Ja"): heb je één keuze gemaakt voor de hele Belastingdienst (tegenpartij), dan stelt de app per boeking de
// soort uit het betalingskenmerk voor, op "nakijken". Een keuze per boeking blijft altijd staan. Alleen bij een belastingsoort of Overig
// als eerdere keuze; motorrijtuigenbelasting alleen via kenteken + periode (code 76/78 klopte niet altijd: JvS).
const VOORSTEL_OVER = (c) => c === "Overig" || /^Belastingen: /.test(c || "") || c === "Toeslagen";
export function belastingKenmerkVoorstel(tx, overridesByCounterparty = {}, overridesByRow = {}, accountType = tx.type) {
  if (!tx || overridesByRow?.[tx.id] || getCategorieProfiel() || !isBelastingdienst(tx)) return null;
  const sl = overrideSleutel(tx, overridesByCounterparty, accountType);
  const eerder = sl && keuzeVoorRekening(overridesByCounterparty[sl], accountType)?.category;
  if (!eerder || !VOORSTEL_OVER(eerder)) return null;
  const info = belastingKenmerkInfo(tx);
  if (!info?.soort || info.soort === eerder) return null;
  if (info.soort === "Belastingen: MRB" && /^7[68]$/.test(info.code || "")) return null;
  if (info.soort === "Toeslagen" && Number(tx.amount) < 0 && accountType === "Zakelijk") return null;
  return { ...info, eerder };
}

export function resolveClassification(tx, ...rest) {
  const uitkomst = resolveClassificationZonderTarief(tx, ...rest);
  // nieuw-V3R7 — horeca: inkoop van eten tegen 9% (branche.js). Niet bij een keuze per boeking of in een privédossier.
  if (uitkomst && !(rest[5] || {})[tx.id] && !getCategorieProfiel() && inkoopEten(tx, uitkomst.category, rest[3])) return { ...uitkomst, category: INKOOP_ETEN };
  return uitkomst;
}

function resolveClassificationZonderTarief(tx, ...rest) {
  const uitkomst = resolveClassificationBasis(tx, ...rest);
  const overridesByRow = rest[5] || {};
  if (!uitkomst || overridesByRow[tx.id]) return uitkomst;
  const eigenKeuze = !!overrideSleutel(tx, rest[4] || {}, rest[3]);
  // beide-V10R6 — herkende OV-reizen standaard privé (wens Boska 28-10); zakelijk alleen als iemand zelf "Reiskosten (OV)" kiest.
  if (!eigenKeuze && uitkomst.category === "Reiskosten (OV)") return { ...uitkomst, category: "Privé - openbaar vervoer" };
  // beide-V16R5 — vliegtickets net zo: standaard privé, zakelijk alleen als iemand zelf "Reiskosten (vliegtickets)" kiest.
  if (!eigenKeuze && uitkomst.category === "Reiskosten (vliegtickets)") return { ...uitkomst, category: "Privé - vliegtickets" };
  // beide-V10R6 — KPN/Vodafone/Odido leveren mobiel én internet/tv: de omschrijving beslist.
  if (!eigenKeuze && uitkomst.category === "Belastingen: overig" && !getCategorieProfiel()) {
    const soort = belastingSoortUitKenmerk(tx);
    if (soort) return { ...uitkomst, category: soort };
  }
  const kv = eigenKeuze && belastingKenmerkVoorstel(tx, rest[4] || {}, overridesByRow, rest[3]);
  if (kv) return { ...uitkomst, category: kv.soort };
  const naar = !eigenKeuze && TELECOM_SOORT[uitkomst.category]?.[telecomSoort(tx)];
  if (naar) return { ...uitkomst, category: naar };
  // beide-V16R0 — een verhuurder (vastgoed, makelaar, "beheer b.v.", onroerend goed) vanaf de zakelijke rekening is huur, ook met
  // factuurnummer of bedrijfsnaam (trefkans-onderzoek 5-11: SWF Invest/Gagelhof beheer, BM Vastgoedbeheer, Makelaarskantoor Van der Meeren).
  if (!eigenKeuze && VERHUUR_VAN.has(uitkomst.category) && rest[3] === "Zakelijk" && Number(tx.amount) < 0 && !getCategorieProfiel() && verhuurderVan(tx)) {
    return { ...uitkomst, category: "Huur", type: "Zakelijk" };
  }
  // beide-V16R3 — onbekende pinbetaling bij horeca, tabak of kiosk vanaf de zakelijke rekening is privé (testdossiers: 68 van 73 keer).
  // beide-V16R4 — met de soort uitgave (horeca → vrije tijd/uit eten, tabak/snoep → boodschappen). Op "nakijken"; een zakelijke lunch kies je zelf.
  //   Ook op de privérekening (dan zonder profiel = zakelijk dossier met privérekening).
  // beide-V17R2 — betaalbedrijven van online casino's (buitenlandse IBAN): Persoonlijk & vertrouwelijk, op "nakijken" (voorstel trefkans 6-11).
  if (!eigenKeuze && KANSSPEL_VAN.has(uitkomst.category) && Number(tx.amount) < 0 && !getCategorieProfiel() && kansspelVerwerkerVan(tx)) {
    return { ...uitkomst, category: "Persoonlijk & vertrouwelijk" };
  }
  // beide-V17R2 — "boodschappen" in de omschrijving van een overboeking aan een persoon (betaalverzoek, partner): Boodschappen.
  if (!eigenKeuze && ONBEKEND_UIT.has(uitkomst.category) && Number(tx.amount) < 0 && !getCategorieProfiel() && /\bboodschappen\b/i.test(`${tx.description || ""} ${tx.fullDescription || ""}`)) {
    return { ...uitkomst, category: "Boodschappen" };
  }
  // beide-V17R7 — soort bedrijf (wizard): horeca koopt in bij groothandel en speciaalzaken voor eten.
  const branche = !eigenKeuze && !getCategorieProfiel() && brancheCategorie(tx, uitkomst.category, rest[3]);
  if (branche) return { ...uitkomst, category: branche, type: "Zakelijk" };
  if (!eigenKeuze && !getCategorieProfiel() && bouwmarktNietZakelijk(tx, uitkomst.category, rest[3])) return { ...uitkomst, category: "Winkels divers" };
  // beide-V17R6 — pinbetaling op een NS-station ("NSBest 203 BEST NLD", "NS Eindhv Bkln 202"): openbaar vervoer, standaard privé (besluit 28-10).
  if (!eigenKeuze && ONBEKEND_UIT.has(uitkomst.category) && Number(tx.amount) < 0 && /^NS ?[A-Z][a-z]/.test(String(tx.counterparty || "")) && PINBETALING.test(`${tx.description || ""} ${tx.fullDescription || ""}`)) {
    return { ...uitkomst, category: "Privé - openbaar vervoer" };
  }
  const horeca = !eigenKeuze && ONBEKEND_UIT.has(uitkomst.category) && Number(tx.amount) < 0 && !getCategorieProfiel() && horecaPinVan(tx);
  if (horeca) return { ...uitkomst, category: horeca };
  // nieuw-V2R1 — gedeelde namenlijst (gedeeldeNamen.js): wat andere gebruikers voor deze bedrijfsnaam kozen. Zeker = overnemen,
  // anders een voorstel op "nakijken" (useClassified zet het label). Gaat vóór de schattingen op factuurnummer en bedrijfsnaam.
  // nieuw-V4R6 — ook bij een gok zonder zoekwoord (Winkels divers bij een losse pinbetaling, buitenlandse pinbetaling).
  if (!eigenKeuze && (ONBEKEND_UIT.has(uitkomst.category) || uitkomst.gok)) {
    const regels = rest[0] || [];
    const g = gedeeldeKeuze(tx, rest[3], (c) => c in CATEGORY_COLOR || regels.some((r) => r?.name === c));
    if (g) return { ...uitkomst, category: g.categorie, gedeeld: g };
  }
  // huishoudboekje-V6R5 — ook vanaf de privérekening als in de wizard "zakelijke rekeningen ook vanaf privé" is gekozen (branche.js).
  const zakelijkeKant = rest[3] === "Zakelijk" || getZakelijkVanPrive();
  if (!eigenKeuze && ONBEKEND_UIT.has(uitkomst.category) && zakelijkeKant && Number(tx.amount) < 0 && !getCategorieProfiel() && sponsoringVan(tx)) {
    return { ...uitkomst, category: "Marketing-website", type: "Zakelijk" };
  }
  if (!eigenKeuze && ONBEKEND_UIT.has(uitkomst.category) && rest[3] === "Zakelijk" && Number(tx.amount) < 0 && Number(tx.amount) > -450 && !getCategorieProfiel() && SOFTWARE_NAAM.test(naamVoorDienst(tx))) {
    return { ...uitkomst, category: "Software & Online diensten", type: "Zakelijk" };
  }
  if (!eigenKeuze && ONBEKEND_UIT.has(uitkomst.category) && zakelijkeKant && Number(tx.amount) < 0 && !getCategorieProfiel()
    && FACTUUR_BETALING.test(`${tx.description || ""} ${tx.fullDescription || ""}`)) {
    return { ...uitkomst, category: leverancierSoortVan(tx) || "Zakelijke inkoop non-voedingsmiddelen", type: "Zakelijk" };
  }
  if (!eigenKeuze && ONBEKEND_UIT.has(uitkomst.category) && zakelijkeKant && Number(tx.amount) < 0 && !getCategorieProfiel() && bedrijfsnaamVan(tx, rest[7])) {
    return { ...uitkomst, category: leverancierSoortVan(tx) || "Zakelijke inkoop non-voedingsmiddelen", type: "Zakelijk" };
  }
  // beide-V10R4 — een verzekeraar (bijv. Centraal Beheer) is niet altijd zakelijk; staat in de omschrijving dat het een zakelijke
  // verzekering is ("MKB", "zakelijke verzekering", "bedrijfsverzekering"), dan Verzekering: Zakelijk (vergelijking R. Meijer, Boska 28-10).
  if (PRIVE_VERZEKERING.has(uitkomst.category) && !getCategorieProfiel() && ZAKELIJKE_VERZEKERING.test(tx.description || "")) {
    return { ...uitkomst, category: "Verzekering: Zakelijk" };
  }
  if (!eigenKeuze && verzekeringZakelijkVoorstel(tx, uitkomst.category, rest[3]) && !/auto ?verzekering/i.test(`${tx.description || ""} ${tx.counterparty || ""}`)) {
    return { ...uitkomst, category: "Verzekering: Zakelijk", type: "Zakelijk" };
  }
  if (!AUTOVERZ_NAAR_AUTO.has(uitkomst.category)) return uitkomst;
  return /auto ?verzekering/i.test(`${tx.description || ""} ${tx.counterparty || ""}`) ? { ...uitkomst, category: "Verzekering: Auto" } : uitkomst;
}

// beide-V8R3 — onder welke sleutel in overridesByCounterparty staat de keuze die voor deze boeking geldt? Zelfde volgorde als
// resolveClassification: eerst IBAN, dan naam, dan de oorspronkelijke naam. Voor "Mijn antwoorden": een keuze in Eenvoudig
// staat vaak op naam, terwijl de boeking ook een IBAN heeft; tellen op alleen de IBAN-sleutel gaf "0 boekingen".
// beide-V11R3 — accountType (of tx.type van een ingedeelde boeking): een gesplitste keuze telt alleen voor de rekening waarvoor iets is gekozen.
export function overrideSleutel(tx, overridesByCounterparty = {}, accountType = tx.type) {
  const geldt = (k) => k && keuzeVoorRekening(overridesByCounterparty[k], accountType);
  const ik = ibanKey(tx.counterpartyIban, tx.amount);
  if (geldt(ik)) return ik;
  const key = counterpartyKey(tx.counterparty || tx.description, tx.amount);
  if (geldt(key)) return key;
  const variant = key && !overridesByCounterparty[key] && betaaldienstVariant(key, overridesByCounterparty); // V4R3
  if (geldt(variant)) return variant;
  const org = origineelSleutel(tx);
  return geldt(org) ? org : "";
}
// V4R3 — de sleutel van de oorspronkelijke naam (vóór "<naam> via <dienst>"), behalve bij geld dat binnenkomt via alleen een
// Rabo-betaalverzoek-naam (besluit 23-12 alleen Rabo; Tikkie/ING blijven zoals huishoudboekje-V6R6): die keuze gold voor iedereen die zo betaalde (Koenders: klantbetalingen op privé).
export function origineelSleutel(tx) {
  if (!tx.counterpartyOrigineel) return "";
  if (Number(tx.amount) > 0 && dienstVanNaam(tx.counterpartyOrigineel) === "Rabo Betaalverzoek" && tx.counterparty !== tx.counterpartyOrigineel) return "";
  return counterpartyKey(tx.counterpartyOrigineel, tx.amount);
}

// beide-V11R3 — onder welke sleutel staat (of komt) de keuze voor deze tegenpartij, ook als er nog niets is gekozen.
export function sleutelVoorTegenpartij(tx, overridesByCounterparty = {}) {
  const ik = ibanKey(tx.counterpartyIban, tx.amount);
  if (ik && overridesByCounterparty[ik]) return ik;
  const key = counterpartyKey(tx.counterparty || tx.description, tx.amount);
  if (key && overridesByCounterparty[key]) return key;
  const variant = key && betaaldienstVariant(key, overridesByCounterparty); // V4R3 — zelfde winkel, andere schrijfwijze van de dienst
  if (variant) return variant;
  const org = origineelSleutel(tx);
  return org && overridesByCounterparty[org] ? org : key;
}

// V7R6 / beide-V3R0, per boeking € 300 sinds V7R7 / beide-V3R1 — een herkende naam met een bedrag dat er niet bij past,
// gaat naar "Overig" om na te kijken: meer dan € 300 in één keer past niet in een tank.
const MAX_BEDRAG = { Brandstof: 300 };
const TANKPAS = /travelcard|multi ?tank ?card|\bdkv\b/i;
function nietAannemelijk(tx, uitkomst, accountType) {
  // huishoudboekje-V6R4 — een pinbetaling is nooit een lening ("CCV*Floryn Grand Cafe UDEN" ving het trefwoord van geldverstrekker Floryn).
  if ((uitkomst?.category === "Leningen" || uitkomst?.category === "Leningen (privé)") && PINBETALING.test(`${tx.description || ""} ${tx.fullDescription || ""}`)) return { ...uitkomst, category: "Overig" };
  // V4R3 — een tankpas (TRAVELCARD, Multi Tank Card, DKV) rekent een hele maand af: geen grens per boeking (Koenders 4×).
  if (uitkomst?.category === "Brandstof" && TANKPAS.test(`${tx.counterparty || ""} ${tx.description || ""}`)) return uitkomst;
  const max = MAX_BEDRAG[uitkomst?.category];
  return max && Math.abs(Number(tx.amount) || 0) > max ? { ...uitkomst, category: "Overig" } : uitkomst;
}
