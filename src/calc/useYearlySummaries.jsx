// Uit App.jsx gehaald (opsplitsing). Zelfde berekening, alle invoer komt binnen via `p`.
import { computeBtwPrivegebruikAuto } from "../tax/btwPrivegebruikAuto.js";
import { activaBtwSleutel } from "../tax/activaBtw.js";
import { useMemo } from "react";
import { kiaSleutel } from "../tax/kia.js";
import { INCOME_TRANSFER_CATEGORIES } from "../classification/categories.js";
import { combineAutoKosten, metBtwPrivegebruik, computeAutoActivaKostenVoorJaar } from "../tax/autoActiva.js";
import { computeActivaAfschrijvingForYear } from "../tax/activa.js";
import { computeFinancialLeaseRate, computeOnbetaaldGedeelteKoop } from "../tax/financialLease.js";
import { computeGedeeldeEnergieVoorJaar, computeGedeeldeGemeentelijkeKostenVoorJaar, computeGedeeldeHuurVoorJaar } from "../tax/gedeeldeHuur.js";
import { computeKmVergoedingVoorJaar } from "../tax/kmVergoeding.js";
import { computeLeaseAutoKostenVoorJaar } from "../tax/autoBijtelling.js";
import { computeLeaseRenteForYear, computeLoanRenteForYear } from "../tax/loanAmortization.js";
import { computeYearlySummary } from "../tax/yearlySummary.js";
import { computeBvWinstInvoer } from "../reports/aangiftevoorstel-bv.js";

export function useYearlySummaries(p) {
  const {
    activaDetails, activaSummary, autoActivaDetails, autoStatus, autoWizardStatus,
    btwVerlegd, categoryZakelijkPercentageEff, classified, effectiveCategoryBtwRates, energieZakelijkPercentageStatus,
    fixedCategories, gemeentelijkeKostenZakelijkPercentageStatus, heeftLeaseAutoDossierBreed, huurZakelijkPercentageStatus, kmVergoedingDetails,
    leaseDetails, leaseSummary, loanDetails, loanSummary, rechtsvorm, eenvoudigLease = null,
    voorbelastingExcluded, years,
  } = p;

  return useMemo(() => {
    const map = {};
    for (const y of years) {
      const loanRente = computeLoanRenteForYear(loanSummary, loanDetails, y);
      const leaseRente = computeLeaseRenteForYear(leaseSummary, leaseDetails, y, computeOnbetaaldGedeelteKoop, computeFinancialLeaseRate);
      const renteAftrekbaar = (loanRente?.totaalRente || 0) + (leaseRente?.totaalRente || 0);
      const leaseAutoKosten = rechtsvorm !== "bv"
        ? metBtwPrivegebruik(combineAutoKosten(
            computeLeaseAutoKostenVoorJaar(leaseSummary, leaseDetails, y, classified, effectiveCategoryBtwRates, btwVerlegd),
            computeAutoActivaKostenVoorJaar(autoActivaDetails, autoWizardStatus, y, classified, effectiveCategoryBtwRates, btwVerlegd),
            autoStatus, y
          ), computeBtwPrivegebruikAuto(y, { leaseSummary, leaseDetails, autoActivaDetails, autoWizardStatus, autoStatus, classified, categoryBtwRates: effectiveCategoryBtwRates, btwVerlegd, rechtsvorm }))
        : null;
      const gedeeldeHuur = computeGedeeldeHuurVoorJaar(classified, y, huurZakelijkPercentageStatus, effectiveCategoryBtwRates, btwVerlegd);
      // v291 — zelfde correctie, nu ook voor "Energie-water (deels zakelijk)"/"Gemeentelijke kosten
      // (deels zakelijk)" (zie tax/gedeeldeHuur.js).
      const gedeeldeEnergie = computeGedeeldeEnergieVoorJaar(classified, y, energieZakelijkPercentageStatus, effectiveCategoryBtwRates, btwVerlegd);
      const gedeeldeGemeentelijkeKosten = computeGedeeldeGemeentelijkeKostenVoorJaar(classified, y, gemeentelijkeKostenZakelijkPercentageStatus, effectiveCategoryBtwRates, btwVerlegd);
      const kmVergoeding = rechtsvorm !== "bv" ? computeKmVergoedingVoorJaar(kmVergoedingDetails, autoStatus, y) : null;
      // "Zakelijk - apparatuur/machines" telt niet als volledige kosten mee in yearlySummary.js — de
      // daadwerkelijk berekende afschrijving moet daarom hier worden meegeteld, exact dezelfde
      // constructie als de financiële-lease-afschrijving.
      const activaAfschrijving = computeActivaAfschrijvingForYear(activaSummary, activaDetails, y);
      const winstCorrectie =
        (leaseAutoKosten?.winstCorrectie || 0) - (gedeeldeHuur?.nietAftrekbaarBedrag || 0) -
        (gedeeldeEnergie?.nietAftrekbaarBedrag || 0) - (gedeeldeGemeentelijkeKosten?.nietAftrekbaarBedrag || 0) +
        (kmVergoeding?.bedrag || 0) + (activaAfschrijving?.totaalAfschrijving || 0) +
        // BV: afschrijving (en boekresultaat) van een financiële-lease-auto/machine telt ook mee, net als
        // bij het actieve jaar in App.jsx en in het BV-voorstel (anders wijkt het meerjaren-/klantoverzicht af).
        (rechtsvorm === "bv" ? computeBvWinstInvoer(y, classified, effectiveCategoryBtwRates, btwVerlegd, loanSummary, loanDetails, leaseSummary, leaseDetails, activaDetails, {}).leaseAutoWinstCorrectie || 0 : 0);
      map[y] = computeYearlySummary(classified, y, effectiveCategoryBtwRates, btwVerlegd, fixedCategories, INCOME_TRANSFER_CATEGORIES, voorbelastingExcluded, renteAftrekbaar, winstCorrectie, categoryZakelijkPercentageEff, autoStatus, heeftLeaseAutoDossierBreed);
    }
    return map;
  // eenvoudigLease: de opgegeven leaserente (beide-V10R5) wordt via tax/eenvoudigLease.js gelezen
  }, [eenvoudigLease, years, classified, effectiveCategoryBtwRates, btwVerlegd, fixedCategories, voorbelastingExcluded, loanSummary, loanDetails, leaseSummary, leaseDetails, rechtsvorm, huurZakelijkPercentageStatus, energieZakelijkPercentageStatus, gemeentelijkeKostenZakelijkPercentageStatus, categoryZakelijkPercentageEff, autoStatus, heeftLeaseAutoDossierBreed, autoActivaDetails, autoWizardStatus, kmVergoedingDetails, activaSummary, activaDetails, activaBtwSleutel(), kiaSleutel()]);
}
