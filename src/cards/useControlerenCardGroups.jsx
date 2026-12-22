// Uit App.jsx gehaald (opsplitsing). Zelfde berekening, alle invoer komt binnen via `p`.
import { eur } from "../utils/amounts.js";
import { useMemo, useState } from "react";
import ActivaPanel from "../components/loans/ActivaPanel.jsx";
import CategoryPercentagePanel from "../components/overview/CategoryPercentagePanel.jsx";
import ClassificationConfidencePanel from "../components/dashboard/ClassificationConfidencePanel.jsx";
import { FileSpreadsheet, Users } from "lucide-react";
import HerkomstVanGeldPanel from "../components/review/HerkomstVanGeldPanel.jsx";
import AanvullendeControles from "../components/review/AanvullendeControles.jsx";
import BalansCheck from "../components/review/BalansCheck.jsx";
import ImportControlPanel from "../components/upload/ImportControlPanel.jsx";
import LeaseInterestPanel from "../components/loans/LeaseInterestPanel.jsx";
import LoanInterestPanel from "../components/loans/LoanInterestPanel.jsx";
import OpschonenPanel from "../components/review/OpschonenPanel.jsx";
import { betaaldPerRekening, werkruimteSoorten } from "../tax/werkruimte.js";
import PersoonlijkeAannamesPanel from "../components/overview/PersoonlijkeAannamesPanel.jsx";

export function useControlerenCardGroups(p) {
  const {
    confidenceOpenJaren = [], setActiveYear,
    overlapKoppeling, aanvullendeControles, bevestigControle, bevestigControles, herroepControle, bevestigdeControles, toepassenTerugkerend, toepassenTerugkerendAlle, verplaatsBijschrijvingen, zetFactuurjaar, zetFactuurjaarBoeking, zetKostenVorigJaar, zetVerkoopJaar,
    PRIVE_ONLY_HUISVESTING_STANDAARD_NUL, aannamesSectionRef, aansluitControleInfo, accountTypeByFile, activaDetails,
    activaSectionRef, activaSummary, activeYear, autoStatus, autoWizardStatus,
    btwVerlegd, bulkMarkOverigAsPriveOpname, bulkMarkOverigAsWinkelsDivers, categorieTotalenActiveYear, categoryPercentageSectionRef,
    categoryZakelijkPercentage, classified, confidenceSectionRef, confirmClassificationCorrect, confirmLeaseType,
    confirmOverigAsIs, confirmPersonAsIs, requestCategoryChange, confirmedLeaseTypeKeys, confirmedSeparateGroups, controlerenCardsByKey,
    detailsSectionRef, duplicateGroups, duplicatePendingBreakdown, duplicatesSectionRef, effectiveCategoryBtwRates,
    energieZakelijkPercentageStatus, expandedCardKeys, expandedTable, fileContinuity, fingerprintByTxId,
    gedeeldeEnergieForActiveYear, gedeeldeGemeentelijkeKostenForActiveYear, gedeeldeHuurForActiveYear, gemeentelijkeKostenZakelijkPercentageStatus, groupCards,
    huurZakelijkPercentageStatus, importControleSectionRef, importDiagnostics, incomeReviewSectionRef, incomeSearch,
    incomeSummary, instellingenCardsByKey, isDuplicateGroupRemoved, jumpToSection, kmVergoedingDetails,
    leaseDetails, leaseMerges, leaseSummary, leasesSectionRef, loanDetails,
    loanSummary, loansSectionRef, markActivaUnknown, addManualActiva, voegActivaLijstToe, removeActivum, markIncomeSource, markLeaseUnknown,
    markLeaseNotALease, markLoanAsPrive, markLoanAsZakelijk, markLoanNotALoan, markLoanUnknown, markOverigItem, splitsRekening, leningOpschonen, leningAllesKlopt, nietLeningAantal,
    markPersonSource, mergeLeaseInto, overigPrivePending, overigReviewSectionRef, overigSearch,
    overigSummary, overigZakelijkPending, pendingDuplicateCount, pendingIncomeReview, pendingOverigReview,
    pendingPersonReview, personBulkAction, personReviewSectionRef, personSearch, personSummary,
    reviewedOverigKeys, reviewedPersonKeys,
    priGroupForYear, priGroupShown, privateLoanSummary, priveOnlyDossier, priveRekeningGeladen,
    removeDuplicateGroup, removeDuplicates, removeFile, requestSetCategoryZakelijkPercentage, requestSetRekeningPercentage, restoreDuplicateGroup, verwijderDubbel, zetActivaExcl, zetKia, korStoptHier,
    setActivaDetailsModalKey, setAutoStatus, setDismissedDuplicateNotice, setDuplicateDetailGroup, setEnergieZakelijkPercentageStatus,
    setGemeentelijkeKostenZakelijkPercentageStatus, setHelpPopupChapter, setHuurZakelijkPercentageStatus, setIncomeSearch, setKmVergoedingField,
    setLeaseDetailsModalKey, openLeaseWizard, addManualLease, removeManualLease, koppelBetalingen, wijsKandidatenAf, behandelAlsLease, wijsZoekAf, verwachteLeaseOverig, setLoanDetailsModalKey, setOpenConfidenceLevel, setOverigSearch, setPersonSearch,
    setReviewFileModal, setShowAutoActivaModal, setShowConfirmedSeparateDuplicates, setShowDuplicateDetails, setShowOnverklaard,
    setShowOverigReview, setShowPersonReview, setStartersaftrekStatus, werkruimteStatus, setWerkruimteStatus, setWerkruimteVoorJaren, setCategoryZakelijkPercentage, setZelfstandigenaftrekStatus, showConfirmedSeparateDuplicates,
    showDuplicateDetails, showOverigReview, showPersonReview, startersaftrekStatus, tariefOverrides, setTariefOverridesState, overigInkomenBox1, setOverigInkomenBox1State, years, transactionNotes,
    transactions, undoMergeLease, unmarkActivaUnknown, unmarkLeaseUnknown, unmarkLoanUnknown,
    withExpand, yearlySummary, zaLegacyJaDefault, zakGroupForYear, zakelijkRekeningGeladen,
    zelfstandigenaftrekStatus, rechtsvorm, balansCheck, balansCheckRef,
  } = p;
  // nieuw-V9R6 — jaar van de lijsten Nog niet ingedeeld / Personen (null = alle jaren)
  const [lijstJaar, setLijstJaar] = useState(null);

  return useMemo(() => {
    if (transactions.length === 0) return [];
    // nieuw-V9R6 — via de kaarten zelf: lijst van alle jaren (het jaarfilter hoort bij Classificatiezekerheid).
    const metAlleJaren = (c) => (c?.onClick ? { ...c, onClick: () => { setLijstJaar(null); c.onClick(); } } : c);
    const kaarten = controlerenCardsByKey && { ...controlerenCardsByKey, overigReview: metAlleJaren(controlerenCardsByKey.overigReview), personReview: metAlleJaren(controlerenCardsByKey.personReview) };
    const g = (key, title, icon, memberKeys, extra) => {
      const built = groupCards(kaarten, memberKeys, extra);
      if (!built) return null;
      return { key, title, icon, tone: built.tone, lines: built.lines, onClick: built.onClick, hint: built.hint, actionLabel: "Bekijken" };
    };
    // Staat er maar één van de drie panelen (activa/lease/lening) in de kaart, dan meteen openklappen
    // i.p.v. de gebruiker nóg een klik te laten doen.
    const bedrijfsmiddelenEnkelPaneel = [activaSummary?.length, leaseSummary?.length, (loanSummary?.length || 0) + (privateLoanSummary?.length || 0)].filter((n) => n > 0).length === 1;
    return [
      withExpand(
        (() => {
          let basis = g("importKwaliteit", "Import & kwaliteit", <FileSpreadsheet className="h-3.5 w-3.5" />, ["importControle", "confidence", "balanscheck"]);
          const nCtl = aanvullendeControles ? (aanvullendeControles.dekking.aantalVerdacht > 0 ? 1 : 0) + aanvullendeControles.terugkerend.length + (aanvullendeControles.kostenIn?.length || 0)
            + (aanvullendeControles.uitgavenAlsOmzet?.length || 0) + (aanvullendeControles.dubbeleBetalingen?.length || 0) + (aanvullendeControles.leaseSignalen?.length || 0) + (aanvullendeControles.kiaVragen || []).reduce((n, j) => n + j.open.length, 0) + (aanvullendeControles.btwSchuld ? 1 : 0) + (aanvullendeControles.activaInclBtw?.length || 0) + (aanvullendeControles.buitenlandVerlegd?.length || 0) + (aanvullendeControles.korVerlegd?.length || 0) : 0;
          if (basis && nCtl > 0) basis = { ...basis, lines: [...basis.lines, { label: "Aanvullende controles", value: `🟠 ${nCtl} om te bekijken` }] };
          if (!basis || !aansluitControleInfo.heeftData) return basis;
          const toneRank = { risk: 3, attention: 2, neutral: 1, ok: 0 };
          const bol = aansluitControleInfo.tone === "ok" ? "🟢 " : aansluitControleInfo.tone === "attention" ? "🟠 " : aansluitControleInfo.tone === "risk" ? "🔴 " : "";
          return {
            ...basis,
            tone: toneRank[aansluitControleInfo.tone] > toneRank[basis.tone] ? aansluitControleInfo.tone : basis.tone,
            lines: [...basis.lines, { label: "Zakelijk\u00a0↔\u00a0privé", value: aansluitControleInfo.zijdeOntbreekt ? "Op categorie" : `${bol}${aansluitControleInfo.tone === "ok" ? "Klopt" : aansluitControleInfo.tone === "attention" ? `${aansluitControleInfo.onverklaard.length} niet teruggevonden` : "Controleren"}` }],
          };
        })(),
        "importKwaliteit",
        <div className="space-y-3">
          {aansluitControleInfo.heeftData && (
            <div className={`rounded-xl border px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-2 ${aansluitControleInfo.tone === "attention" ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`}>
              {/* nieuw-V5R4 — privé opnames in twee soorten, zonder het woord "tegenboeking" (Boska 15-11) */}
              <div className="space-y-1">
                <p><strong>Privé opnames {activeYear || ""}:</strong> {eur(-aansluitControleInfo.zakSum)}</p>
                {aansluitControleInfo.soorten && (() => {
                  const so = aansluitControleInfo.soorten;
                  const nb = (g) => `${g.n} boeking${g.n === 1 ? "" : "en"}, ${eur(-g.bedrag)}`;
                  return (
                  <ul className="text-xs space-y-0.5 list-disc pl-4">
                    {so.terug.n > 0 && <li>Teruggevonden op de privérekening: {nb(so.terug)}</li>}
                    {so.eigen.n > 0 && <li>Naar eigen rekening {so.eigen.ibans.join(", ")} (niet geladen): {nb(so.eigen)}</li>}
                    {so.ander.n > 0 && <li>Contant, gepind of aan anderen betaald: {nb(so.ander)}</li>}
                    {so.onbekend.n > 0 && <li>Naar een onbekende rekening: {nb(so.onbekend)}{so.onbekend.open > 0 ? " (nakijken)" : ""}</li>}
                  </ul>
                  );
                })()}
                {aansluitControleInfo.zijdeOntbreekt !== "Prive" && <p className="text-xs opacity-80">{aansluitControleInfo.subtitle}</p>}
              </div>
              {aansluitControleInfo.tone === "attention" && aansluitControleInfo.onverklaard.length > 0 ? (
                <button type="button" onClick={() => setShowOnverklaard(true)} className="rounded-full border border-amber-400 bg-white px-3 py-1 text-xs font-semibold">Bekijk de {aansluitControleInfo.onverklaard.length} niet teruggevonden boeking{aansluitControleInfo.onverklaard.length === 1 ? "" : "en"}</button>
              ) : (
                <>
                  {aansluitControleInfo.toegelicht?.length > 0 && (
                    <button type="button" onClick={() => setShowOnverklaard(true)} className="rounded-full border border-emerald-400 bg-white px-3 py-1 text-xs font-semibold">Bekijk de boekingen</button>
                  )}
                  <button type="button" onClick={() => jumpToSection(detailsSectionRef)} className="text-xs underline">Naar de detailtabellen</button>
                </>
              )}
            </div>
          )}
          <div ref={importControleSectionRef}>
            <ImportControlPanel diagnostics={importDiagnostics} onReviewFile={setReviewFileModal} continuity={fileContinuity} overlap={overlapKoppeling} onRemoveFile={removeFile} accountTypeByFile={accountTypeByFile} bevestigd={bevestigdeControles || {}} onBevestig={bevestigControle} onHerroep={herroepControle} />
          </div>
          <AanvullendeControles data={aanvullendeControles} onBevestig={bevestigControle} onBevestigAlles={bevestigControles} onToepassenTerugkerend={toepassenTerugkerend} onToepassenTerugkerendAlle={toepassenTerugkerendAlle} onVerplaatsBijschrijvingen={verplaatsBijschrijvingen} onFactuurjaar={zetFactuurjaar} onFactuurjaarBoeking={zetFactuurjaarBoeking} onKostenVorigJaar={zetKostenVorigJaar} onOpenLease={setLeaseDetailsModalKey} onVerwijderDubbel={verwijderDubbel} onActivaExcl={zetActivaExcl} onKia={zetKia} onKorGrens={korStoptHier} />
          {activeYear && balansCheck && <div ref={balansCheckRef}><BalansCheck jaar={activeYear} {...balansCheck} /></div>}
          <div ref={confidenceSectionRef}>
            <ClassificationConfidencePanel
              classified={activeYear ? classified.filter((t) => t.year === activeYear) : classified}
              jaar={activeYear}
              andereJaren={activeYear ? confidenceOpenJaren.filter((y) => Number(y) !== Number(activeYear)) : []}
              onKiesJaar={setActiveYear}
              onOpenOverig={controlerenCardsByKey?.overigReview?.onClick && (() => { setLijstJaar(activeYear || null); controlerenCardsByKey.overigReview.onClick(); })}
              onOpenPersonen={controlerenCardsByKey?.personReview?.onClick && (() => { setLijstJaar(activeYear || null); controlerenCardsByKey.personReview.onClick(); })}
              onOpenHelp={setHelpPopupChapter}
              onConfirmCorrect={confirmClassificationCorrect}
              onOpenLevel={setOpenConfidenceLevel}
              onRequestChange={requestCategoryChange}
              reviewedOverigKeys={reviewedOverigKeys}
              reviewedPersonKeys={reviewedPersonKeys}
            />
          </div>
        </div>
      ),
      withExpand(
        g("herkomstOpschonen", "Herkomst & opschonen", <Users className="h-3.5 w-3.5" />, ["incomeReview", "personReview", "overigReview", "duplicates"]),
        "herkomstOpschonen",
        <div className="space-y-3">
<HerkomstVanGeldPanel
          incomeReviewRef={incomeReviewSectionRef}
          pendingIncomeReview={pendingIncomeReview}
          incomeSummary={incomeSummary}
          incomeSearch={incomeSearch}
          onIncomeSearch={setIncomeSearch}
          onMarkIncomeSource={markIncomeSource}
          personReviewRef={personReviewSectionRef}
          personSummary={personSummary}
          pendingPersonReview={pendingPersonReview}
          showPersonReview={showPersonReview}
          onToggleShowPersonReview={setShowPersonReview}
          personSearch={personSearch}
          onPersonSearch={setPersonSearch}
          onMarkPersonSource={markPersonSource}
          onSplitsRekening={splitsRekening}
          onConfirmPersonAsIs={confirmPersonAsIs}
          personBulkAction={personBulkAction}
          lijstJaar={lijstJaar}
          onLijstJaar={setLijstJaar}
        />
<OpschonenPanel
          overigReviewRef={overigReviewSectionRef}
          overigSummary={overigSummary}
          pendingOverigReview={pendingOverigReview}
          showOverigReview={showOverigReview}
          onToggleShowOverigReview={setShowOverigReview}
          overigSearch={overigSearch}
          onOverigSearch={setOverigSearch}
          onMarkOverigItem={markOverigItem}
          onSplitsRekening={splitsRekening}
          onConfirmOverigAsIs={confirmOverigAsIs}
          onBulkMarkOverigAsPriveOpname={bulkMarkOverigAsPriveOpname}
          onBulkMarkOverigAsWinkelsDivers={bulkMarkOverigAsWinkelsDivers}
          overigZakelijkCount={overigZakelijkPending.length}
          overigPriveCount={overigPrivePending.length}
          classified={classified}
          lijstJaar={lijstJaar}
          onLijstJaar={setLijstJaar}
          duplicatesRef={duplicatesSectionRef}
          duplicateGroups={duplicateGroups}
          confirmedSeparateGroups={confirmedSeparateGroups}
          duplicatePendingBreakdown={duplicatePendingBreakdown}
          showDuplicateDetails={showDuplicateDetails}
          onToggleShowDuplicateDetails={setShowDuplicateDetails}
          pendingDuplicateCount={pendingDuplicateCount}
          onRemoveDuplicates={removeDuplicates}
          onDismissDuplicateNotice={() => setDismissedDuplicateNotice(true)}
          isDuplicateGroupRemoved={isDuplicateGroupRemoved}
          onShowDuplicateDetailGroup={setDuplicateDetailGroup}
          onRestoreDuplicateGroup={restoreDuplicateGroup}
          onRemoveDuplicateGroup={removeDuplicateGroup}
          showConfirmedSeparateDuplicates={showConfirmedSeparateDuplicates}
          onToggleShowConfirmedSeparateDuplicates={() => setShowConfirmedSeparateDuplicates((v) => !v)}
          onOpenHelp={setHelpPopupChapter}
        />
        </div>
      ),
      // V86 — de kaarten "Categorieën" en "Aansluiting & detail" zijn vervallen: hun inhoud (categorie-
      // overzichten + detailtabellen) staat al standaard zichtbaar onder deze kaarten.
      // v283 — de "Controle overboeking zakelijk ↔ privé"-banner stond voorheen alleen ín de
      // uitgeklapte "Aansluiting & detail"-kaart hierboven; op verzoek nu ook als eigen, altijd
      // zichtbare "box" ernaast — zelfde berekening als voorheen in AansluitingDetailPanel.jsx (nu
      // verwijderd, om dubbele content te voorkomen), hier alleen samengevat i.p.v. als volledige
      // banner-tekst. v286 — die berekening staat nu in de gedeelde aansluitControleInfo hierboven.
      withExpand(
        (() => {
          const bb = groupCards(instellingenCardsByKey, ["loans", "leases", "activa"]);
          if (!bb) return null;
          return { key: "bedrijfsmiddelen", title: "Bedrijfsmiddelen", icon: <span>🏷️</span>, tone: bb.tone, lines: bb.lines, onClick: bb.onClick, hint: bb.hint, actionLabel: "Bekijken" };
        })(),
        "bedrijfsmiddelen",
        <div className="space-y-3">
          <div ref={activaSectionRef}>
            <ActivaPanel
              defaultOpen={bedrijfsmiddelenEnkelPaneel}
              activaSummary={activaSummary}
              activaDetails={activaDetails}
              inclBtw={aanvullendeControles?.activaInclBtw}
              onZetExcl={zetActivaExcl}
              activeYear={activeYear}
              onOpenModal={setActivaDetailsModalKey}
              onMarkUnknown={markActivaUnknown}
              onUnmarkUnknown={unmarkActivaUnknown}
              onAddManual={addManualActiva}
              onImportList={voegActivaLijstToe}
              onRemove={removeActivum}
              onRequestChange={requestCategoryChange}
              onOpenHelp={setHelpPopupChapter}
            />
          </div>
          <div ref={leasesSectionRef}>
            <LeaseInterestPanel
              defaultOpen={bedrijfsmiddelenEnkelPaneel}
              leaseSummary={leaseSummary}
              leaseDetails={leaseDetails}
              confirmedLeaseTypeKeys={confirmedLeaseTypeKeys}
              onConfirmType={confirmLeaseType}
              onOpenModal={setLeaseDetailsModalKey}
              onOpenWizard={openLeaseWizard}
              onAddManualLease={addManualLease}
              onRemoveManualLease={removeManualLease}
              onKoppelBetalingen={koppelBetalingen}
              onWijsKandidatenAf={wijsKandidatenAf}
              onBehandelAlsLease={behandelAlsLease}
              onWijsZoekAf={wijsZoekAf}
              overigeLeaseNamen={(verwachteLeaseOverig || []).flatMap((i) => [i?.naam, ...(i?.aliassen || [])]).filter(Boolean)}
              onMarkUnknown={markLeaseUnknown}
              onMarkNotALease={markLeaseNotALease}
              onUnmarkUnknown={unmarkLeaseUnknown}
              onMergeInto={mergeLeaseInto}
              onUndoMerge={undoMergeLease}
              leaseMerges={leaseMerges}
              onOpenHelp={setHelpPopupChapter}
            />
          </div>
          <div ref={loansSectionRef}>
            <LoanInterestPanel
              defaultOpen={bedrijfsmiddelenEnkelPaneel}
              loanSummary={loanSummary}
              privateLoanSummary={privateLoanSummary}
              loanDetails={loanDetails}
              onOpenModal={setLoanDetailsModalKey}
              onMarkUnknown={markLoanUnknown}
              onUnmarkUnknown={unmarkLoanUnknown}
              onMarkNotALoan={markLoanNotALoan}
              onMarkAsPrive={markLoanAsPrive}
              onMarkAsZakelijk={markLoanAsZakelijk}
              onOpschonen={leningOpschonen}
              onAllesKlopt={leningAllesKlopt}
              nietLeningAantal={nietLeningAantal}
              onOpenHelp={setHelpPopupChapter}
            />
          </div>
        </div>
      ),
      withExpand(
        (() => {
          const aan = instellingenCardsByKey.aannames;
          const pc = instellingenCardsByKey.categoryPercentages;
          if (!aan && !pc) return null;
          const aanOpen = aan && typeof aan.openCount === "number" ? aan.openCount : 0;
          const lines = [
            ...(aan ? aan.lines : []),
            ...(pc ? [{ label: "% zakelijk/privé splitsing", value: pc.value != null ? `${pc.value} aangepast` : "" }] : []),
          ];
          const tone = aan ? aan.tone : "ok";
          const primary = aan || pc;
          return { key: "aannamesPercentages", title: "Aannames & percentages", icon: <span>⚖️</span>, tone, lines, onClick: primary.onClick, hint: primary.hint, actionLabel: "Bekijken" };
        })(),
        "aannamesPercentages",
        <div className="space-y-3">
          <div ref={aannamesSectionRef}>
            <PersoonlijkeAannamesPanel
              rechtsvorm={rechtsvorm}
              activeYear={activeYear}
              winst={yearlySummary?.winst}
              verkoopJaar={Number(bevestigdeControles?.verkoopJaar) || null}
              onSetVerkoopJaar={zetVerkoopJaar}
              verkoopBoekingen={classified.filter((t) => !t.isMirror && t.category === "Verkoop onderneming (goodwill)")}
              zelfstandigenaftrekStatus={zelfstandigenaftrekStatus}
              onSetZelfstandigenaftrekStatus={setZelfstandigenaftrekStatus}
              zaLegacyJaDefault={zaLegacyJaDefault}
              startersaftrekStatus={startersaftrekStatus}
              onSetStartersaftrekStatus={setStartersaftrekStatus}
              years={years}
              tariefOverrides={tariefOverrides}
              onSetTariefOverrides={setTariefOverridesState}
              overigInkomenBox1={overigInkomenBox1}
              onSetOverigInkomenBox1={setOverigInkomenBox1State}
              autoStatus={autoStatus}
              onSetAutoStatus={setAutoStatus}
              autoWizardStatus={autoWizardStatus}
              onOpenAutoActivaModal={() => setShowAutoActivaModal(true)}
              kmVergoedingDetails={kmVergoedingDetails}
              onSetKmVergoedingField={setKmVergoedingField}
              activaSummary={activaSummary}
              activaDetails={activaDetails}
              leaseSummary={leaseSummary}
              leaseDetails={leaseDetails}
              gedeeldeHuur={gedeeldeHuurForActiveYear}
              huurZakelijkPercentageStatus={huurZakelijkPercentageStatus}
              onSetHuurZakelijkPercentageStatus={setHuurZakelijkPercentageStatus}
              gedeeldeEnergie={gedeeldeEnergieForActiveYear}
              energieZakelijkPercentageStatus={energieZakelijkPercentageStatus}
              onSetEnergieZakelijkPercentageStatus={setEnergieZakelijkPercentageStatus}
              gedeeldeGemeentelijkeKosten={gedeeldeGemeentelijkeKostenForActiveYear}
              gemeentelijkeKostenZakelijkPercentageStatus={gemeentelijkeKostenZakelijkPercentageStatus}
              onSetGemeentelijkeKostenZakelijkPercentageStatus={setGemeentelijkeKostenZakelijkPercentageStatus}
              categoryBtwRates={effectiveCategoryBtwRates}
              onOpenHelp={setHelpPopupChapter}
            />
          </div>
          <div ref={categoryPercentageSectionRef}>
            <CategoryPercentagePanel
              activeYear={activeYear}
              categorieTotalen={categorieTotalenActiveYear}
              categoryZakelijkPercentage={categoryZakelijkPercentage}
              huisvestingStandaardNul={priveOnlyDossier ? PRIVE_ONLY_HUISVESTING_STANDAARD_NUL : []}
              onSetCategoryZakelijkPercentage={requestSetCategoryZakelijkPercentage}
              werkruimte={activeYear ? werkruimteSoorten(werkruimteStatus, activeYear) : { zakelijk: null, prive: null }}
              onSetWerkruimte={(rekening, waarde) => setWerkruimteStatus(activeYear, rekening, waarde)}
              andereJarenWerkruimte={(years || []).filter((y) => y !== activeYear).map((y) => ({ jaar: y, ...werkruimteSoorten(werkruimteStatus, y) }))}
              onSetWerkruimteJaren={setWerkruimteVoorJaren}
              onSetRekeningPercentage={requestSetRekeningPercentage}
              werkruimteBetaling={activeYear ? betaaldPerRekening(classified, activeYear) : {}}
              autoOpDeZaakDitJaar={!!activeYear && (autoStatus?.[activeYear] === "zaak")}
              onOpenHelp={setHelpPopupChapter}
              gedeeldeRijen={[
                { label: "Huur (deels zakelijk)", gedeelde: gedeeldeHuurForActiveYear, raw: huurZakelijkPercentageStatus?.[activeYear], onSet: setHuurZakelijkPercentageStatus },
                { label: "Energie-water (deels zakelijk)", gedeelde: gedeeldeEnergieForActiveYear, raw: energieZakelijkPercentageStatus?.[activeYear], onSet: setEnergieZakelijkPercentageStatus },
                { label: "Gemeentelijke kosten (deels zakelijk)", gedeelde: gedeeldeGemeentelijkeKostenForActiveYear, raw: gemeentelijkeKostenZakelijkPercentageStatus?.[activeYear], onSet: setGemeentelijkeKostenZakelijkPercentageStatus },
              ]}
            />
          </div>
        </div>
      ),
    ].filter(Boolean);
  }, [lijstJaar, balansCheck,
    transactions.length,
    controlerenCardsByKey,
    instellingenCardsByKey,
    activaSummary, activaDetails, activeYear, leaseSummary, leaseDetails, confirmedLeaseTypeKeys, leaseMerges, verwachteLeaseOverig, loanSummary, privateLoanSummary, loanDetails,
    rechtsvorm, zelfstandigenaftrekStatus, zaLegacyJaDefault, startersaftrekStatus, tariefOverrides, overigInkomenBox1, autoStatus, autoWizardStatus, kmVergoedingDetails, gedeeldeHuurForActiveYear, huurZakelijkPercentageStatus, gedeeldeEnergieForActiveYear, energieZakelijkPercentageStatus, gedeeldeGemeentelijkeKostenForActiveYear, gemeentelijkeKostenZakelijkPercentageStatus, yearlySummary,
    expandedCardKeys,
    importDiagnostics, bevestigdeControles,
    fileContinuity, overlapKoppeling,
    classified,
    zakGroupForYear,
    priGroupForYear,
    priGroupShown,
    effectiveCategoryBtwRates,
    btwVerlegd,
    pendingIncomeReview,
    incomeSummary,
    incomeSearch,
    personSummary,
    pendingPersonReview,
    showPersonReview,
    personSearch,
    overigSummary,
    pendingOverigReview,
    showOverigReview,
    overigSearch,
    duplicateGroups,
    confirmedSeparateGroups,
    duplicatePendingBreakdown,
    showDuplicateDetails,
    pendingDuplicateCount,
    showConfirmedSeparateDuplicates,
    priveRekeningGeladen,
    zakelijkRekeningGeladen,
    aansluitControleInfo,
    fingerprintByTxId,
    transactionNotes,
    aanvullendeControles,
    reviewedOverigKeys,
    reviewedPersonKeys,
  ]);
}
