// V4R8 — onderhoud (Boska 23-12): inhoud van het tabblad Controleren. Letterlijk uit App.jsx gehaald; alle waarden komen als props binnen.
import VastgelegdeBasisgegevens from "../../components/dashboard/VastgelegdeBasisgegevens.jsx";
import DashboardHeader from "../../components/dashboard/DashboardHeader.jsx";
import YearDropdown from "../../components/dashboard/YearDropdown.jsx";
import KleineBedragen from "../../components/review/KleineBedragen.jsx";
import SectionCardGrid from "../../components/dashboard/SectionCard.jsx";

export default function TabControleren({ aannamesSectionRef, activeYear, autoWizardStatus, boekingenInfo, btwVerlegd, classified, controlerenCardGroups, dashboardCards, dossierOpenBreakdown, dossierOpenPoints, dossierPct, eigenNamen, eigenRekeningenExtra, heeftHolding, heeftVoorraad, huishoudboekje, jumpToSection, kleinBedragProps, korRegeling, modus, opdrachtgeversGevraagd, parsedFiles, priveRekeningGeladen, priveYearsCount, rechtsvorm, rekeningTypeTekst, sectionTabStyle, setActiveYear, setHelpPopupChapter, setManualWizardOpen, setShowMultiYearModal, setShowQuarterlyBtwModal, startBankbestandToevoegen, transactions, verkoopJaren, verkoopLabel, verwachteAOV, verwachteLease, verwachteLeaseOverig, verwachteLening, yearCoverage, yearPeriod, yearRing, yearlyProgress, years, zakelijkYearsCount, zakelijkeSpaarRekening }) {
  return (
    <>
    {/* v278 — zonder geladen bestanden staan zowel DashboardOverview (cards.length===0) als
        ImportControlPanel (diagnostics.length===0) hieronder op "return null", en alles verderop
        op dit tabblad staat achter "transactions.length > 0". Sinds tabsVisible altijd true is
        (v271) is dit tabblad dus gewoon aan te klikken met een leeg dossier — zonder deze
        placeholder was dat een compleet wit scherm i.p.v. een duidelijke lege staat. */}
    {transactions.length === 0 && (
      <div style={sectionTabStyle("controleren")}>
        {/* release21V4 — i.p.v. alleen een lege-staat-tekst: wat via de wizard al vastligt */}
        <VastgelegdeBasisgegevens
            modus="controleren"
            eigenNamen={eigenNamen} rechtsvorm={rechtsvorm} heeftHolding={heeftHolding} korRegeling={korRegeling} btwVerlegd={btwVerlegd}
            autoWizardStatus={autoWizardStatus} verwachteLease={verwachteLease} verwachteLeaseOverig={verwachteLeaseOverig} verwachteLening={verwachteLening} verwachteAOV={verwachteAOV} heeftVoorraad={heeftVoorraad}
            eigenRekeningenExtra={eigenRekeningenExtra} zakelijkeSpaarRekening={zakelijkeSpaarRekening} opdrachtgeversGevraagd={opdrachtgeversGevraagd}
            onBewerken={() => setManualWizardOpen(true)} onBankbestand={startBankbestandToevoegen}
            onderdelen={modus.onderdelen}
        />
      </div>
    )}
    
    {/* Op verzoek: dezelfde volledige kop als Overzicht (status-kaart met ringmeter +
        dossiercontrole-regels + jaar-dropdown) i.p.v. alleen de losse titel+dropdown-regel
        hierboven — zelfde databron (yearlyProgress/dashboardCards "yearStatus"), alleen ook
        hier getoond i.p.v. alleen op Overzicht. Verving eerder de losse zwevende
        StickyYearNav-balk, die hier los over de inhoud heen hing. */}
    <div style={sectionTabStyle("controleren")}>
      <DashboardHeader
        title="Controleren"
        subtitle={activeYear ? `Boekjaar ${activeYear}${yearPeriod[activeYear] ? ` · ${yearPeriod[activeYear].label}` : ""}` : "Voeg een bankbestand toe (links) om te beginnen"}
        dossierInfo={years.length > 0 ? `${years.length} jaar in dossier · ${parsedFiles.length} bankbestand${parsedFiles.length === 1 ? "" : "en"}${rekeningTypeTekst}` : null}
        pct={activeYear && yearlyProgress[activeYear] ? dossierPct : null}
        yearRing={yearRing} boekingenInfo={boekingenInfo}
        openPoints={activeYear ? dossierOpenPoints : null}
        openBreakdown={dossierOpenBreakdown}
        statusLines={dashboardCards.find((c) => c.key === "yearStatus")?.lines}
        werkelijkAangifteDone={activeYear ? yearlyProgress[activeYear]?.werkelijkAangifteDone : null}
        werkelijkAangifteTotal={activeYear ? yearlyProgress[activeYear]?.werkelijkAangifteTotal : null}
        werkelijkAangifteItems={activeYear ? yearlyProgress[activeYear]?.werkelijkAangifteItems : null}
        onOpenAangifteItem={(doel) => (doel === "btw" ? setShowQuarterlyBtwModal(true) : doel === "ib" ? null : setShowMultiYearModal(true))}
        aangifteSoorten={modus.berekening === "prive" ? "IB" : undefined}
        zonderAangifte={huishoudboekje}
        soortLabel={parsedFiles.length > 0 ? `${modus.naam} dossier` : null}
        verkoopLabel={verkoopLabel} onVerkoop={() => { if (verkoopJaren.length) setActiveYear(verkoopJaren[0]); setTimeout(() => jumpToSection(aannamesSectionRef), 50); }}
        yearControl={
          years.length > 1 && (
            <YearDropdown yearPeriod={yearPeriod} years={years} activeYear={activeYear} onSelectYear={setActiveYear} yearlyProgress={yearlyProgress} zakelijkYears={zakelijkYearsCount} priveYears={priveYearsCount} showBreakdown={priveRekeningGeladen} yearCoverage={yearCoverage} />
          )
        }
      />
    </div>
    
    {/* Fase 2 (bouwvoorstel) — Controleren in kaartstijl: dezelfde onderliggende kaarten als
        v240, nu gegroepeerd in precies de 5 categorieën uit het bouwvoorstel en getekend met
        SectionCard (dezelfde stijl als Overzicht) i.p.v. de oudere DashboardOverview-tegel. */}
    <div style={sectionTabStyle("controleren")}>
      {classified.length > 0 && <KleineBedragen plek="controleren" {...kleinBedragProps} />}
      <SectionCardGrid cards={controlerenCardGroups} onOpenHelp={setHelpPopupChapter} swipe={{ years, year: activeYear, onSelectYear: setActiveYear }} />
    </div>
    </>
  );
}
