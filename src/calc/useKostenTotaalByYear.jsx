// Uit App.jsx gehaald (opsplitsing). Zelfde berekening, alle invoer komt binnen via `p`.
import { computeBtwPrivegebruikAuto } from "../tax/btwPrivegebruikAuto.js";
import { useMemo } from "react";
import { activaBtwSleutel } from "../tax/activaBtw.js";
import { combineAutoKosten, metBtwPrivegebruik, computeAutoActivaKostenVoorJaar } from "../tax/autoActiva.js";
import { computeActivaAfschrijvingForYear } from "../tax/activa.js";
import { computeFinancialLeaseRate, computeOnbetaaldGedeelteKoop } from "../tax/financialLease.js";
import { computeIbBoxMapping, zakItemsVoorIb } from "../tax/boxMapping.js";
import { computeKmVergoedingVoorJaar } from "../tax/kmVergoeding.js";
import { computeLeaseAutoKostenVoorJaar } from "../tax/autoBijtelling.js";
import { computeLeaseRenteForYear, computeLoanRenteForYear } from "../tax/loanAmortization.js";
import { fiscalTreatmentOf } from "../classification/categories.js";

export function useKostenTotaalByYear(p) {
  const {
    activaDetails, activaSummary, autoActivaDetails, autoStatus, autoWizardStatus,
    btwVerlegd, categoryZakelijkPercentageEff, classified, effectiveCategoryBtwRates, kmVergoedingDetails,
    leaseDetails, leaseSummary, loanDetails, loanSummary, rechtsvorm, eenvoudigLease = null,
    years, huurZakelijkPercentageStatus, energieZakelijkPercentageStatus, gemeentelijkeKostenZakelijkPercentageStatus,
  } = p;

  return useMemo(() => {
    const map = {};
    for (const y of years) {
      const zakItemsVoorJaar = zakItemsVoorIb(classified, y, categoryZakelijkPercentageEff, autoStatus);
      const loanRente = computeLoanRenteForYear(loanSummary, loanDetails, y);
      const leaseRente = computeLeaseRenteForYear(leaseSummary, leaseDetails, y, computeOnbetaaldGedeelteKoop, computeFinancialLeaseRate);
      const renteAftrekbaar = (loanRente?.totaalRente || 0) + (leaseRente?.totaalRente || 0);
      const activaAfschrijvingVoorJaar = computeActivaAfschrijvingForYear(activaSummary, activaDetails, y);
      const leaseAutoKosten = rechtsvorm !== "bv"
        ? metBtwPrivegebruik(combineAutoKosten(
            computeLeaseAutoKostenVoorJaar(leaseSummary, leaseDetails, y, classified, effectiveCategoryBtwRates, btwVerlegd),
            computeAutoActivaKostenVoorJaar(autoActivaDetails, autoWizardStatus, y, classified, effectiveCategoryBtwRates, btwVerlegd),
            autoStatus, y
          ), computeBtwPrivegebruikAuto(y, { leaseSummary, leaseDetails, autoActivaDetails, autoWizardStatus, autoStatus, classified, categoryBtwRates: effectiveCategoryBtwRates, btwVerlegd, rechtsvorm }))
        : null;
      const kmVergoeding = rechtsvorm !== "bv" ? computeKmVergoedingVoorJaar(kmVergoedingDetails, autoStatus, y) : null;
      const ib = computeIbBoxMapping(zakItemsVoorJaar, loanRente, leaseRente, activaAfschrijvingVoorJaar, effectiveCategoryBtwRates, btwVerlegd, leaseAutoKosten, y, categoryZakelijkPercentageEff, autoStatus, kmVergoeding, { huur: huurZakelijkPercentageStatus, energie: energieZakelijkPercentageStatus, gemeentelijk: gemeentelijkeKostenZakelijkPercentageStatus });
      map[y] =
        (ib.inkoopkosten.totaal || 0) +
        (ib.afschrijvingen.berekendeApparatuurAfschrijving ?? ib.afschrijvingen.apparatuurInvestering ?? 0) +
        (ib.afschrijvingen.berekendeLeaseAfschrijving || 0) +
        (ib.autokostenOverig.totaal || 0) +
        ib.overigeBedrijfskosten.reduce((a, r) => a + (r.totaal || 0), 0) +
        ib.nogNietIngedeeld.reduce((a, r) => a + (r.totaal || 0), 0) +
        renteAftrekbaar +
        (ib.leaseAutoKosten?.btwPrivegebruikKosten || 0) -
        (ib.leaseAutoKosten?.onttrekking || 0);
    }
    return map;
  // eenvoudigLease: de opgegeven leaserente (beide-V10R5) wordt via tax/eenvoudigLease.js gelezen
  }, [eenvoudigLease, years, classified, effectiveCategoryBtwRates, btwVerlegd, loanSummary, loanDetails, leaseSummary, leaseDetails, activaSummary, activaDetails, rechtsvorm, categoryZakelijkPercentageEff, autoStatus, autoActivaDetails, autoWizardStatus, kmVergoedingDetails, huurZakelijkPercentageStatus, energieZakelijkPercentageStatus, gemeentelijkeKostenZakelijkPercentageStatus, activaBtwSleutel()]); // V3R0 — review: ook btw-keuzes (activa, buitenland)
}
