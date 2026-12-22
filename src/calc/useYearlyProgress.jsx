// Uit App.jsx gehaald (opsplitsing). Zelfde berekening, alle invoer komt binnen via `p`.
import { heeftKorPeriode, korHeelJaar, korInKwartaal } from "../tax/korPeriode.js";
import { useMemo } from "react";
import { activaBtwSleutel } from "../tax/activaBtw.js";
import { classifyContinuityGap } from "../importers/transactions.js";
import { computeChecklistLikeDataForYear } from "../tax/checklist.js";
import { computeGedeeldeEnergieVoorJaar, computeGedeeldeGemeentelijkeKostenVoorJaar, computeGedeeldeHuurVoorJaar } from "../tax/gedeeldeHuur.js";
import { computeQuarterlyBtwForYear } from "../tax/btw.js";
import { counterpartyKey } from "../utils/normalization.js";
import { bevestigdVoor } from "../classification/reviewSummaries.js";
import { groepSleutelVan, isOnzeker } from "../review/openPunten.js";

export function useYearlyProgress(p) {
  const {
    autoStatus, bevestigdInBulkVenster, btwVerlegd, categoryZakelijkPercentageEff, classified,
    effectiveCategoryBtwRates, energieZakelijkPercentageStatus, fileContinuity, gemeentelijkeKostenZakelijkPercentageStatus, groups,
    heeftLeaseAutoDossierBreed, huurZakelijkPercentageStatus, ibStatus, incompleteActivaCount, incompleteLeasesCount,
    incompleteLoansCount, korRegeling, kwartaalStatus, periodeQuarterOverrides, priveRekeningGeladen,
    rechtsvorm, reviewedOverigKeys, reviewedPersonKeys, voorbelastingExcluded, vpbStatus,
    years, zelfstandigenaftrekStatus, zvwStatus, priveOverzicht = null, balansOpen = null,
  } = p;

  return useMemo(() => {
    const map = {};
    for (const year of years) {
      const zakItems = (groups.find((g) => g.year === year && g.type === "Zakelijk") || { items: [] }).items;
      const priItems = (groups.find((g) => g.year === year && g.type === "Prive") || { items: [] }).items;
      const allYearItems = [...zakItems, ...priItems];
      const quartersForYear = computeQuarterlyBtwForYear(classified, year, effectiveCategoryBtwRates, btwVerlegd, voorbelastingExcluded, periodeQuarterOverrides, huurZakelijkPercentageStatus, categoryZakelijkPercentageEff, autoStatus, heeftLeaseAutoDossierBreed, energieZakelijkPercentageStatus, gemeentelijkeKostenZakelijkPercentageStatus);
      const yc = computeChecklistLikeDataForYear(zakItems, priItems, quartersForYear, kwartaalStatus, priveRekeningGeladen);
      const checks = [];

      // beide-V11R3 — per tegenpartij; na splitsen per rekening telt "Klopt zo" per rekening (bevestigdVoor).
      // huishoudboekje-V3R3 — een zelf gekozen categorie (override) is al beoordeeld: Controleren vraagt er ook niet meer naar
      // (nogTeBekijken slaat "handmatig" over). Anders bleef er een open punt staan dat nergens te controleren was (melding Boska 4-11).
      const bekeken = (tx, set) => tx.confidence?.level === "override" || tx.kleinBedrag || bevestigdVoor(set, counterpartyKey(tx.counterparty || tx.description, tx.amount), tx);
      const perSleutel = (cat, set) => {
        const m = new Map();
        for (const tx of allYearItems) {
          if (tx.category !== cat || tx.isMirror) continue;
          const k = counterpartyKey(tx.counterparty || tx.description, tx.amount);
          if (!k) continue;
          const sk = `${k}@${tx.type === "Zakelijk" ? "Zakelijk" : "Prive"}`;
          m.set(sk, bekeken(tx, set));
        }
        return m;
      };
      const personKeysThisYear = perSleutel("Overboekingen aan personen", new Set(reviewedPersonKeys));
      if (personKeysThisYear.size > 0) {
        const done = [...personKeysThisYear.values()].filter(Boolean).length;
        checks.push({ frac: done / personKeysThisYear.size, boeking: true });
      }
      const overigKeysThisYear = perSleutel("Overig", new Set(reviewedOverigKeys));
      if (overigKeysThisYear.size > 0) {
        const done = [...overigKeysThisYear.values()].filter(Boolean).length;
        checks.push({ frac: done / overigKeysThisYear.size, boeking: true });
      }
      const overigAlleBevestigd = overigKeysThisYear.size > 0 && [...overigKeysThisYear.values()].every(Boolean);
      checks.unshift({ frac: overigAlleBevestigd ? 1 : yc.categorizedPct / 100, boeking: true });
      // huishoudboekje-V3R3 — KOR en btw-verlegd horen alleen bij een jaar met zakelijke boekingen; in een privédossier of
      // Huishoudboekje bleef de KOR-vraag anders altijd een open punt (melding Boska 4-11).
      const zakelijkJaar = zakItems.length > 0;
      if (zakelijkJaar) checks.push({ frac: korRegeling !== null ? 1 : 0 });
      const kwTotal = quartersForYear.length;
      // V3R5 — KOR per periode: een jaar dat niet helemaal onder de KOR valt, heeft btw-vragen en btw-kwartalen.
      const btwJaar = korRegeling === false || (korRegeling === true && heeftKorPeriode() && !korHeelJaar(year));
      if (zakelijkJaar && btwJaar) {
        checks.push({ frac: btwVerlegd !== null ? 1 : 0 });
      }
      // nieuw-V9R9 — Boska 23-11: Balanscheck-punten die nog niet zijn afgevinkt ("Gezien, klopt") zijn open punten.
      for (let i = 0; i < (balansOpen?.[year] || 0); i++) checks.push({ frac: 0 });
      // avgFrac/pct/openPunten hieronder zijn zuiver DOSSIERCONTROLE (administratief) — of de
      // aangiften al daadwerkelijk gedaan/betaald zijn, telt hier bewust niet meer mee (zie
      // werkelijkAangifteChecks verderop).
      const avgFrac = checks.length ? checks.reduce((a, c) => a + c.frac, 0) / checks.length : 1;
      const openPunten = checks.filter((c) => c.frac < 0.999).length;
      // nieuw-V6R6 — open punten die NIET al als boeking/groep tellen (KOR, btw verlegd). De boekingschecks hierboven tellen in de
      // jaarkop al als groep; samen telden ze dubbel (regressietest 16-11: 1 persoon gaf "2 open punten").
      const openAdmin = checks.filter((c) => !c.boeking && c.frac < 0.999).length;
      // nieuw-V6R8 — één jaartelling voor jaarkop, Meerjarenoverzicht en jaarkaart: open groepen (tegenpartij + categorie) plus open vragen.
      const openGroepen = new Set();
      for (const tx of allYearItems) {
        if (tx.isMirror) continue;
        if (!isOnzeker(tx) || bevestigdInBulkVenster(tx)) continue;
        openGroepen.add(groepSleutelVan(tx));
      }
      const openTotaal = openGroepen.size + openAdmin;

      // ---- Werkelijke aangifte — apart signaal, telt niet mee in pct/status hierboven ----
      // v285 — voorheen telde de BTW (alle kwartalen samen) hier als ÉÉN item, even zwaar als IB of
      // Zvw afzonderlijk — een dossier met 1 van de 4 BTW-kwartalen gedaan en IB/Zvw nog niet kon zo
      // al "deels" tonen, terwijl feitelijk pas 1 van de (in totaal) 6 aangiftes rond was. Nu telt elk
      // afzonderlijk BTW-kwartaal als eigen item (net als IB/Zvw), zodat "X van N gedaan" hieronder
      // klopt met het werkelijke aantal aangiftes. Bewust nog steeds gebaseerd op quartersForYear (de
      // kwartalen die dit jaar daadwerkelijk transacties bevatten) i.p.v. altijd vaste 4 — een
      // onvolledig eerste/laatste jaar hoeft niet alle 4 kwartalen verschuldigd te zijn. Maandaangifte
      // (i.p.v. kwartaal) is bewust nog niet ondersteund — dat is een aparte, grotere uitbreiding
      // (nieuwe wizardvraag + eigen maandregistratie) die nog niet is gebouwd.
      const btwAangifteChecks =
        btwJaar
          ? quartersForYear.filter((q) => !(heeftKorPeriode() && korInKwartaal(q.year, q.kwartaal) === "heel")).map((q) => {
              const s = kwartaalStatus[`${q.year}-Q${q.kwartaal}`] || {};
              return {
                frac: (s.aangegeven ? 0.5 : 0) + (s.betaald ? 0.5 : 0),
                label: `BTW Q${q.kwartaal}`, doel: "btw",
                detail: s.aangegeven && s.betaald ? "aangegeven en betaald" : s.aangegeven ? "aangegeven, nog niet betaald" : s.betaald ? "betaald, nog niet aangegeven" : "nog niet aangegeven",
              };
            })
          : [];
      // v285 — een BV kent geen IB/Zvw (dat bestaat alleen voor een zzp/eenmanszaak) maar wel een
      // jaarlijkse Vpb-aangifte — vpbStatus vervangt ibStatus/zvwStatus hier zodra rechtsvorm "bv" is,
      // i.p.v. dat IB/Zvw daar (nooit ingevuld, want niet van toepassing) de teller eeuwig op "deels"
      // hielden.
      // beide-V1R8 — privédossier: alleen de aangifte inkomstenbelasting (geen Zvw, BTW of Vpb).
      const overigeAangifteChecks = priveOverzicht
        ? [{ frac: ibStatus[year]?.gedaan ? 1 : 0, label: "Inkomstenbelasting (IB)", doel: "ib", detail: ibStatus[year]?.gedaan ? "gedaan" : "nog niet gedaan" }]
        : rechtsvorm === "bv"
          ? [{ frac: vpbStatus[year]?.gedaan ? 1 : 0, label: "Vpb", doel: "meerjaren", detail: vpbStatus[year]?.gedaan ? "gedaan" : "nog niet gedaan" }]
          : [
              { frac: ibStatus[year]?.gedaan ? 1 : 0, label: "Inkomstenbelasting (IB)", doel: "meerjaren", detail: ibStatus[year]?.gedaan ? "gedaan" : "nog niet gedaan" },
              { frac: zvwStatus[year]?.gedaan ? 1 : 0, label: "Zvw-bijdrage", doel: "meerjaren", detail: zvwStatus[year]?.gedaan ? "gedaan" : "nog niet gedaan" },
            ];
      const werkelijkAangifteChecks = [...btwAangifteChecks, ...overigeAangifteChecks];
      const werkelijkAangifteDone = werkelijkAangifteChecks.filter((c) => c.frac >= 0.999).length;
      const werkelijkAangifteTotal = werkelijkAangifteChecks.length;
      const werkelijkAangifteStatus =
        werkelijkAangifteDone === 0 ? "niet-geregistreerd" : werkelijkAangifteDone === werkelijkAangifteTotal ? "gedaan" : "deels";

      // ---- Indicatieve aangifte — aantal aannames dat de berekening nog bevat (v254) ----
      // Bewust dossierbreed voor leningen/lease/activa (net als instellingenDashboardCards) — een
      // lening/lease/activum loopt meestal over meerdere jaren, dus een aparte telling per jaar zou
      // hier geen scherper beeld geven. Alleen relevant voor zzp/eenmanszaak: een BV kent het
      // urencriterium/zelfstandigenaftrek niet.
      // v308 (V31) — naast het aantal nu ook WELKE aannames het zijn, zodat de kop en het rapport kunnen
      // tonen waar het "1 aanname" over gaat (BTW-verlegd/KOR zijn feiten uit de basisvragen, geen aanname).
      const aannamesLabels = [];
      if (incompleteLoansCount > 0) aannamesLabels.push(`${incompleteLoansCount === 1 ? "lening" : "leningen"} onvolledig`);
      if (incompleteLeasesCount > 0) aannamesLabels.push(`${incompleteLeasesCount === 1 ? "leasecontract" : "leasecontracten"} onvolledig`);
      if (incompleteActivaCount > 0) aannamesLabels.push(`activa onvolledig`);
      if (rechtsvorm !== "bv") {
        const zaRaw = zelfstandigenaftrekStatus?.[year];
        if (zaRaw == null || zaRaw === "onbekend") aannamesLabels.push("urencriterium onbekend");
      }
      const gedeeldeHuurDitJaar = computeGedeeldeHuurVoorJaar(classified, year, huurZakelijkPercentageStatus, effectiveCategoryBtwRates, btwVerlegd);
      if (gedeeldeHuurDitJaar && huurZakelijkPercentageStatus?.[year] == null) aannamesLabels.push("% zakelijk huur");
      const gedeeldeEnergieDitJaar = computeGedeeldeEnergieVoorJaar(classified, year, energieZakelijkPercentageStatus, effectiveCategoryBtwRates, btwVerlegd);
      if (gedeeldeEnergieDitJaar && energieZakelijkPercentageStatus?.[year] == null) aannamesLabels.push("% zakelijk energie/water");
      const gedeeldeGemeentelijkeKostenDitJaar = computeGedeeldeGemeentelijkeKostenVoorJaar(classified, year, gemeentelijkeKostenZakelijkPercentageStatus, effectiveCategoryBtwRates, btwVerlegd);
      if (gedeeldeGemeentelijkeKostenDitJaar && gemeentelijkeKostenZakelijkPercentageStatus?.[year] == null) aannamesLabels.push("% zakelijk gemeentelijke kosten");
      if (priveOverzicht) aannamesLabels.splice(0, aannamesLabels.length);
      const aannamesCount = priveOverzicht ? (priveOverzicht.perJaar[year]?.aannames.length || 0) : (incompleteLoansCount + incompleteLeasesCount + incompleteActivaCount) + aannamesLabels.filter((l) => !/onvolledig$/.test(l)).length;

      // Samenvattende status — afgeleid uit bestaande controles, geen nieuw controlesysteem: het
      // voortgangspercentage hierboven, plus hoeveel transacties dit jaar nog onzeker zijn
      // geclassificeerd, plus of er een bekend gat in de bestandscontinuïteit dit jaar raakt.
      const onzekerDitJaar = allYearItems.filter((tx) => !tx.isMirror && tx.confidence.level !== "override" && tx.confidence.level !== "keyword" && tx.confidence.level !== "heuristic" && !bevestigdInBulkVenster(tx)).length;
      // v260 — drie niveaus i.p.v. één harde grens (zie classifyContinuityGap in transactions.js):
      // tot €500 verschil bij een bestandsovergang is voor het dossier verwaarloosbaar (groen, geen
      // invloed op de jaarstatus), €500–€999 is "geel" (zet de status op zijn minst op oranje, ook
      // als verder alles compleet is), vanaf €1000 is het een echt gat (rood).
      const gatDitJaar = fileContinuity.some((g) => !g.ok && classifyContinuityGap(g.diff) === "rood" && (g.aTo.getFullYear() === year || g.bFrom.getFullYear() === year));
      const geelDitJaar = fileContinuity.some((g) => !g.ok && classifyContinuityGap(g.diff) === "geel" && (g.aTo.getFullYear() === year || g.bFrom.getFullYear() === year));
      // nieuw-V5R7 — ook "controleren" (geschat, nog niet bevestigd) houdt het jaar oranje; anders stond 2026 groen met een open punt (Boska 16-11).
      const teControlerenDitJaar = allYearItems.filter((tx) => !tx.isMirror && tx.confidence.level === "heuristic" && !bevestigdInBulkVenster(tx)).length;
      let status;
      if (gatDitJaar) status = "rood";
      else if (openPunten === 0 && onzekerDitJaar === 0 && teControlerenDitJaar === 0 && !geelDitJaar) status = "groen";
      else status = "oranje";

      map[year] = {
        pct: openPunten > 0 ? Math.min(99, Math.round(avgFrac * 100)) : Math.round(avgFrac * 100), status, onzekerDitJaar, gatDitJaar, geelDitJaar, openPunten, openAdmin, openTotaal, aannamesCount, aannamesLabels,
        werkelijkAangifteStatus, werkelijkAangifteDone, werkelijkAangifteTotal,
        werkelijkAangifteItems: werkelijkAangifteChecks.map((c) => ({ label: c.label, detail: c.detail, doel: c.doel, done: c.frac >= 0.999 })),
      };
    }
    return map;
  }, [years, groups, classified, effectiveCategoryBtwRates, btwVerlegd, voorbelastingExcluded, periodeQuarterOverrides, kwartaalStatus, korRegeling, reviewedPersonKeys, reviewedOverigKeys, fileContinuity, ibStatus, zvwStatus, vpbStatus, huurZakelijkPercentageStatus, energieZakelijkPercentageStatus, gemeentelijkeKostenZakelijkPercentageStatus, categoryZakelijkPercentageEff, autoStatus, heeftLeaseAutoDossierBreed, priveRekeningGeladen, incompleteLoansCount, incompleteLeasesCount, incompleteActivaCount, rechtsvorm, zelfstandigenaftrekStatus, priveOverzicht, balansOpen, activaBtwSleutel()]);
}
