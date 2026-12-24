// V4R8 — onderhoud (Boska 23-12): inhoud van het tabblad Overzicht. Letterlijk uit App.jsx gehaald; alle waarden komen als props binnen.
import DashboardHeader from "../../components/dashboard/DashboardHeader.jsx";
import YearDropdown from "../../components/dashboard/YearDropdown.jsx";
import WelkomKaart from "../../components/dashboard/WelkomKaart.jsx";
import OnzekerhedenPanel from "../../components/overview/OnzekerhedenPanel.jsx";
import RouteBalk from "../../components/dashboard/RouteBalk.jsx";
import OpenBasisvragenCard from "../../components/dashboard/OpenBasisvragenCard.jsx";
import NextStepCard from "../../components/dashboard/NextStepCard.jsx";
import PriveOverzicht from "../../components/prive/PriveOverzicht.jsx";
import { openVasteLastenPaneel } from "../../components/settings/FixedCategoriesPanel.jsx";
import { categorieLabel } from "../../classification/categories.js";
import DetailsPanel from "../../components/dashboard/DetailsPanel.jsx";
import HuishoudboekjeOverzicht from "../../components/huishoudboekje/HuishoudboekjeOverzicht.jsx";

export default function TabOverzicht({ aannamesSectionRef, activeYear, alleStappen, automatiseringSectionRef, basisvragenNietGestart, belastingTotaalJaar, boekingenInfo, categoryRules, checklistSectionRef, classified, controlerenBadge, dashboardAangifteIndicatie, dashboardCards, dashboardCardsByKey, dashboardVpbBreakdown, dashboardVpbIndicatie, dossierOpenBreakdown, dossierOpenPoints, dossierPct, eigenKandidaten, fixedCategories, handleDetailsJump, hbWeergave, heeftVoorraad, holdingSummaryCard, huishoudboekje, ibStatus, instellingenBadge, instellingenDashboardCards, jaarKeuzelijsten, jumpToSection, kiesRouteStap, magHuishoudboekje, manualWizardOpen, modus, openBasisvragen, openVragenWizard, overgeslagenStappen, parsedFiles, previousYearlySummary, priGroupForYear, priveAntwoorden, priveOverzicht, priveRekeningGeladen, priveYearsCount, rechtsvorm, rekeningTypeTekst, resumeHint, routeStapVan, routeStappen, sectionTabStyle, setActiveTab, setActiveYear, setAlsHuishoudboekje, setEigenKandidatenOpen, setIbGedaan, setManualWizardOpen, setOpenVragenWizard, setOvergeslagenStappen, setPriveAntwoorden, setResumeHint, setShowAangifteMeerdereJaren, setShowAangifteYearPicker, setShowMultiYearModal, setShowQuarterlyBtwModal, showJaaroverzichtTrend, showSetupWizard, snapshotBeforeAction, soortDossier, stapOverslaan, startBankbestandToevoegen, startHuishoudRapport, startKlantSamenvatting, startLoadProject, verkoopJaren, verkoopLabel, volgendeStap, voorlopigeAanslag, yearCoverage, yearPeriod, yearRing, yearlyProgress, yearlySummary, years, zakGroupForYear, zakelijkYearsCount }) {
  return (
    <>
    <div style={sectionTabStyle("overzicht")} className="space-y-5 mt-6">
      <DashboardHeader
        title="Overzicht"
        compact={parsedFiles.length === 0} // release22V0 — zonder data geen ringmeter/aangifteblok met "nog geen data"
        subtitle={activeYear ? `Boekjaar ${activeYear}${yearPeriod[activeYear] ? ` · ${yearPeriod[activeYear].label}` : ""}` : parsedFiles.length === 0 ? "Nog geen bankgegevens in dit dossier" : "Voeg een bankbestand toe (links) om te beginnen"}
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
    
      {/* v273 — deze rij stond volledig verborgen zolang er geen jaren/project geladen waren;
          op verzoek toont het standaard-dashboard nu altijd deze sectie, met JaaroverzichtCard
          in een neutrale nul-stand i.p.v. helemaal te verdwijnen. */}
      {/* release22V0 — leeg dossier: één welkomstkaart met drie stappen i.p.v. losse blokken */}
      {parsedFiles.length === 0 && (
        <WelkomKaart
          basisStatus={basisvragenNietGestart ? "nog-niet" : openBasisvragen.length > 0 ? "deels" : "klaar"}
          basisOpen={openBasisvragen.length}
          onBasisvragen={() => setOpenVragenWizard(true)}
          onBankbestand={startBankbestandToevoegen}
          onDossierLaden={startLoadProject}
          teksten={modus.wizard?.teksten}
        />
      )}
      {parsedFiles.length > 0 && <OnzekerhedenPanel heeftVoorraad={heeftVoorraad} />}
    
      {parsedFiles.length > 0 && <RouteBalk stappen={routeStappen} onKies={kiesRouteStap} />}
      {parsedFiles.length > 0 && eigenKandidaten.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>De app vond <b>{eigenKandidaten.length}</b> {eigenKandidaten.length === 1 ? "rekening die lijkt" : "rekeningen die lijken"} op een eigen rekening die niet is opgegeven.</span>
          <button type="button" onClick={() => setEigenKandidatenOpen(true)} className="rounded-lg border border-amber-400 bg-white px-3 py-1 font-semibold hover:bg-amber-100">Bekijken</button>
        </div>
      )}
      {parsedFiles.length > 0 && !(showSetupWizard || manualWizardOpen || openVragenWizard) && (
        <OpenBasisvragenCard vragen={openBasisvragen} nietGestart={basisvragenNietGestart} onBeantwoorden={() => setOpenVragenWizard(true)} onderwerpen={modus.wizard?.teksten?.onderwerpen} />
      )}
      {/* V89 — vier rollupkaarten vervangen door één "Eerstvolgende stap"-kaart */}
      {parsedFiles.length > 0 && (
      <NextStepCard
        stappen={alleStappen.map((st) => ({ ...st, soort: routeStapVan(st.key) }))}
        overgeslagen={overgeslagenStappen}
        onAlsnogDoen={(k) => setOvergeslagenStappen((prev) => prev.filter((x) => x !== k))}
        volgende={volgendeStap}
        onOverslaan={stapOverslaan}
        controleCount={controlerenBadge}
        instellingCount={instellingenBadge}
        hervat={
          resumeHint && activeYear && resumeHint.openPunten !== 0
            ? {
                tekst: `Je was gebleven bij ${resumeHint.tab === "controleren" ? "Controleren" : "Instellingen"}${resumeHint.jaar ? `, jaar ${resumeHint.jaar}` : ""}${resumeHint.openPunten != null ? ` · toen ${resumeHint.openPunten} open punt${resumeHint.openPunten === 1 ? "" : "en"}` : ""}`,
                onClick: () => {
                  if (resumeHint.jaar && years.includes(resumeHint.jaar)) setActiveYear(resumeHint.jaar);
                  setActiveTab(resumeHint.tab);
                  setResumeHint(null);
                },
              }
            : null
        }
      />
      )}
    
      {/* checklistSectionRef zat voorheen op de (inmiddels verwijderde) "Aangifte {jaar}"-balk —
          nu hier, zodat bestaande kaarten die ernaartoe springen (dashboardCards "yearStatus"/
          "bvSignalering", RollupCard "Naar resultaten") een zinvolle, nog bestaande sectie
          raken i.p.v. een dode scroll-target. */}
      {/* v273 — ook dit paneel toont nu altijd, met DetailsPanel zelf een lege-staat renderend
          wanneer er nog geen activeYear is. */}
      <div ref={checklistSectionRef}>
        {/* huishoudboekje-V1R3 — privédossier: kiezen tussen het jaaroverzicht en de weergave als Huishoudboekje */}
        {soortDossier === "prive" && magHuishoudboekje && parsedFiles.length > 0 && (
          <div role="tablist" aria-label="Weergave" className="mb-3 inline-flex rounded-xl bg-slate-100 p-1 text-sm">
            <button type="button" role="tab" aria-selected={!hbWeergave} onClick={() => setAlsHuishoudboekje(false)} className={`rounded-lg px-3 py-1.5 font-medium ${!hbWeergave ? "bg-white text-teal-800 shadow-sm" : "text-slate-600"}`}>Jaaroverzicht</button>
            <button type="button" role="tab" aria-selected={hbWeergave} onClick={() => setAlsHuishoudboekje(true)} className={`rounded-lg px-3 py-1.5 font-medium ${hbWeergave ? "bg-white text-teal-800 shadow-sm" : "text-slate-600"}`}>Huishoudboekje</button>
          </div>
        )}
        {activeYear && priveOverzicht && !hbWeergave && (
          <PriveOverzicht
            overzicht={priveOverzicht} jaar={activeYear} jaren={years} onSelectYear={setActiveYear}
            onVasteLasten={() => { openVasteLastenPaneel(); jumpToSection(automatiseringSectionRef); }}
            onBerekening={() => { setShowAangifteMeerdereJaren(false); setShowAangifteYearPicker(true); }}
            onVragen={() => setManualWizardOpen(true)}
            onActie={handleDetailsJump} onSamenvatting={startKlantSamenvatting}
            voorlopigeAanslag={voorlopigeAanslag}
            ibGedaan={!!ibStatus[activeYear]?.gedaan} onIbGedaan={(v) => setIbGedaan(activeYear, v)}
          />
        )}
        {/* huishoudboekje-V1R0 — eigen overzicht per maand/week, zonder belasting */}
        {(huishoudboekje || hbWeergave) && parsedFiles.length > 0 && (
          <HuishoudboekjeOverzicht
            transacties={classified} vasteCategorieen={fixedCategories} antwoorden={priveAntwoorden}
            budgetten={priveAntwoorden?.budgetten || {}}
            onBudgetten={(b, spaardoel) => { snapshotBeforeAction("Budget aangepast"); setPriveAntwoorden((v) => ({ ...(v || {}), budgetten: b, spaardoel: spaardoel ?? undefined })); }}
            label={categorieLabel}
            onVragen={() => setManualWizardOpen(true)}
            onVasteLasten={() => { openVasteLastenPaneel(); jumpToSection(automatiseringSectionRef); }}
            onRapport={(k) => startHuishoudRapport("pdf", k)} onPrint={(k) => startHuishoudRapport("print", k)}
          />
        )}
        {activeYear && !priveOverzicht && !huishoudboekje && <DetailsPanel
          year={activeYear}
          years={years}
          onSelectYear={setActiveYear}
          cardsByKey={dashboardCardsByKey}
          aannamesCard={instellingenDashboardCards.find((c) => c.key === "aannames")}
          dashboardAangifteIndicatie={dashboardAangifteIndicatie}
          rechtsvorm={rechtsvorm}
          vpbIndicatie={dashboardVpbIndicatie}
          vpbBreakdown={dashboardVpbBreakdown}
          omzetBreakdown={dashboardVpbBreakdown}
          holdingCard={holdingSummaryCard}
          belastingTotaal={belastingTotaalJaar}
          winst={yearlySummary?.winstWv ?? yearlySummary?.winst}
          previousWinst={previousYearlySummary?.winstWv ?? previousYearlySummary?.winst}
          showTrend={showJaaroverzichtTrend}
          onShowFullCalculation={() => {
            setShowAangifteMeerdereJaren(false);
            setShowAangifteYearPicker(true);
          }}
          zakCount={zakGroupForYear.items.length}
          priCount={priGroupForYear.items.length}
          onJump={handleDetailsJump}
          herkenningsregelsCount={categoryRules.length}
          keuzelijsten={jaarKeuzelijsten(instellingenDashboardCards.find((c) => c.key === "aannames"))}
        />}
      </div>
    </div>
    </>
  );
}
