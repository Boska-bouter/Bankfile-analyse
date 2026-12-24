// V4R8 — onderhoud (Boska 23-12): help en de vensters voor categorie, percentage, overboekingen, twijfel, zoekwoord, fout en bestand. Letterlijk uit App.jsx gehaald; alle waarden komen als props binnen.
import { helpVoorSoort } from "../../content/helpPrive.jsx";
import HandleidingVraag from "../../components/shared/HandleidingVraag.jsx";
import HelpPopupModal from "../../components/shared/HelpPopupModal.jsx";
import CategoryChangeScopeModal from "../../components/shared/CategoryChangeScopeModal.jsx";
import CategoryPercentageScopeModal from "../../components/shared/CategoryPercentageScopeModal.jsx";
import { normKey } from "../../utils/normalization.js";
import KeywordSuggestionModal from "../../components/shared/KeywordSuggestionModal.jsx";
import VerwachteMatchModal from "../../components/shared/VerwachteMatchModal.jsx";
import { AlertCircle } from "lucide-react";
import { lazyVenster } from "../lazyVenster.jsx";
const HelpPanel = lazyVenster(() => import("../../components/shared/HelpPanel.jsx"));
const OnverklaardeOverboekingenModal = lazyVenster(() => import("../../components/dashboard/OnverklaardeOverboekingenModal.jsx"));
const UncertainTransactionsModal = lazyVenster(() => import("../../components/dashboard/UncertainTransactionsModal.jsx"));
const RawFileReviewModal = lazyVenster(() => import("../../components/upload/RawFileReviewModal.jsx"));

export default function VenstersMidden({ aansluitControleInfo, acceptKeywordSuggestion, acceptVerwachteMatch, activeYear, allTransactions, applyCategoryPercentageToYears, applyPendingToAllYears, applyPendingToRekening, applyPendingToRowOnly, applyPendingToYears, confirmAllUncertain, confirmClassificationCorrect, dismissVerwachteMatch, eigenNamen, eigenRekeningenExtra, eigenRekeningenGeladen, error, excludedManualFingerprints, fingerprintByTxId, handleidingJa, handleidingNee, handleidingVraag, helpPopupChapter, herroepControle, jumpToOverigFromModal, jumpToPersonenFromModal, keywordSuggestion, modus, openConfidenceLevel, openingBalanceCorrections, pendingCategoryChange, pendingCategoryPercentage, requestCategoryChange, reviewFileModal, sectionTabStyle, setAuditLog, setBevestigdeControles, setCategoryZakelijkPercentage, setEigenRekeningenExtra, setExcludedManualFingerprints, setHelpPopupChapter, setKeywordSuggestion, setManualWizardOpen, setOpenConfidenceLevel, setOpeningBalanceCorrection, setPendingCategoryChange, setReviewFileModal, setShowHelp, setShowOnverklaard, setWizardNaHelp, showHelp, showOnverklaard, snapshotBeforeAction, uncertainModalData, verwachteMatchSuggestie, volgendePending, wijzigGroep, wizardNaHelp, years }) {
  return (
    <>
    {showHelp && <HelpPanel {...helpVoorSoort(modus.soort)} onClose={() => { setShowHelp(false); if (wizardNaHelp) { setWizardNaHelp(false); setManualWizardOpen(true); } }} />}
    {handleidingVraag && <HandleidingVraag modus={handleidingVraag} onJa={handleidingJa} onNee={handleidingNee} />}
    
    {helpPopupChapter && <HelpPopupModal chapterKey={helpPopupChapter} chapters={helpVoorSoort(modus.soort).chapters} onClose={() => setHelpPopupChapter(null)} />}
    
    {pendingCategoryChange && (
      <CategoryChangeScopeModal
        pending={pendingCategoryChange}
        onApplyRow={applyPendingToRowOnly}
        onApplyAllYears={applyPendingToAllYears}
        onApplyRekening={applyPendingToRekening}
        onApplyYears={applyPendingToYears}
        onClose={() => setPendingCategoryChange(null)}
      />
    )}
    
    {pendingCategoryPercentage && (
      <CategoryPercentageScopeModal
        pending={pendingCategoryPercentage}
        onApplyActiveYear={() => {
          if (pendingCategoryPercentage.apply) { pendingCategoryPercentage.apply([pendingCategoryPercentage.activeYear]); volgendePending(); return; }
          setCategoryZakelijkPercentage(pendingCategoryPercentage.category, pendingCategoryPercentage.activeYear, pendingCategoryPercentage.percentage);
          volgendePending();
        }}
        onApplyAllYears={() => applyCategoryPercentageToYears(pendingCategoryPercentage.years)}
        onApplyYears={(selectedYears) => applyCategoryPercentageToYears(selectedYears)}
        onClose={() => {
          const c = pendingCategoryPercentage?.category;
          window.dispatchEvent(new CustomEvent("percentage-concept-terugzetten", { detail: { category: c } }));
          volgendePending();
        }}
      />
    )}
    
    {showOnverklaard && (
      <OnverklaardeOverboekingenModal
        items={aansluitControleInfo.onverklaard}
        toegelicht={aansluitControleInfo.toegelicht}
        buitenPeriode={aansluitControleInfo.buitenPeriode}
        eenzijdigTekst={aansluitControleInfo.eenzijdigTekst}
        onToelichten={(lijst, uitleg) => {
          setBevestigdeControles((prev) => { const next = { ...prev }; for (const x of lijst) next[x.sleutel] = { ...uitleg, t: Date.now() }; return next; });
          setAuditLog((prev) => [...prev, { t: Date.now(), label: `Niet-gekoppelde overboeking${lijst.length === 1 ? "" : "en"} toegelicht (${lijst.length}x): ${uitleg.redenTekst}${uitleg.notitie ? ` — ${uitleg.notitie}` : ""}` }].slice(-300));
        }}
        onHerroepToelichting={(sleutel) => { herroepControle(sleutel); setAuditLog((prev) => [...prev, { t: Date.now(), label: "Toelichting niet-gekoppelde overboeking ingetrokken" }].slice(-300)); }}
        diff={aansluitControleInfo.diffOpen}
        jaar={activeYear}
        onRequestChange={requestCategoryChange}
        bekendeIbans={[...eigenRekeningenGeladen.map((r) => r.iban), ...(eigenRekeningenExtra || []).map((r) => r?.iban).filter(Boolean)]}
        onEigenRekeningToevoegen={(iban, accountType) => {
          snapshotBeforeAction("Eigen rekening toegevoegd (niet-gekoppelde overboekingen)");
          setEigenRekeningenExtra((prev) => [...(prev || []).filter((r) => normKey(r?.iban || "") !== normKey(iban)), { iban, accountType }]);
        }}
        eigenNamen={eigenNamen}
        bekijken={aansluitControleInfo.tone !== "attention"}
        bekijkenTekst=""
        zijdeOntbreekt={aansluitControleInfo.zijdeOntbreekt}
        onClose={() => setShowOnverklaard(false)}
      />
    )}
    
    {openConfidenceLevel && uncertainModalData && (
      <UncertainTransactionsModal
        level={openConfidenceLevel}
        transactions={uncertainModalData.transactions}
        bulkCounts={uncertainModalData.bulkCounts}
        activeYear={activeYear}
        dossierJaren={years}
        onRequestChange={requestCategoryChange}
        onConfirmCorrect={confirmClassificationCorrect}
        onConfirmAll={confirmAllUncertain}
        onChangeGroup={wijzigGroep}
        onJumpToOverig={jumpToOverigFromModal}
        onJumpToPersonen={jumpToPersonenFromModal}
        onClose={() => setOpenConfidenceLevel(null)}
      />
    )}
    
    {keywordSuggestion && (
      <KeywordSuggestionModal
        suggestion={keywordSuggestion}
        onAccept={acceptKeywordSuggestion}
        onDismiss={() => setKeywordSuggestion(null)}
      />
    )}
    
    {verwachteMatchSuggestie && (
      <VerwachteMatchModal
        suggestie={verwachteMatchSuggestie}
        onAccept={acceptVerwachteMatch}
        onDismiss={dismissVerwachteMatch}
      />
    )}
    
    {/* release22V0 — de grote groene privacybalk is vervallen: dezelfde zin staat nu in de welkomstkaart (WelkomKaart.jsx) en linksonder in de zijbalk. */}
    
    {error && (
      <section className="rounded-xl border-2 border-rose-300 bg-rose-50 px-4 py-3 flex items-start gap-3" style={sectionTabStyle("overzicht")}>
        <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
        <p className="text-sm text-rose-900 whitespace-pre-line">{error}</p>
      </section>
    )}
    
    {reviewFileModal && (
      <RawFileReviewModal
        fileName={reviewFileModal}
        rawTx={allTransactions.filter((t) => t.source === reviewFileModal)}
        fingerprintByTxId={fingerprintByTxId}
        excludedManualFingerprints={excludedManualFingerprints}
        setExcludedManualFingerprints={setExcludedManualFingerprints}
        openingBalanceCorrection={openingBalanceCorrections[reviewFileModal]}
        onSetOpeningBalanceCorrection={setOpeningBalanceCorrection}
        onClose={() => setReviewFileModal(null)}
      />
    )}
    </>
  );
}
