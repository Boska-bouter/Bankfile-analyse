// V4R8 — onderhoud (Boska 23-12): rekeninghouder en de vragenlijsten (wizard zakelijk en privé). Letterlijk uit App.jsx gehaald; alle waarden komen als props binnen.
import RekeninghouderModal from "../../components/shared/RekeninghouderModal.jsx";
import EigenRekeningenPanel from "../../components/settings/EigenRekeningenPanel.jsx";
import { lazyVenster } from "../lazyVenster.jsx";
const PriveWizardModal = lazyVenster(() => import("../../components/prive/PriveWizardModal.jsx"));
const SetupWizardModal = lazyVenster(() => import("../../components/upload/SetupWizardModal.jsx"));

export default function WizardVensters({ accountTypeByFile, activaSummary, addBusinessExpenseKeywords, addBusinessKeywords, autoOpenLeaseWizard, autoWizardStatus, bankFileInputRef, bankkoppelingAan, basisvragenNietGestart, bestandInfo, bevestigdeControles, btwVerlegd, classified, dossierProfiel, eenvoudigActief, eenvoudigUitlegOpen, eigenNamen, eigenRekeningenExtra, eigenRekeningenGeladen, error, fileContinuity, heeftHolding, heeftVoorraad, importBezig, importHerladen, jaarvragenGesteld, korPeriode, korRegeling, kwartaalStatus, leaseControle, magUitgebreid, manualWizardOpen, modus, opdrachtgeversGevraagd, openBasisvragen, openVragenWizard, overigInkomenBox1, ownAccountByFile, parsedFiles, particulier, pasLeaseControleToe, pendingAccountFiles, pendingAccountTypeRef, pendingLeaseInvullenRef, priveAntwoorden, rechtsvorm, seedAutoStatusForAllYears, seedStartersaftrekStatus, seedWerkruimteStatus, seedZelfstandigenaftrekMap, seedZelfstandigenaftrekStatusForAllYears, setAccountType, setAutoWizardStatus, setBevestigdeControles, setBtwVerlegdWithUndo, setEigenNamen, setEigenRekeningVoorBestanden, setEigenRekeningenExtra, setHeeftHoldingWithUndo, setHeeftVoorraad, setIncomeBtwRateChoice, setKorRegelingWithUndo, setKwartaalStatusField, setManualWizardOpen, setOpenVragenWizard, setOverigInkomenBox1Met, setPriveAntwoorden, setRechtsvormWithUndo, setShowRekeninghouderModal, setShowSetupWizard, setVerwachteAOV, setVerwachteLease, setVerwachteLeaseOverig, setVerwachteLening, setZakelijkeSpaarRekening, showRekeninghouderModal, showSetupWizard, snapshotBeforeAction, startKoppelen, startOpslaan, startersaftrekStatus, verwachteAOV, verwachteLease, verwachteLeaseOverig, verwachteLening, voegActivaToe, weergave, werkruimteStatus, wizardQuarters, wizardSuggesties, years, zakelijkeSpaarRekening, zelfstandigenaftrekStatus, zetKorPeriodeWithUndo }) {
  return (
    <>
    {showRekeninghouderModal && (
      <RekeninghouderModal
        eigenNamen={eigenNamen}
        onSave={(v) => { snapshotBeforeAction("Rekeninghouder aangepast"); setEigenNamen(v); }}
        onClose={() => setShowRekeninghouderModal(false)}
      />
    )}
    
    {/* nieuw-V7R0 — in Eenvoudig eerst de uitleg lezen en sluiten; de wizard wacht zolang en komt daarna vanzelf. */}
    {(showSetupWizard || manualWizardOpen || openVragenWizard) && !(eenvoudigActief && eenvoudigUitlegOpen) && modus.wizard && (
      <PriveWizardModal
        wizard={modus.wizard}
        antwoorden={priveAntwoorden}
        setAntwoorden={(v) => { snapshotBeforeAction("Basisvraag beantwoord"); setPriveAntwoorden(v); }}
        eigenNamen={eigenNamen}
        setEigenNamen={(v) => { snapshotBeforeAction("Eigen naam ingevuld"); setEigenNamen(v); }}
        years={years}
        loadedFileNames={parsedFiles.map((f) => f.fileName)}
        eenvoudig={!magUitgebreid || weergave === "eenvoudig"}
        volledig={manualWizardOpen}
        alleenVragen={openVragenWizard && !manualWizardOpen && !showSetupWizard && !basisvragenNietGestart ? openBasisvragen.map((v) => v.key) : null}
        loadFilesFirst={parsedFiles.length === 0}
        onPickFiles={() => { pendingAccountTypeRef.current = modus.rekeningen.standaard; bankFileInputRef.current?.click(); }}
        onKoppelen={bankkoppelingAan ? startKoppelen : null}
        importBezig={importBezig}
        importFout={error}
        onSaveProject={startOpslaan}
        onClose={() => { setShowSetupWizard(false); setManualWizardOpen(false); setOpenVragenWizard(false); }}
        extraRekeningen={particulier ? (
          <EigenRekeningenPanel vasteSoort="Prive" uitleg={false} loadedAccounts={eigenRekeningenGeladen} eigenRekeningenExtra={eigenRekeningenExtra}
            onChange={(v) => { snapshotBeforeAction("Eigen rekeningen aangepast"); setEigenRekeningenExtra(v); }} classified={classified} />
        ) : null}
        eigenRekeningenExtra={eigenRekeningenExtra} setEigenRekeningenExtra={(v) => { snapshotBeforeAction("Eigen rekeningen aangepast"); setEigenRekeningenExtra(v); }}
      />
    )}
    {(showSetupWizard || manualWizardOpen || openVragenWizard) && !(eenvoudigActief && eenvoudigUitlegOpen) && !modus.wizard && (
      <SetupWizardModal
        eenvoudig={!magUitgebreid || weergave === "eenvoudig"}
        forceRechtsvormStep={manualWizardOpen}
        loadFilesFirst={parsedFiles.length === 0}
        loadedFileNames={parsedFiles.map((f) => f.fileName)}
        importBezig={importBezig}
        importFout={error}
        importHerladen={importHerladen}
        onPickFiles={() => { pendingAccountTypeRef.current = modus.rekeningen.standaard; bankFileInputRef.current?.click(); }}
        onKoppelen={bankkoppelingAan ? startKoppelen : null}
        alreadyEstablished={Object.keys(accountTypeByFile).length > 0 && jaarvragenGesteld && !openVragenWizard}
        pendingFileNames={pendingAccountFiles}
        onAccountTypeChoose={setAccountType}
        korRegeling={korRegeling}
        setKorRegeling={setKorRegelingWithUndo}
        korPeriode={korPeriode}
        setKorPeriode={zetKorPeriodeWithUndo}
        rechtsvorm={rechtsvorm}
        setRechtsvorm={setRechtsvormWithUndo}
        heeftHolding={heeftHolding}
        setHeeftHolding={setHeeftHoldingWithUndo}
        btwVerlegd={btwVerlegd}
        setBtwVerlegd={setBtwVerlegdWithUndo}
        onSetIncomeBtwRateChoice={setIncomeBtwRateChoice}
        quartersToAsk={wizardQuarters}
        kwartaalStatus={kwartaalStatus}
        setKwartaalStatusField={setKwartaalStatusField}
        fileContinuity={fileContinuity}
        ownAccountByFile={ownAccountByFile}
        bestandInfo={bestandInfo}
        accountTypeByFile={accountTypeByFile}
        onRekeningWijzig={setEigenRekeningVoorBestanden}
        alleenVragen={openVragenWizard && !manualWizardOpen && !showSetupWizard && !basisvragenNietGestart ? openBasisvragen.map((v) => v.key) : null}
        onSaveProject={startOpslaan}
        verwachteLease={verwachteLease}
        setVerwachteLease={(v) => { snapshotBeforeAction("Leaseauto-vraag beantwoord"); setVerwachteLease(v); }}
        verwachteLeaseOverig={verwachteLeaseOverig}
        setVerwachteLeaseOverig={(v) => { snapshotBeforeAction("Leaseobject-vraag beantwoord"); setVerwachteLeaseOverig(v); }}
        verwachteLening={verwachteLening}
        setVerwachteLening={(v) => { snapshotBeforeAction("Leningvraag beantwoord"); setVerwachteLening(v); }}
        verwachteAOV={verwachteAOV}
        setVerwachteAOV={(v) => { snapshotBeforeAction("AOV-vraag beantwoord"); setVerwachteAOV(v); }}
        autoWizardStatus={autoWizardStatus}
        setAutoWizardStatus={(v) => { snapshotBeforeAction("Auto-vraag beantwoord"); setAutoWizardStatus(v); }}
        years={years}
        onSeedAutoStatus={seedAutoStatusForAllYears}
        zelfstandigenaftrekStatus={zelfstandigenaftrekStatus}
        onSeedZelfstandigenaftrekStatus={seedZelfstandigenaftrekStatusForAllYears}
        onSeedZelfstandigenaftrekMap={seedZelfstandigenaftrekMap}
        suggesties={wizardSuggesties}
        startersaftrekStatus={startersaftrekStatus}
        onSeedStartersaftrekStatus={seedStartersaftrekStatus}
        werkruimteStatus={werkruimteStatus}
        onSeedWerkruimteStatus={seedWerkruimteStatus}
        overigInkomenBox1={overigInkomenBox1}
        onSetOverigInkomenBox1={setOverigInkomenBox1Met}
        activaGevraagd={!!bevestigdeControles.activaWizard}
        activaAantalBank={activaSummary.filter((a) => !a.handmatig).length}
        onActivaBeantwoord={(namen) => { setBevestigdeControles((p) => ({ ...p, activaWizard: true })); voegActivaToe(namen); }}
        heeftVoorraad={heeftVoorraad}
        setHeeftVoorraad={(v) => { snapshotBeforeAction("Voorraadvraag beantwoord"); setHeeftVoorraad(v); }}
        eigenNamen={eigenNamen}
        setEigenNamen={(v) => { snapshotBeforeAction("Eigen naam ingevuld"); setEigenNamen(v); }}
        eigenRekeningenExtra={eigenRekeningenExtra}
        setEigenRekeningenExtra={(v) => { snapshotBeforeAction("Andere eigen rekening ingevuld"); setEigenRekeningenExtra(v); }}
        zakelijkeSpaarRekening={zakelijkeSpaarRekening}
        setZakelijkeSpaarRekening={(v) => { snapshotBeforeAction("Zakelijke spaarrekening ingevuld"); setZakelijkeSpaarRekening(v); }}
        opdrachtgeversGevraagd={opdrachtgeversGevraagd}
        dossierProfiel={dossierProfiel}
        leaseControle={leaseControle ? { ...leaseControle, onToepassen: pasLeaseControleToe } : null}
        onAddBusinessKeywords={addBusinessKeywords}
        onAddBusinessExpenseKeywords={addBusinessExpenseKeywords}
        onClose={() => {
          setShowSetupWizard(false); setManualWizardOpen(false); setOpenVragenWizard(false);
          // release21V6 — "na de wizard meteen de contractgegevens invullen" (lease-controle)
          if (pendingLeaseInvullenRef.current) { pendingLeaseInvullenRef.current = false; setTimeout(() => autoOpenLeaseWizard(), 400); }
        }}
      />
    )}
    </>
  );
}
