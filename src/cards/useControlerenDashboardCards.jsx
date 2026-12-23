// Uit App.jsx gehaald (opsplitsing). Zelfde berekening, alle invoer komt binnen via `p`.
import { useMemo } from "react";
import { korteJaren } from "../utils/normalization.js";
import { kaartenVolgensProfiel } from "../modus/index.js";
import { AlertTriangle, Copy, FileSpreadsheet, HelpCircle, Users } from "lucide-react";

export function useControlerenDashboardCards(p) {
  const {
    confidenceSectionRef, confidenceSummary, controlerenImportProblemCount, duplicatePendingBreakdown, duplicatesSectionRef,
    importControleSectionRef, incomeReviewSectionRef, jumpToSection, overigReviewSectionRef, pendingDuplicateCount,
    pendingIncomeReview, pendingOverigReview, pendingPersonReview, personReviewSectionRef, setDismissedDuplicateNotice,
    setOpenConfidenceLevel, setShowOverigReview, setShowPersonReview, transactions, activeYear = null, setActiveYear = null,
    balansOpen = null, balansCheckRef = null, aanvullendOpen = 0, aanvullendRef = null,
  } = p;
  // nieuw-V5R7 — jaartal bij de open punten (Boska 16-11)
  const metJaren = (n, jaren) => (n > 0 && jaren?.length ? `${n} (${korteJaren(jaren)})` : n);

  const kaarten = useMemo(() => {
    if (transactions.length === 0) return [];
    return [
      {
        key: "importControle",
        title: "Importcontrole",
        icon: <FileSpreadsheet className="h-3.5 w-3.5" />,
        value: controlerenImportProblemCount,
        openCount: controlerenImportProblemCount,
        subtitle: controlerenImportProblemCount > 0 ? "bestand(en) met saldo-afwijking" : "Alle saldi kloppen",
        tone: controlerenImportProblemCount > 0 ? "attention" : "ok",
        hint: "Naar de importcontrole",
        onClick: () => jumpToSection(importControleSectionRef),
      },
      {
        key: "confidence",
        title: "Classificatiezekerheid",
        icon: <AlertTriangle className="h-3.5 w-3.5" />,
        // release31V1 — zonder wat al in "Overig opruimen"/"Overboekingen aan personen" staat (eigen kaarten)
        value: metJaren(confidenceSummary.openExBulk, confidenceSummary.openJaren),
        openCount: confidenceSummary.openExBulk,
        subtitle:
          confidenceSummary.openExBulk > 0
            ? `${confidenceSummary.unclearExBulk} onduidelijk, ${confidenceSummary.reviewExBulk} controleren`
            : "Alles automatisch met vertrouwen ingedeeld",
        tone: confidenceSummary.openExBulk > 0 ? "attention" : "ok",
        hint: "Transacties met onzekere classificatie bekijken",
        onClick: () => {
          const jaren = confidenceSummary.openJaren || [];
          if (confidenceSummary.openExBulk > 0 && setActiveYear && jaren.length && !jaren.includes(Number(activeYear))) setActiveYear(jaren[0]);
          if (confidenceSummary.openExBulk > 0) setOpenConfidenceLevel(confidenceSummary.unclearExBulk > 0 ? "fallback" : "heuristic");
          jumpToSection(confidenceSectionRef);
        },
      },
      {
        // Fase 2 — deze stap (IncomeReviewStep, "van wie komt dit inkomen") had nog geen eigen
        // kaart/badge, terwijl het net als de andere controlestappen hier een open punt is dat
        // afgehandeld moet worden — hoort inhoudelijk (net als personReview) bij "Herkomst van
        // geld" uit het bouwvoorstel.
        key: "incomeReview",
        title: "Herkomst van inkomsten",
        icon: <Users className="h-3.5 w-3.5" />,
        value: pendingIncomeReview.length,
        openCount: pendingIncomeReview.length,
        subtitle: pendingIncomeReview.length > 0 ? "nog te bepalen (zakelijk/privé)" : "Niets openstaand",
        tone: pendingIncomeReview.length > 0 ? "attention" : "ok",
        hint: "Openstaande herkomst-van-inkomsten bekijken",
        onClick: () => jumpToSection(incomeReviewSectionRef),
      },
      {
        key: "personReview",
        title: "Personen en onbekende tegenpartijen",
        icon: <Users className="h-3.5 w-3.5" />,
        value: pendingPersonReview.length,
        openCount: pendingPersonReview.length,
        subtitle: pendingPersonReview.length > 0 ? "nog te bepalen" : "Niets openstaand",
        tone: pendingPersonReview.length > 0 ? "attention" : "ok",
        hint: "Openstaande overboekingen aan personen en onbekende tegenpartijen bekijken",
        onClick: () => {
          if (pendingIncomeReview.length > 0) { jumpToSection(incomeReviewSectionRef); return; }
          // release30V7 — één paneel tegelijk open: "Overig opruimen" eronder klapt in, zodat je ziet waar je mee bezig bent.
          setShowPersonReview(true);
          setShowOverigReview(false);
          jumpToSection(personReviewSectionRef);
        },
      },
      {
        key: "overigReview",
        title: "Nog niet ingedeeld",
        icon: <HelpCircle className="h-3.5 w-3.5" />,
        value: pendingOverigReview.length,
        openCount: pendingOverigReview.length,
        subtitle: pendingOverigReview.length > 0 ? "tegenpartij(en) nog te bepalen" : "Niets openstaand",
        tone: pendingOverigReview.length > 0 ? "attention" : "ok",
        hint: 'Openstaande "Overig"-tegenpartijen bekijken',
        onClick: () => {
          setShowOverigReview(true);
          setShowPersonReview(false);
          jumpToSection(overigReviewSectionRef);
        },
      },
      {
        key: "duplicates",
        title: "Duplicaten",
        icon: <Copy className="h-3.5 w-3.5" />,
        value: pendingDuplicateCount,
        // Open punt = wat je zelf nog moet beoordelen (de toon van de kaart volgt dezelfde regel);
        // "alle bevestigd — nog te verwijderen" is een opruimactie, geen open controlepunt.
        openCount: duplicatePendingBreakdown.onzeker,
        subtitle:
          duplicatePendingBreakdown.onzeker > 0
            ? `${duplicatePendingBreakdown.onzeker} zelf te beoordelen`
            : pendingDuplicateCount > 0
            ? "alle bevestigd — nog te verwijderen"
            : "Geen gevonden",
        tone: duplicatePendingBreakdown.onzeker > 0 ? "attention" : "ok",
        hint: "Mogelijk dubbele transacties bekijken",
        onClick: () => {
          if (pendingDuplicateCount > 0) setDismissedDuplicateNotice(false);
          jumpToSection(duplicatesSectionRef);
        },
      },
      // nieuw-V9R9 — Boska 23-11: wat de Balanscheck mist is een open punt, niet pas een verrassing bij het document.
      ...(balansOpen && balansCheckRef ? [(() => {
        const jaren = Object.keys(balansOpen).filter((j) => balansOpen[j] > 0).map(Number).sort((a, b) => a - b);
        const n = jaren.reduce((a, j) => a + balansOpen[j], 0);
        return {
          key: "balanscheck",
          title: "Balanscheck",
          icon: <AlertTriangle className="h-3.5 w-3.5" />,
          value: metJaren(n, jaren),
          openCount: n,
          subtitle: n > 0 ? "punt(en) nakijken of afvinken" : "Alles nagekeken",
          tone: n > 0 ? "attention" : "ok",
          hint: "Naar de Balanscheck",
          onClick: () => {
            if (n > 0 && setActiveYear && !jaren.includes(Number(activeYear))) setActiveYear(jaren[0]);
            jumpToSection(balansCheckRef);
          },
        };
      })()] : []),
      // V3R7 — Aanvullende controles tellen mee als open punt (stap Controleren), zoals de Balanscheck.
      ...(aanvullendOpen > 0 && aanvullendRef ? [{
        key: "aanvullende",
        title: "Aanvullende controles",
        icon: <HelpCircle className="h-3.5 w-3.5" />,
        value: aanvullendOpen,
        openCount: aanvullendOpen,
        subtitle: "om te bekijken",
        tone: "attention",
        hint: "Naar Aanvullende controles",
        onClick: () => jumpToSection(aanvullendRef),
      }] : []),
    ];
  }, [
    aanvullendOpen,
    aanvullendRef,
    transactions.length,
    controlerenImportProblemCount,
    confidenceSummary,
    pendingIncomeReview.length,
    pendingPersonReview.length,
    pendingOverigReview.length,
    pendingDuplicateCount,
    duplicatePendingBreakdown,
    activeYear, // nieuw-V6R6 — anders sprong de kaart naar het jaar van bij het laden (regressietest 16-11)
    setActiveYear,
    balansOpen,
    balansCheckRef,
  ]);
  // beide-V1R0 — welke kaarten en in welke volgorde bepaalt het profiel van het dossier (zakelijk: alle, zoals altijd).
  const keuze = p.modus?.kaarten?.controleren ?? null;
  return useMemo(() => kaartenVolgensProfiel(kaarten, keuze), [kaarten, keuze]);
}
