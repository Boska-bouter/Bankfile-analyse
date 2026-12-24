// V4R8 — onderhoud (Boska 23-12): inhoud van het tabblad Instellingen. Letterlijk uit App.jsx gehaald; alle waarden komen als props binnen.
import VastgelegdeBasisgegevens from "../../components/dashboard/VastgelegdeBasisgegevens.jsx";
import OpenBasisvragenCard from "../../components/dashboard/OpenBasisvragenCard.jsx";
import DashboardHeader from "../../components/dashboard/DashboardHeader.jsx";
import YearDropdown from "../../components/dashboard/YearDropdown.jsx";
import KleineBedragen from "../../components/review/KleineBedragen.jsx";
import SectionCardGrid from "../../components/dashboard/SectionCard.jsx";

export default function TabInstellingen({ aannamesSectionRef, activeTab, activeYear, autoWizardStatus, basisvragenNietGestart, boekingenInfo, btwVerlegd, classified, dashboardCards, dossierOpenBreakdown, dossierOpenPoints, dossierPct, eenvoudigActief, eigenNamen, eigenRekeningenExtra, heeftHolding, heeftVoorraad, huishoudboekje, instellingenCardGroups, jumpToSection, kleinBedragProps, korRegeling, manualWizardOpen, modus, opdrachtgeversGevraagd, openBasisvragen, openVragenWizard, parsedFiles, particulier, priveEigenRekeningen, priveRekeningGeladen, priveYearsCount, rechtsvorm, rekeningTypeTekst, sectionTabStyle, setActiveYear, setHelpPopupChapter, setManualWizardOpen, setOpenVragenWizard, setShowMultiYearModal, setShowQuarterlyBtwModal, showSetupWizard, startBankbestandToevoegen, verkoopJaren, verkoopLabel, verwachteAOV, verwachteLease, verwachteLeaseOverig, verwachteLening, yearCoverage, yearPeriod, yearRing, yearlyProgress, years, zakelijkYearsCount, zakelijkeSpaarRekening }) {
  return (
    <>
    {/* v278 — zelfde lege-staat placeholder als op Controleren: zonder geladen bestanden staat
        DashboardOverview hieronder op "return null" en alles verderop achter
        "parsedFiles.length > 0", wat anders een wit scherm gaf zodra dit tabblad (sinds
        tabsVisible altijd true is, v271) met een leeg dossier werd geopend. */}
    {parsedFiles.length === 0 && (
      <div style={sectionTabStyle("instellingen")}>
        {/* release21V4 — i.p.v. alleen een lege-staat-tekst: wat via de wizard al vastligt */}
        <VastgelegdeBasisgegevens
            modus="instellingen"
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
        hier getoond i.p.v. alleen op Overzicht. */}
    {/* release31V1 — openstaande basisvragen tellen mee in de Instellingen-badge; dan moeten ze hier ook te zien zijn */}
    {parsedFiles.length > 0 && !eenvoudigActief && activeTab === "instellingen" && !(showSetupWizard || manualWizardOpen || openVragenWizard) && openBasisvragen.length > 0 && (
      <OpenBasisvragenCard vragen={openBasisvragen} nietGestart={basisvragenNietGestart} onBeantwoorden={() => setOpenVragenWizard(true)} onderwerpen={modus.wizard?.teksten?.onderwerpen} />
    )}
    <div style={sectionTabStyle("instellingen")}>
      <DashboardHeader
        title="Instellingen"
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
      {/* nieuw-V1R5 — kleine boekingen staan hier zodra ze bij Controleren zijn afgesloten */}
      {classified.length > 0 && <KleineBedragen plek="instellingen" {...kleinBedragProps} />}
    </div>
    
    {/* Fase 2 (bouwvoorstel) — Instellingen in kaartstijl: dezelfde onderliggende kaarten als
        v246, nu gegroepeerd in precies de 5 categorieën uit het bouwvoorstel en getekend met
        SectionCard (dezelfde stijl als Overzicht) i.p.v. de oudere DashboardOverview-tegel. */}
    {/* beide-V2R4 — privé: extra rekeningen toevoegen (bankbestand of alleen het rekeningnummer), ook in Uitgebreid. */}
    {particulier && parsedFiles.length > 0 && (
      <div style={sectionTabStyle("instellingen")} className="space-y-2">
        <button type="button" onClick={startBankbestandToevoegen} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">Extra bankbestand toevoegen</button>
        {priveEigenRekeningen}
      </div>
    )}
    <div style={sectionTabStyle("instellingen")}>
      <SectionCardGrid cards={instellingenCardGroups} onOpenHelp={setHelpPopupChapter} swipe={{ years, year: activeYear, onSelectYear: setActiveYear }} />
    </div>
    </>
  );
}
