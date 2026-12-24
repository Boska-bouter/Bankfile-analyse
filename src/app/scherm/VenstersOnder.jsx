// V4R8 — onderhoud (Boska 23-12): vensters onderaan de pagina (lening, lease, activa, dossier, zoeken, logboek, ongedaan maken). Letterlijk uit App.jsx gehaald; alle waarden komen als props binnen.
import { heeftKorPeriode, korOpDatum, korOpDag } from "../../tax/korPeriode.js";
import ConfirmDialog from "../../components/shared/ConfirmDialog.jsx";
import { rechtVoorSoort } from "../../modus/useDossierSoort.jsx";
import BegrippenModal from "../../components/shared/BegrippenModal.jsx";
import UndoToast from "../../components/shared/UndoToast.jsx";
import { lazyVenster } from "../lazyVenster.jsx";
const LoanDetailsModal = lazyVenster(() => import("../../components/loans/LoanDetailsModal.jsx"));
const FinancialLeaseDetailsModal = lazyVenster(() => import("../../components/loans/FinancialLeaseDetailsModal.jsx"));
const AutoOpDeZaakDetailsModal = lazyVenster(() => import("../../components/loans/AutoOpDeZaakDetailsModal.jsx"));
const ActivaDetailsModal = lazyVenster(() => import("../../components/loans/ActivaDetailsModal.jsx"));
const PriveMakenModal = lazyVenster(() => import("../../components/prive/PriveMakenModal.jsx"));
const HuishoudboekjeMakenModal = lazyVenster(() => import("../../components/huishoudboekje/HuishoudboekjeMakenModal.jsx"));
const ZakelijkMakenModal = lazyVenster(() => import("../../components/prive/ZakelijkMakenModal.jsx"));
const ZoekAllesModal = lazyVenster(() => import("../../components/shared/ZoekAllesModal.jsx"));
const WijzigingslogModal = lazyVenster(() => import("../../components/shared/WijzigingslogModal.jsx"));

export default function VenstersOnder({ accountTypeByFile, activaDetails, activaDetailsModalKey, activaSummary, auditLog, autoActivaDetails, autoWizardStatus, changesSinceExport, classified, confirmLeaseType, confirmedLeaseTypeKeys, dialog, dossierVensters, dossierWachtwoord, effectiveCategoryBtwRates, hbMakenOpen, isBigUndoLabel, korRegeling, lastActionSnapshot, lastExportAt, leaseDetails, leaseDetailsModalKey, leaseSummary, loadedProjectFileName, loanDetails, loanDetailsModalKey, loanSummary, maakHuishoudboekje, maakPrivedossier, maakZakelijkdossier, magHuishoudboekje, magUitgebreidAccount, manualWizardOpen, openLeaseWizard, openVragenWizard, parsedFiles, priveMakenOpen, rechtenPerSoort, removeManualLease, renderLeaseWizard, setActivaDetailField, setActivaDetails, setActivaDetailsModalKey, setActiveYear, setAutoActivaDetailsField, setDialog, setHbMakenOpen, setLastActionSnapshot, setLeaseDetailField, setLeaseDetailsModalKey, setLoanDetailField, setLoanDetailsModalKey, setPriveMakenOpen, setShowAutoActivaModal, setShowBegrippen, setShowLog, setShowZoek, setZakelijkMakenOpen, showAutoActivaModal, showBegrippen, showLog, showSetupWizard, showZoek, soortDossier, startOpslaan, stilleSnapshot, undoLastAction, years, zakelijkMakenOpen }) {
  return (
    <>
    {loanDetailsModalKey && loanSummary.find((l) => l.key === loanDetailsModalKey) && (
      <LoanDetailsModal
        loan={loanSummary.find((l) => l.key === loanDetailsModalKey)}
        details={loanDetails[loanDetailsModalKey]}
        onSave={setLoanDetailField}
        onClose={() => setLoanDetailsModalKey(null)}
      />
    )}
    
    {renderLeaseWizard({ leaseSummary, leaseDetails, confirmedLeaseTypeKeys, confirmLeaseType, setLeaseDetailField, setLeaseDetailsModalKey, removeManualLease })}
    
    {leaseDetailsModalKey && leaseSummary.find((l) => l.key === leaseDetailsModalKey) && (
      <FinancialLeaseDetailsModal
        lease={leaseSummary.find((l) => l.key === leaseDetailsModalKey)}
        details={leaseDetails[leaseDetailsModalKey]}
        onSave={setLeaseDetailField}
        onClose={() => setLeaseDetailsModalKey(null)}
        onOpenWizard={openLeaseWizard}
      />
    )}
    
    {showAutoActivaModal && (autoWizardStatus?.soort === "koop" || autoWizardStatus?.soort === "operational") && (
      <AutoOpDeZaakDetailsModal
        soort={autoWizardStatus.soort}
        details={autoActivaDetails}
        years={years}
        onSave={setAutoActivaDetailsField}
        onClose={() => setShowAutoActivaModal(false)}
      />
    )}
    
    {activaDetailsModalKey && activaSummary.find((a) => a.key === activaDetailsModalKey) && (
      <ActivaDetailsModal
        activum={activaSummary.find((a) => a.key === activaDetailsModalKey)}
        details={activaDetails[activaDetailsModalKey]}
        btwTarief={(() => { const a = activaSummary.find((x) => x.key === activaDetailsModalKey); return heeftKorPeriode() && a?.tx && !a.handmatig && korOpDatum(a.tx) ? 0 : effectiveCategoryBtwRates["Zakelijk - apparatuur/machines"] || 0; })()}
        kor={!!korRegeling && (!heeftKorPeriode() || (() => { const a = activaSummary.find((x) => x.key === activaDetailsModalKey); const d = String(activaDetails[activaDetailsModalKey]?.aanschafdatum || "").slice(0, 10); return a?.handmatig ? (d ? korOpDag(d) : false) : !!(a?.tx && korOpDatum(a.tx)); })())}
        onSave={setActivaDetailField}
        onClose={() => { const k = activaDetailsModalKey; setActivaDetailsModalKey(null); setActivaDetails((prev) => { if (!prev[k]?.nieuw) return prev; const next = { ...prev }; delete next[k]; return next; }); }}
      />
    )}
    
    <ConfirmDialog dialog={dialog} onClose={() => setDialog(null)} />
    {/* huishoudboekje-V1R3/V1R4 — vóór de dossiervensters, zodat het opslaanvenster er bovenop komt */}
    {/* beide-V13R7 — vóór de dossiervensters, zodat het opslaanvenster er bovenop komt */}
    {priveMakenOpen && (
      <PriveMakenModal
        mag={rechtVoorSoort(rechtenPerSoort, "prive", "eenvoudig", true)} magUitgebreid={rechtVoorSoort(rechtenPerSoort, "prive", "uitgebreid", magUitgebreidAccount)}
        huidigBestand={loadedProjectFileName}
        bestanden={parsedFiles.map((f) => ({ naam: f.fileName, zakelijk: accountTypeByFile[f.fileName] === "Zakelijk" }))}
        opgeslagen={changesSinceExport === 0 && !!lastExportAt} metWachtwoord={!!dossierWachtwoord}
        onOpslaan={startOpslaan} onClose={() => setPriveMakenOpen(false)}
        onMaak={() => maakPrivedossier({ weergave: rechtVoorSoort(rechtenPerSoort, "prive", "uitgebreid", magUitgebreidAccount) ? "uitgebreid" : "eenvoudig" })}
      />
    )}
    {hbMakenOpen && (
      <HuishoudboekjeMakenModal
        soortDossier={soortDossier} mag={magHuishoudboekje} huidigBestand={loadedProjectFileName}
        bestanden={parsedFiles.map((f) => ({ naam: f.fileName, zakelijk: accountTypeByFile[f.fileName] === "Zakelijk" }))}
        opgeslagen={changesSinceExport === 0 && !!lastExportAt} metWachtwoord={!!dossierWachtwoord}
        onOpslaan={startOpslaan} onMaak={maakHuishoudboekje} onClose={() => setHbMakenOpen(false)}
      />
    )}
    {zakelijkMakenOpen && (
      <ZakelijkMakenModal
        mag={rechtVoorSoort(rechtenPerSoort, "zakelijk", "eenvoudig", true)} magUitgebreid={rechtVoorSoort(rechtenPerSoort, "zakelijk", "uitgebreid", magUitgebreidAccount)}
        huidigBestand={loadedProjectFileName}
        bestanden={parsedFiles.map((f) => ({ naam: f.fileName }))}
        opgeslagen={changesSinceExport === 0 && !!lastExportAt} metWachtwoord={!!dossierWachtwoord}
        onOpslaan={startOpslaan} onClose={() => setZakelijkMakenOpen(false)}
        onMaak={() => maakZakelijkdossier({ weergave: rechtVoorSoort(rechtenPerSoort, "zakelijk", "uitgebreid", magUitgebreidAccount) ? "uitgebreid" : "eenvoudig" })}
      />
    )}
    {dossierVensters}
    
    {showZoek && <ZoekAllesModal transacties={classified} jaren={years} onClose={() => setShowZoek(false)} onGaNaarJaar={(j) => { setActiveYear(j); setShowZoek(false); }} />}
    {showBegrippen && <BegrippenModal onClose={() => setShowBegrippen(false)} />}
    {showLog && (
      <WijzigingslogModal
        log={auditLog}
        kanLaatsteTerugdraaien={!!lastActionSnapshot}
        laatsteLabel={lastActionSnapshot?.label}
        onTerugdraaien={() => { undoLastAction(); setShowLog(false); }}
        onClose={() => setShowLog(false)}
      />
    )}
    <UndoToast
      snapshot={(() => {
        const wizardOpenNu = showSetupWizard || manualWizardOpen || openVragenWizard;
        if (wizardOpenNu && lastActionSnapshot) stilleSnapshot.current = lastActionSnapshot;
        return lastActionSnapshot && !isBigUndoLabel(lastActionSnapshot.label) && !wizardOpenNu && lastActionSnapshot !== stilleSnapshot.current ? lastActionSnapshot : null;
      })()}
      onUndo={undoLastAction}
      onDismiss={() => setLastActionSnapshot(null)}
    />
    </>
  );
}
