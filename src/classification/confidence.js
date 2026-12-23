// Confidence-scoring voor een classificatie. Dit
// VERVANGT classify.js niet: resolveClassification blijft de bron van waarheid voor de
// daadwerkelijke categorie. Deze module scoort achteraf hoe zeker die uitkomst is, zodat de UI
// (bijv. het importcontrole-scherm) kan tonen welke transacties extra aandacht verdienen.
//
// Score-niveaus, van hoog naar laag vertrouwen:
// - "override"  — een eerder door de gebruiker bevestigde tegenpartij- of rij-correctie
// - "keyword"    — een match op een specifieke categorieregel (DEFAULT_RULES-keyword), of een
//                  overboeking naar/van een eigen andere rekening die is herkend op IBAN (zie
//                  PRIVE_TRANSFER_CATEGORIES hieronder) — een IBAN-match op een door de gebruiker
//                  zelf bevestigde eigen rekening is minstens zo hard bewijs als een keyword-match,
//                  dus die twee delen bewust hetzelfde (hoogste automatische) vertrouwensniveau
// - "heuristic"  — een generieke regel zonder keyword-match (bijv. "looksLikePerson", of het
//                  automatisch toekennen van "Zakelijke inkomsten" puur op basis van rekeningtype)
// - "fallback"   — geen van bovenstaande matchte; de transactie is in "Overig" beland

import { counterpartyKey, ibanKey, ibansMatch, textHasKeyword, looksLikePerson, betaaldienstVariant } from "../utils/normalization.js";
import { GEEN_PARTIJ, looksLikeForeignCardPayment, passendeRegels, FACTUUR_BETALING, bedrijfsnaamVan, verhuurderVan, horecaPinVan, besteRegel, zonderBetaalmiddel, origineelSleutel, leverancierSoortVan, sponsoringVan, verzekeringZakelijkVoorstel, SOFTWARE_NAAM, naamVoorDienst, belastingKenmerkVoorstel } from "./classify.js";
import { displayCategory, keuzeLabel, SPLIT_CATEGORY_NAMES } from "./categories.js";
// nieuw-V3R7 — inkoop van eten tegen 9% is dezelfde soort boeking als Zakelijke inkoop non-voedingsmiddelen.
const INKOOP_CATEGORIEEN = new Set(["Zakelijke inkoop non-voedingsmiddelen", "Zakelijke inkoop voedingsmiddelen"]);
// Een eigen keuze "Zakelijke inkoop non-voedingsmiddelen" die de app bij horeca naar de 9%-categorie zet (classify.js), blijft een eigen keuze.
const zelfdeKeuze = (gekozen, uitkomst) => gekozen === uitkomst || (gekozen === "Zakelijke inkoop non-voedingsmiddelen" && uitkomst === "Zakelijke inkoop voedingsmiddelen");
import { getBranche, BOUWMARKT, HORECA_GROOTHANDEL, groenInkoop } from "./branche.js";

// Zelfde drietal categorieën als in classify.js (overboeking tussen zakelijk en privé). Een
// resolvedCategory die hierin voorkomt én waarvan de tegenrekening-IBAN overeenkomt met een eigen,
// elders geladen/opgegeven rekening (ongeacht of dát de zakelijke of de privé-kant is) is vrijwel
// zeker automatisch juist bepaald — dat is precies de IBAN-check uit autoClassify() in classify.js.
// Zonder deze check belandde zo'n transactie (voor het eerst gezien, dus nog geen eigen override)
// op "heuristic" en dus in de "nog te controleren"-lijst — bij het laden van een privérekening met
// veel onderlinge overboekingen ontstond zo een lange rij overbodige controlevragen over boekingen
// die feitelijk al via de andere rekening zijn vastgelegd/beoordeeld.
const PRIVE_TRANSFER_CATEGORIES = [
  "Privé opnames", "Terugboeking van privé", // zakelijke kant
  "Ontvangen van zakelijk", "Terugboeking naar zakelijk", // privé kant (v213)
  "Interne overboeking", // V56 — tussen twee eigen rekeningen van hetzelfde type
];
function isOwnAccountTransferMatch(tx, ownAccountsElsewhere) {
  if (!tx.counterpartyIban || !ownAccountsElsewhere || ownAccountsElsewhere.length === 0) return false;
  return ownAccountsElsewhere.some((o) => o.accountType && ibansMatch(tx.counterpartyIban, o.iban));
}

// Uitbetalingen van bestelplatforms en betaaldiensten zijn omzet (Takeaway, Deliveroo, Buckaroo, Worldline …).
const OMZET_PLATFORM = /deliveroo|takeaway|thuisbezorgd|uber ?eats|just ?eat|worldline|\bstripe\b|\bccv\b|sumup|mollie|adyen/i;
const LABEL_PERSOON = "Geld van een persoon: omzet, lening, verkoop onderneming of privé?";
const VERZEKER_CATEGORIEEN = new Set(["Verzekeringen", "Verzekering: Zakelijk", "Verzekering: Auto", "AOV (arbeidsongeschiktheidsverzekering)", "Verzekering: Zakelijk – bijgeschreven"]);
export const VERZEKERAAR = /verzeker|assuradeur|schadeverz|schade-?uitkering|nationale.nederlanden|allianz|interpolis|achmea|centraal beheer|klaverblad|\bohra\b|a\.s\.r|aegon|univ[eé]|fbto|inshared|ditzo|reaal|movir/;
export function scoreClassification(tx, rules, overridesByCounterparty, overridesByRow, resolvedCategory, ownAccountsElsewhere = [], businessKeywords = [], businessExpenseKeywords = []) {
  // Vergelijk ook de CATEGORIE van de override met de uiteindelijk gebruikte categorie: bij een
  // oude "Overig"-override die resolveClassification inmiddels zelf heeft "heropend" (zie
  // isStaleOverigForZakelijkSpaar in classify.js) wijkt resolvedCategory af van de opgeslagen
  // override — dan is dit dus geen echte, actuele handmatige bevestiging meer, en valt dit verder
  // terug op de heuristische score hieronder (die "Interne overboeking: zakelijk sparen" al apart
  // afvangt).
  const rowOverride = overridesByRow[tx.id];
  if (rowOverride && rowOverride.category === resolvedCategory) return { level: "override", label: "Handmatig bevestigd (deze transactie)" };
  // V4R5 — soort uit het betalingskenmerk, terwijl je eerder één keuze voor de hele Belastingdienst maakte: op nakijken.
  const kv = belastingKenmerkVoorstel(tx, overridesByCounterparty, overridesByRow, tx.accountType || tx.type);
  if (kv && kv.soort === resolvedCategory) {
    const wat = [kv.periode, kv.jaar].filter(Boolean).join(" ");
    return { level: "heuristic", kenmerkVoorstel: true, label: `Betalingskenmerk: ${displayCategory(kv.soort)}${wat ? ` (${wat})` : ""}. Je koos eerder ${displayCategory(kv.eerder)} voor alle betalingen aan de Belastingdienst. Klopt deze soort?` };
  }

  const ik = ibanKey(tx.counterpartyIban, tx.amount);
  const ibanOverride = ik && overridesByCounterparty[ik];
  if (ibanOverride && zelfdeKeuze(ibanOverride.category, resolvedCategory)) return { level: "override", label: "Handmatig bevestigd (IBAN)" };
  const key = counterpartyKey(tx.counterparty || tx.description, tx.amount);
  const keyOverride = key && overridesByCounterparty[key];
  if (keyOverride && zelfdeKeuze(keyOverride.category, resolvedCategory)) return { level: "override", label: "Handmatig bevestigd (tegenpartij)" };
  // huishoudboekje-V6R6 — een keuze op de oorspronkelijke naam (bijv. "ABN AMRO Bank NV" vóór "Latour via Tikkie") telt ook (zie classify.js).
  // V4R3 — zelfde winkel via een andere schrijfwijze van de betaaldienst; oude keuze op alleen "Rabo Betaalverzoek" telt niet voor geld binnen.
  const variant = key && !keyOverride && betaaldienstVariant(key, overridesByCounterparty);
  if (variant && zelfdeKeuze(overridesByCounterparty[variant].category, resolvedCategory)) return { level: "override", label: "Handmatig bevestigd (tegenpartij)" };
  const orgKey = origineelSleutel(tx);
  const orgOverride = orgKey && overridesByCounterparty[orgKey];
  if (orgOverride && zelfdeKeuze(orgOverride.category, resolvedCategory)) return { level: "override", label: "Handmatig bevestigd (tegenpartij)" };

  if (PRIVE_TRANSFER_CATEGORIES.includes(resolvedCategory) && isOwnAccountTransferMatch(tx, ownAccountsElsewhere)) {
    return { level: "keyword", label: "Automatisch herkend: overboeking naar/van eigen andere rekening (IBAN)" };
  }

  // V67 — een tegenpartij die je zelf als opdrachtgever/leverancier hebt opgegeven (wizard of eerdere
  // bevestiging) is door jou herkend: dat is een "keyword"-herkenning, geen schatting.
  if (tx.amount > 0 && /^Zakelijke inkomsten/.test(resolvedCategory)) {
    const t = ` ${tx.counterparty} ${tx.description} ${tx.fullDescription}`.toLowerCase();
    if ((businessKeywords || []).some((kw) => textHasKeyword(t, kw))) {
      return { level: "keyword", label: "Herkend: door jou opgegeven als opdrachtgever" };
    }
  }
  if (tx.amount < 0 && INKOOP_CATEGORIEEN.has(resolvedCategory)) {
    const t = ` ${tx.counterparty} ${tx.description} ${tx.fullDescription}`.toLowerCase();
    if ((businessExpenseKeywords || []).some((kw) => textHasKeyword(t, kw))) {
      return { level: "keyword", label: "Herkend: door jou opgegeven als leverancier" };
    }
  }

  // huishoudboekje-V7R2 — groot bedrag terug van een verzekeraar (ChatGPT-analyse 9-11, Boska "Ja"): een premieteruggave hoort bij de
  // verzekeringscategorie, een schade-uitkering niet. Vanaf € 500 laten we het de gebruiker beoordelen; de categorie blijft staan.
  if (Number(tx.amount) >= 500 && (VERZEKER_CATEGORIEEN.has(resolvedCategory)
    || (/^Zakelijke inkomsten|^Inkomsten$/.test(resolvedCategory) && VERZEKERAAR.test(` ${tx.counterparty} ${tx.description}`.toLowerCase())))) {
    return { level: "heuristic", label: "Groot bedrag terug van een verzekeraar: schade-uitkering of premieteruggave?" };
  }
  // nieuw-V1R5 — openbaar vervoer is standaard privé en dat is zeker genoeg (besluit Boska 9-11): geen open punt meer.
  // Zakelijk = achteraf zelf "Reiskosten (OV)" kiezen als de klant dat aangeeft.
  if (resolvedCategory === "Privé - openbaar vervoer") return { level: "keyword", label: "Openbaar vervoer: standaard privé (zakelijk? kies Reiskosten (OV))" };
  if (resolvedCategory === "Overig") return { level: "fallback", label: "Geen regel gevonden — controleren" };
  if (resolvedCategory === "Overboekingen aan personen") return { level: "heuristic", label: "Herkend als naam, niet als bekende categorie" };
  if (resolvedCategory === "Interne overboeking: zakelijk sparen") return { level: "keyword", label: "Herkend op tekst: overboeking naar/van eigen zakelijke spaarrekening" };
  if (resolvedCategory === "Interne overboeking") return { level: "heuristic", label: "Herkend als overboeking tussen eigen rekeningen" };
  if (resolvedCategory === "Interne overboeking: privé sparen") return { level: "keyword", label: "Herkend op tekst: overboeking naar/van eigen privé-spaarrekening" };

  const text = ` ${tx.counterparty} ${tx.description} ${tx.fullDescription}`.toLowerCase();
  const matchedRule = passendeRegels(rules, text)[0]; // nieuw-V1R8 — onthouden per tekst (snelheid)
  // nieuw-V1R9 — horeca: inkoop bij een groothandel is zeker (geen open punt), net als bij een opgegeven leverancier.
  if (INKOOP_CATEGORIEEN.has(resolvedCategory) && Number(tx.amount) < 0 && getBranche() === "horeca" && HORECA_GROOTHANDEL.test(String(tx.counterparty || ""))) {
    return { level: "keyword", label: "Groothandel: inkoop voor horeca" };
  }
  // nieuw-V6R5 — hovenier: inkoop bij kwekerij, verhuur, bestrating enz. is zeker.
  if (resolvedCategory === "Zakelijke inkoop non-voedingsmiddelen" && groenInkoop({ ...tx, amount: Number(tx.amount) }, tx.type || tx.accountType || "Zakelijk")) {
    return { level: "keyword", label: "Hovenier: inkoop (kwekerij, materiaal of verhuur)" };
  }
  // nieuw-V1R9 — bouwmarkt bij een bedrijf dat niet in de bouw zit: zakelijk of privé laat de app aan de gebruiker (branche.js).
  if (resolvedCategory === "Winkels divers" && Number(tx.amount) < 0 && getBranche() && getBranche() !== "bouw" && getBranche() !== "groen" && BOUWMARKT.test(String(tx.counterparty || ""))) {
    return { level: "heuristic", label: "Bouwmarkt: zakelijk of privé? (alleen bij een bouwbedrijf vanzelf zakelijk)" };
  }
  // nieuw-V1R9 — verzekeraar die zowel privé- als zakelijke polissen verkoopt (Nationale-Nederlanden, Achmea, Allianz …) op de zakelijke
  // rekening: de app zet hem op Verzekering: Zakelijk, maar dat moet de gebruiker bevestigen (melding Boska 10-11).
  // V4R3 — voorstel Verzekering: Zakelijk voor een verzekering vanaf de zakelijke rekening (classify.js): altijd een vraag.
  if (resolvedCategory === "Verzekering: Zakelijk" && Number(tx.amount) < 0
    && passendeRegels(rules, text).some((r) => r.name === "Verzekeringen") && !passendeRegels(rules, text).some((r) => r.name === "Verzekering: Zakelijk") && verzekeringZakelijkVoorstel(tx, "Verzekeringen", "Zakelijk")) {
    return { level: "heuristic", label: "Verzekering vanaf de zakelijke rekening: voorgesteld als zakelijk. Klopt dat, of is het privé?" };
  }
  if (matchedRule && matchedRule.name === "Verzekeringen" && resolvedCategory === "Verzekering: Zakelijk") {
    return { level: "heuristic", label: "Verzekeraar met privé- én zakelijke polissen: zakelijk of privé?" };
  }
  // V1R1 — melding Boska 7-12: geld dat binnenkomt en Zakelijke inkomsten is geworden, terwijl het zoekwoord bij een ANDERE categorie hoort
  // (Ben Khaled "Sendt fra Revolut" = Bankkosten, Zalando/Lidl-retour), is geen zekere omzet. Pinafrekening en platforms blijven zeker.
  if (matchedRule && Number(tx.amount) > 0 && /^Zakelijke inkomsten/.test(resolvedCategory) && !passendeRegels(rules, text).some((r) => /^Zakelijke inkomsten/.test(r.name))
    && matchedRule.name !== "Betaalautomaat kosten" && !GEEN_PARTIJ.test(text) && !OMZET_PLATFORM.test(text)) {
    return { level: "heuristic", label: looksLikePerson(tx.counterparty || "") ? LABEL_PERSOON : "Geld binnen: omzet, terugbetaling, lening of privé?" };
  }
  if (matchedRule) {
    // beide-V15R8 — passen twee categorieën even goed (zie besteRegel in classify.js), dan is het twijfel: controleren.
    const beste = besteRegel(rules, zonderBetaalmiddel(text), tx.type === "Zakelijk" || tx.type === "Prive" ? tx.type : null, tx);
    const vanDezeRegel = beste && (resolvedCategory === beste.rule.name || resolvedCategory === SPLIT_CATEGORY_NAMES[beste.rule.name]);
    if (beste?.twijfel && vanDezeRegel) {
      return { level: "heuristic", label: `Twijfel: ${keuzeLabel(beste.rule.name)} of ${keuzeLabel(beste.twijfel)}?`, twijfel: [beste.rule.name, beste.twijfel] };
    }
    return { level: "keyword", label: `Zoekwoord-match ("${matchedRule.name}")` };
  }
  // beide-V16R3 — onbekende horeca-/tabakspin vanaf zakelijk als Privé opnames (classify.js): een schatting, dus nakijken.
  if (!matchedRule && tx.amount < 0 && horecaPinVan(tx) === resolvedCategory) {
    return { level: "heuristic", label: "Geschat: pinbetaling bij horeca/tabak/bakker, waarschijnlijk privé" };
  }
  // beide-V16R0 — verhuurder vanaf zakelijk (zie VERHUURDER in classify.js): een schatting, dus nakijken.
  if (resolvedCategory === "Huur" && tx.amount < 0 && !matchedRule && verhuurderVan(tx)) {
    return { level: "heuristic", label: "Geschat: verhuurder (vastgoed/makelaar/beheer), waarschijnlijk huur" };
  }
  // V4R3 — sponsoring, software en leverancier met soort uit de naam (classify.js): schattingen, dus nakijken.
  if (!matchedRule && tx.amount < 0 && resolvedCategory === "Marketing-website" && sponsoringVan(tx)) {
    return { level: "heuristic", label: "Geschat: vereniging of club met factuur, waarschijnlijk sponsoring" };
  }
  if (!matchedRule && tx.amount < 0 && resolvedCategory === "Software & Online diensten" && SOFTWARE_NAAM.test(naamVoorDienst(tx))) {
    return { level: "heuristic", label: "Geschat: software-abonnement" };
  }
  if (!matchedRule && tx.amount < 0 && leverancierSoortVan(tx) === resolvedCategory) {
    return { level: "heuristic", label: `Geschat: leverancier, soort uit de naam (${resolvedCategory})`, soortUitNaam: true };
  }
  // beide-V10R7 — betaling met factuurnummer vanaf zakelijk (zie FACTUUR_BETALING in classify.js): een schatting, dus nakijken.
  if (INKOOP_CATEGORIEEN.has(resolvedCategory) && tx.amount < 0 && FACTUUR_BETALING.test(`${tx.description || ""} ${tx.fullDescription || ""}`)) {
    return { level: "heuristic", label: "Geschat: betaling met factuurnummer, waarschijnlijk leverancier" };
  }
  // beide-V11R6 — bedrijfsnaam vanaf zakelijk (zie BEDRIJFSNAAM in classify.js).
  if (INKOOP_CATEGORIEEN.has(resolvedCategory) && tx.amount < 0 && bedrijfsnaamVan(tx)) {
    return { level: "heuristic", label: "Geschat: bedrijfsnaam, waarschijnlijk leverancier" };
  }

  // De twee "laatste redmiddel"-gokken uit autoClassify() (zie classify.js) — geen enkel zoekwoord
  // matchte (anders had de check hierboven al gematched), dus dit is puur een structurele schatting
  // (buitenlandse pinbetaling / kaartbetaling zonder tegenrekening-IBAN), geen inhoudelijke
  // herkenning. Bewust op "heuristic" (net als "Overboekingen aan personen"), zodat dit zichtbaar in
  // de "nog te controleren"-lijst blijft staan.
  if (resolvedCategory === "Privé - vrijetijd-uitgaan-vakantie & uit eten" && looksLikeForeignCardPayment(tx)) {
    return { level: "heuristic", label: "Geschat: buitenlandse pinbetaling, waarschijnlijk vakantie/uitje" };
  }
  if (resolvedCategory === "Winkels divers" && !tx.counterpartyIban) {
    return { level: "heuristic", label: "Geschat: losse pinbetaling zonder herkend zoekwoord" };
  }

  if (Number(tx.amount) > 0 && /^Zakelijke inkomsten/.test(resolvedCategory) && looksLikePerson(tx.counterparty || "")) {
    return { level: "heuristic", label: LABEL_PERSOON };
  }
  return { level: "heuristic", label: "Automatisch bepaald (geen specifiek zoekwoord)" };
}
