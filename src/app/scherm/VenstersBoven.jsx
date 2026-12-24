// V4R8 — onderhoud (Boska 23-12): vensters bovenaan (bankkoppeling, beheer, categorieën, feedback, meerjaren, btw per kwartaal). Letterlijk uit App.jsx gehaald; alle waarden komen als props binnen.
import BankKoppelingModal from "../../components/upload/BankKoppelingModal.jsx";
import ConfirmDialog from "../../components/shared/ConfirmDialog.jsx";
import { nietBeschikbaar } from "../../dossier/useNoodmodus.jsx";
import FeedbackModal from "../../components/shared/FeedbackModal.jsx";
import { lazyVenster } from "../lazyVenster.jsx";
const BeheerRechtenModal = lazyVenster(() => import("../../components/beheer/BeheerRechtenModal.jsx"));
const CategoryOverviewModal = lazyVenster(() => import("../../components/shared/CategoryOverviewModal.jsx"));
const MultiYearModal = lazyVenster(() => import("../../components/modals/MultiYearModal.jsx"));
const QuarterlyBtwModal = lazyVenster(() => import("../../components/modals/QuarterlyBtwModal.jsx"));

export default function VenstersBoven({ activeYear, bankKoppeling, bankKoppelingen, businessAdvies, confirmPeriodeAsIs, costBreakdownByQuarter, costBreakdownByYear, dgaSalarisByYear, evVerloop, handleBankImport, ibStatus, indicatieTotaal, ingelogdAls, korJaarActief, korRegeling, kostenTotaalByYear, kwartaalStatus, movePeriodeToQuarter, nood, obIbSectionRef, parsedFiles, periodeSignalenActiefJaar, quarterlyBtwData, rcVerloop, rechtsvorm, setActiveYear, setBankKoppelingen, setHelpPopupChapter, setIbGedaan, setKwartaalStatusField, setShowBeheer, setShowCategoryOverview, setShowFeedback, setShowMultiYearModal, setShowQuarterlyBtwModal, setVpbGedaan, setZvwGedaan, showBeheer, showCategoryOverview, showFeedback, showMultiYearModal, showQuarterlyBtwModal, sluitBankKoppeling, volledigeJaren, voorlopigeAanslag, vpbStatus, yearlyOpenOB, yearlyProgress, yearlySummaries, years, zetAanvragen, zvwStatus }) {
  return (
    <>
    {bankKoppeling && (
      <BankKoppelingModal
        afronding={bankKoppeling}
        parsedFiles={parsedFiles}
        koppelingen={bankKoppelingen}
        onKoppelingen={setBankKoppelingen}
        onImport={handleBankImport}
        onClose={sluitBankKoppeling}
      />
    )}
    {showBeheer && nood.weg && <ConfirmDialog dialog={nietBeschikbaar("Beheer")} onClose={() => setShowBeheer(false)} />}
    {showBeheer && !nood.weg && <BeheerRechtenModal eigenEmail={ingelogdAls} onAanvragen={zetAanvragen} onClose={() => setShowBeheer(false)} />}
    {showCategoryOverview && <CategoryOverviewModal rechtsvorm={rechtsvorm} onClose={() => setShowCategoryOverview(false)} />}
    {showFeedback && nood.weg && <ConfirmDialog dialog={nietBeschikbaar("Hulpvraag of feedback")} onClose={() => setShowFeedback(false)} />}
    {showFeedback && !nood.weg && <FeedbackModal voorinvullen={typeof showFeedback === "object" ? showFeedback : null} onClose={() => setShowFeedback(false)} />}
    
    {/* v270 — Meerjarenoverzicht als pop-up i.p.v. permanent uitgeklapt onder de kaarten. */}
    {showMultiYearModal && (
      <MultiYearModal
        onClose={() => setShowMultiYearModal(false)}
        rechtsvorm={rechtsvorm}
        years={years}
        yearlySummaries={yearlySummaries}
        yearlyOpenOB={yearlyOpenOB}
        korRegeling={korRegeling}
        activeYear={activeYear}
        setActiveYear={setActiveYear}
        kostenTotaalByYear={kostenTotaalByYear}
        costBreakdownByYear={costBreakdownByYear}
        volledigeJaren={volledigeJaren}
        businessAdvies={businessAdvies}
        dgaSalarisByYear={dgaSalarisByYear}
        rcVerloop={rcVerloop}
        evVerloop={evVerloop}
        yearlyProgress={yearlyProgress}
        vpbStatus={vpbStatus}
        setVpbGedaan={setVpbGedaan}
        ibStatus={ibStatus}
        setIbGedaan={setIbGedaan}
        zvwStatus={zvwStatus}
        setZvwGedaan={setZvwGedaan}
        onOpenHelp={setHelpPopupChapter}
        voorlopigeAanslag={voorlopigeAanslag}
        indicatieTotaal={indicatieTotaal}
      />
    )}
    
    {/* v270 — BTW-aangifte per kwartaal als pop-up i.p.v. permanent uitgeklapt onder de kaarten. */}
    {showQuarterlyBtwModal && (
      <QuarterlyBtwModal
        onClose={() => setShowQuarterlyBtwModal(false)}
        activeYear={activeYear}
        years={years}
        onSelectYear={setActiveYear}
        korRegeling={korJaarActief}
        periodeSignalenActiefJaar={periodeSignalenActiefJaar}
        confirmPeriodeAsIs={confirmPeriodeAsIs}
        movePeriodeToQuarter={movePeriodeToQuarter}
        quarterlyBtwData={quarterlyBtwData}
        kwartaalStatus={kwartaalStatus}
        setKwartaalStatusField={setKwartaalStatusField}
        costBreakdownByQuarter={costBreakdownByQuarter}
        onOpenHelp={setHelpPopupChapter}
        obIbSectionRef={obIbSectionRef}
      />
    )}
    </>
  );
}
