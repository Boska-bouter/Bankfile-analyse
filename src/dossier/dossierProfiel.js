import { getLeaseSegments } from "../tax/financialLease.js";
import { heeftKorPeriode, korPeriodeTekst } from "../tax/korPeriode.js";
import { huishoudenRegels } from "../modus/prive/huishouden.js";
// Dossierprofiel: een compacte, leesbare samenvatting van wat het dossier "weet" uit de wizard en
// de instellingen — zodat de gebruiker in één oogopslag kan nagaan of het klopt. Puur lezen: er
// wordt niets gewijzigd of berekend dat de cijfers raakt.
const SOORT_AUTO = { koop: "gekocht", operational: "operationele lease", financial: "financiële lease" };

// "2020, 2021, 2022" → "2020–2022" waar jaren opeenvolgend zijn.
export function jarenBereik(jaren) {
  const l = [...new Set((jaren || []).map(Number).filter(Number.isFinite))].sort((a, b) => a - b);
  if (l.length === 0) return "";
  const delen = [];
  let start = l[0], vorig = l[0];
  for (const j of [...l.slice(1), null]) {
    if (j !== null && j === vorig + 1) { vorig = j; continue; }
    delen.push(start === vorig ? `${start}` : vorig === start + 1 ? `${start}, ${vorig}` : `${start}–${vorig}`);
    start = j; vorig = j;
  }
  return delen.join(", ");
}

const lijstNamen = (l) => (Array.isArray(l) ? l.map((x) => x?.naam).filter(Boolean) : []);

export function bouwDossierProfiel(p) {
  const {
    parsedFiles = [], accountTypeByFile = {}, years = [], rechtsvorm, heeftHolding, korRegeling, btwVerlegd,
    kwartaalStatus = {}, autoWizardStatus, verwachteLease, verwachteLeaseOverig, verwachteLening, verwachteAOV,
    heeftVoorraad, zelfstandigenaftrekStatus = {}, startersaftrekStatus = {}, eigenNamen, eigenRekeningenExtra,
    zakelijkeSpaarRekening, autoStatus, leaseSummary = [], leaseMerges = [], confirmedLeaseTypeKeys = [], leaseDetails = {}, modus, priveAntwoorden = null,
  } = p;
  // beide-V1R2 — welke blokken er zijn, volgt uit het profiel van het dossier (zonder profiel: zakelijk, zoals altijd).
  const aan = (k) => (modus?.onderdelen ? !!modus.onderdelen[k] : !['budget', 'eigenWoning', 'box3', 'partner'].includes(k));
  const isBV = rechtsvorm === "bv";
  const blokken = [];

  // Huishouden (privé): in fase 4 komen partner, woning en inkomstenbronnen uit de wizard erbij.
  if (aan("partner")) {
    const huishouden = ["Privédossier (eigen huishouden)"];
    if (years.length > 0) huishouden.push(`Jaren in dossier: ${jarenBereik(years)}`);
    if (eigenNamen?.ondernemer) huishouden.push(`Rekeninghouder: ${eigenNamen.ondernemer}`);
    if (eigenNamen?.partner) huishouden.push(`Partner: ${eigenNamen.partner}`);
    if (priveAntwoorden) huishouden.push(...huishoudenRegels(priveAntwoorden)); // beide-V1R8
    blokken.push({ titel: "Huishouden", regels: huishouden });
  }

  // Onderneming
  const onderneming = [];
  if (rechtsvorm) onderneming.push(isBV ? `BV${heeftHolding ? " met holding" : ""}` : "Eenmanszaak / zzp");
  else onderneming.push("Rechtsvorm: nog niet opgegeven");
  if (years.length > 0) onderneming.push(`Jaren in dossier: ${jarenBereik(years)}`);
  const naam = eigenNamen?.ondernemer;
  if (naam) onderneming.push(`Rekeninghouder: ${naam}${eigenNamen?.partner ? ` (partner: ${eigenNamen.partner})` : ""}`);
  if (aan("omzet")) blokken.push({ titel: "Onderneming", regels: onderneming });

  // Rekeningen
  const types = Object.values(accountTypeByFile);
  const nZak = types.filter((t) => t === "Zakelijk").length;
  const nPriv = types.filter((t) => t === "Prive").length;
  const rekeningen = [];
  if (parsedFiles.length > 0) rekeningen.push(`${parsedFiles.length} bankbestand${parsedFiles.length === 1 ? "" : "en"} geladen${aan("omzet") ? ` (${nZak} zakelijk, ${nPriv} privé)` : ""}`);
  const extra = Array.isArray(eigenRekeningenExtra) ? eigenRekeningenExtra : null;
  if (extra) rekeningen.push(extra.length > 0 ? `${extra.length} andere eigen rekening${extra.length === 1 ? "" : "en"} niet geladen` : "Geen andere eigen rekeningen");
  if (aan("omzet") && zakelijkeSpaarRekening?.status === "ja") rekeningen.push(`Zakelijke spaarrekening${zakelijkeSpaarRekening.naam ? `: ${zakelijkeSpaarRekening.naam}` : ""}`);
  if (zakelijkeSpaarRekening?.priveStatus === "ja") rekeningen.push(`Privé-spaarrekening${zakelijkeSpaarRekening.priveNaam ? `: ${zakelijkeSpaarRekening.priveNaam}` : ""}`);
  if (rekeningen.length === 0) rekeningen.push("Nog geen bankbestanden geladen");
  blokken.push({ titel: "Rekeningen", regels: rekeningen });

  // BTW
  const btw = [];
  if (korRegeling === true) btw.push(heeftKorPeriode() ? `Kleineondernemersregeling (KOR): ${korPeriodeTekst()}` : "Kleineondernemersregeling (KOR), periode niet opgegeven (alle jaren)");
  else if (korRegeling === false) btw.push("Geen KOR — gewone BTW-plicht");
  else btw.push("KOR: nog niet opgegeven");
  if (korRegeling !== true || heeftKorPeriode()) {
    if (btwVerlegd === true) btw.push("BTW-verlegd op zakelijke inkomsten");
    else if (btwVerlegd === false) btw.push("Geen BTW-verlegd");
    const kw = Object.entries(kwartaalStatus).filter(([, s]) => s?.aangegeven);
    const kwJaren = [...new Set(kw.map(([k]) => k.split("-")[0]))];
    if (kw.length > 0) {
      const alleJaren = [...new Set([...kwJaren, ...years.map(String)])].map(Number).filter(Number.isFinite);
      const totaal = alleJaren.length ? (Math.max(...alleJaren) - Math.min(...alleJaren) + 1) * 4 : kw.length;
      btw.push(`${kw.length} van ${Math.max(totaal, kw.length)} kwartalen aangegeven`);
    }
  }
  if (aan("btw")) blokken.push({ titel: "BTW", regels: btw });

  // Auto, lease en lening
  const auto = [];
  if (autoWizardStatus?.status === "zaak") auto.push(`Auto op de zaak${autoWizardStatus.soort ? ` — ${SOORT_AUTO[autoWizardStatus.soort] || autoWizardStatus.soort}` : ""}`);
  else if (autoWizardStatus?.status === "prive") auto.push("Privéauto zakelijk gebruikt (kilometervergoeding)");
  else if (autoWizardStatus?.status === "geen") auto.push("Geen auto");
  else {
    // Wizard-antwoord ontbreekt (bijv. overgeslagen), maar per jaar is de auto wel ingesteld: toon dat.
    const perJaar = Object.entries(autoStatus || {}).filter(([, v]) => v === "prive" || v === "zaak" || v === "geen");
    const naam = { prive: "privéauto zakelijk gebruikt", zaak: "auto op de zaak", geen: "geen auto" };
    if (perJaar.length > 0) {
      const soorten = [...new Set(perJaar.map(([, v]) => v))];
      auto.push(`Auto: ${soorten.map((v) => `${naam[v]} (${jarenBereik(perJaar.filter(([, x]) => x === v).map(([j]) => j))})`).join("; ")}`);
    } else auto.push("Auto: nog niet opgegeven");
  }
  // release21V6 — een opgave zonder naam (naam: null) telt ook als opgegeven lease
  const lease = (verwachteLease || []).map((x) => x?.naam || "?"), leaseO = (verwachteLeaseOverig || []).map((x) => x?.naam || "?"), lening = lijstNamen(verwachteLening);
  // Kort en bondig: alleen WAT is aangegeven (geen namen/aliassen — die staan bij Controleren > Bedrijfsmiddelen).
  const leaseSoorten = [];
  const autoAlGenoemd = autoWizardStatus?.status === "zaak" && autoWizardStatus?.soort === "financial";
  if (!autoAlGenoemd && (lease.length || autoWizardStatus?.soort === "financial")) leaseSoorten.push("financiële autolease");
  if (leaseO.length) leaseSoorten.push("financiële machinelease");
  if (leaseSoorten.length) auto.push(`Lease: ${leaseSoorten.join(" en ")}`);
  else if (leaseSummary.length) auto.push(`Lease in bankdata: ${leaseSummary.length}`);
  const leaseHerkend = leaseSoorten.length > 0 || leaseSummary.length > 0 || autoAlGenoemd;
  const leaseBevestigd = confirmedLeaseTypeKeys.length > 0 || Object.keys(leaseDetails || {}).length > 0;
  if (leaseHerkend && !leaseBevestigd) auto.push("Leasegegevens nog te controleren");
  if (lening.length) auto.push(`Lening: ${lening.join(", ")}`);
  if (heeftVoorraad === true) auto.push("Voorraad aanwezig");
  if (aan("auto")) blokken.push({ titel: "Auto, lease en lening", regels: auto });

  // Persoonlijk (niet bij BV)
  if (!isBV && aan("ondernemersaftrek")) {
    const pers = [];
    const uren = Object.entries(zelfstandigenaftrekStatus);
    if (uren.length === 0) pers.push("Urencriterium: nog niet opgegeven");
    else {
      const ja = uren.filter(([, v]) => v === "ja").map(([j]) => j);
      const nee = uren.filter(([, v]) => v === "nee").map(([j]) => j);
      const onb = uren.filter(([, v]) => v === "onbekend").map(([j]) => j);
      if (ja.length === uren.length) pers.push("Urencriterium: ja (alle jaren)");
      else {
        if (ja.length) pers.push(`Urencriterium ja: ${jarenBereik(ja)}`);
        if (nee.length) pers.push(`Urencriterium nee: ${jarenBereik(nee)}`);
        if (onb.length) pers.push(`Urencriterium onbekend: ${jarenBereik(onb)}`);
      }
    }
    const st = Object.entries(startersaftrekStatus).filter(([, v]) => v === "ja").map(([j]) => j);
    pers.push(st.length ? `Startersaftrek: ${jarenBereik(st)}` : "Geen startersaftrek");
    if (verwachteAOV?.status === "ja") pers.push(`AOV: ja${verwachteAOV.naam ? ` (${verwachteAOV.naam})` : ""}`);
    else if (verwachteAOV?.status === "nee") pers.push("AOV: nee");
    blokken.push({ titel: "Persoonlijk", regels: pers });
  }
  return blokken;
}
