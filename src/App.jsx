import { markeerOmzetViaRekening } from "./classification/omzetViaRekening.js";
import { kmBekend, kmMaxVoorJaar } from "./tax/kmVergoeding.js";
import { useCallback, useEffect, useMemo, useRef, useState, startTransition } from "react";
import { balansSleutel, haalMeldingen } from "./reports/aangiftevoorstel.js";
import PriveMakenModal from "./components/prive/PriveMakenModal.jsx";
import ZakelijkMakenModal from "./components/prive/ZakelijkMakenModal.jsx";
import { AlertCircle, Loader2, ListTree, MessageSquare } from "lucide-react";
import BeheerRechtenModal from "./components/beheer/BeheerRechtenModal.jsx";
import BankKoppelingModal, { rondKoppelingAf } from "./components/upload/BankKoppelingModal.jsx";
import { INTRA_FILE_BALANCE_THRESHOLD, classifyContinuityGap, saldoControleSleutel } from "./importers/transactions.js";
import TabPijlen from "./components/shared/TabPijlen.jsx";
import OnverklaardeOverboekingenModal from "./components/dashboard/OnverklaardeOverboekingenModal.jsx";
import { categorieLabel, mainCategoryOf, DEFAULT_RULES, DEFAULT_FIXED_CATEGORIES, MAIN_CATEGORY_ORDER, subtypesForMainCategory, setActieveRechtsvorm, fiscalTreatmentOf, setKorFiscaal } from "./classification/categories.js";
import { registerKorPeriode, korPeriodeSleutel, heeftKorPeriode, korOpDatum, korOpDag, korVoorObBetaling, korHeelJaar, korInKwartaal, korGrensOverschrijding } from "./tax/korPeriode.js";
import { DEFAULT_BTW_RATES, EMPTY_BTW_RATES, DEFAULT_VOORBELASTING_EXCLUDED, FIXED_BTW_RATE_CATEGORIES, computeBtw } from "./tax/btw.js";
import { registerActivaBtw, lijktInclusiefBtw } from "./tax/activaBtw.js";
import { registerKia, kiaVoorJaar, kiaJaren, kiaSleutel } from "./tax/kia.js";
import { registerBuitenlandBtw, buitenlandOverzicht, korVerlegdOverzicht } from "./tax/buitenlandBtw.js";
import { registerTariefInstellingen, registerGiften, registerStakingswinst, VERKOOP_ONDERNEMING, nogTeOntvangenBoeking } from "./tax/incomeTax.js";
import { laatsteJaarTotalen, rekeningenZonderSaldo } from "./reports/aangiftevoorstel.js";
import { laatsteJaarTotalenBv } from "./reports/aangiftevoorstel-bv.js";
import { useLoansAndLease } from "./hooks/useLoansAndLease.js";
import { counterpartyKey, normKey, extractKeywordCandidate, kenmerkendeWoorden, korteJaren, normalizePersonName, extractRecurringName } from "./utils/normalization.js";
import { markeerKleineBedragen, kleinOverzicht, kleineGroepen } from "./classification/kleineBedragen.js";
import KleineBedragen from "./components/review/KleineBedragen.jsx";
import { makeUndoWrapped } from "./utils/withUndo.js";
import { loadPersistedParsedFiles, loadPersistedSettings } from "./storage/projectStorage.js";
import { useDashboardCards } from "./cards/useDashboardCards.jsx";
import { useControlerenDashboardCards } from "./cards/useControlerenDashboardCards.jsx";
import { useInstellingenDashboardCards } from "./cards/useInstellingenDashboardCards.jsx";
import { useControlerenCardGroups } from "./cards/useControlerenCardGroups.jsx";
import { useInstellingenCardGroups } from "./cards/useInstellingenCardGroups.jsx";
import { bouwDossierProfiel } from "./dossier/dossierProfiel.js";
import { useClassified } from "./calc/useClassified.jsx";
import { useAutomatischeHerkenningItems } from "./calc/useAutomatischeHerkenningItems.jsx";
import { useAangifteOpenPunten } from "./calc/useAangifteOpenPunten.jsx";
import { useWorkflowSteps } from "./calc/useWorkflowSteps.jsx";
import { useAlleStappen } from "./calc/useAlleStappen.jsx";
import { telAanvullend } from "./calc/aanvullendTelling.js"; // V3R7
import { WERKRUIMTE_CATEGORIEEN, werkruimteSoorten, werkruimteUitWizard, vulWerkruimteJaren, WERKRUIMTE_STANDAARD } from "./tax/werkruimte.js";
import { OpslaanHerinneringBalk } from "./dossier/useOpslaanHerinnering.jsx";
import { SessieBalk } from "./dossier/useSessieWaarschuwing.jsx";
import { zetDossierTerug } from "./dossier/dossierVelden.js";
import { useTodoItems } from "./dossier/useTodoItems.jsx";
import ConfirmDialog from "./components/shared/ConfirmDialog.jsx";
import UndoToast from "./components/shared/UndoToast.jsx";
import { berekenDekking, vindTerugkerendeInconsistenties, vindJaarSprongen, vindInkomstenInKosten, vindUitgavenAlsOmzet, vindDubbeleBetalingen, vindGroeiendeBtwSchuld, vindLeaseSignalen } from "./tax/controleSuggesties.js";
import { berekenJaarPeriodes } from "./utils/periode.js";
import ZoekAllesModal from "./components/shared/ZoekAllesModal.jsx";
import BegrippenModal from "./components/shared/BegrippenModal.jsx";
import RouteBalk from "./components/dashboard/RouteBalk.jsx";
import WijzigingslogModal from "./components/shared/WijzigingslogModal.jsx";
import HelpPanel from "./components/shared/HelpPanel.jsx";
import FeedbackModal from "./components/shared/FeedbackModal.jsx";
import VoorwaardenScherm from "./components/shared/VoorwaardenScherm.jsx";
import { useVoorwaarden } from "./dossier/useVoorwaarden.js";
import { helpVoorSoort } from "./content/helpPrive.jsx";
import TarievenJaarEditor from "./components/overview/TarievenJaarEditor.jsx";
import { PRIVE_TARIEF_GROEPEN, resolvePriveTarief, priveTarievenStatus } from "./modus/prive/tarievenEditor.js";
import { APP_RELEASE } from "./version.js";
import { VEILIG_KORT } from "./content/veiligheid.jsx";
import HelpPopupModal from "./components/shared/HelpPopupModal.jsx";
import CategoryChangeScopeModal from "./components/shared/CategoryChangeScopeModal.jsx";
import CategoryPercentageScopeModal from "./components/shared/CategoryPercentageScopeModal.jsx";
import SetupWizardModal from "./components/upload/SetupWizardModal.jsx";
import PriveWizardModal from "./components/prive/PriveWizardModal.jsx";
import PriveOverzicht from "./components/prive/PriveOverzicht.jsx";
import PriveUitkomstEenvoudig from "./components/prive/PriveUitkomstEenvoudig.jsx";
import { PRIVE_EENVOUDIG } from "./modus/prive/eenvoudig.js";
import { buildBudgetRapportHtml, exportPriveExcel } from "./reports/prive/budgetRapport.js";
import { buildHuishoudRapportHtml, exportHuishoudExcel } from "./reports/huishoudboekje/huishoudRapport.js";
import { voorladenExcel } from "./importers/excel.js";
import { periodesPerSoort, gezamenlijkePeriode } from "./calc/periodeDekking.js";
import OpenBasisvragenCard from "./components/dashboard/OpenBasisvragenCard.jsx";
import WelkomKaart from "./components/dashboard/WelkomKaart.jsx";
import VastgelegdeBasisgegevens from "./components/dashboard/VastgelegdeBasisgegevens.jsx";
import { computeWizardSuggesties } from "./utils/wizardSuggesties.js";
import RekeninghouderModal from "./components/shared/RekeninghouderModal.jsx";
import { factuurjaarOverzicht, jaarUitOmschrijving } from "./classification/factuurjaar.js";
import OnzekerhedenPanel from "./components/overview/OnzekerhedenPanel.jsx";
import AangifteYearPickerModal from "./components/modals/AangifteYearPickerModal.jsx";
import InkomenPerMaandModal from "./components/modals/InkomenPerMaandModal.jsx";
import MultiYearModal from "./components/modals/MultiYearModal.jsx";
import { lijstPrivegebruikAutos, zetPrivegebruikKeuze } from "./tax/privegebruikAuto500.js";
import { autoJaren, leaseWaarschuwingen } from "./tax/eenvoudigLease.js";
import JaarKeuzelijsten from "./components/dashboard/JaarKeuzelijsten.jsx";
import QuarterlyBtwModal from "./components/modals/QuarterlyBtwModal.jsx";
import BvSignaleringPanel from "./components/overview/BvSignaleringPanel.jsx";
import HoldingBoekingenPanel from "./components/overview/HoldingBoekingenPanel.jsx";
import SectionCardGrid from "./components/dashboard/SectionCard.jsx";
import AppSidebar from "./components/dashboard/AppSidebar.jsx";
import EenvoudigeApp from "./components/eenvoudig/EenvoudigeApp.jsx";
import ModusKeuze from "./components/eenvoudig/ModusKeuze.jsx";
import OmzettenUitgebreid from "./components/eenvoudig/OmzettenUitgebreid.jsx";
import BasisvragenEenvoudig from "./components/eenvoudig/BasisvragenEenvoudig.jsx";
import MogelijkeEigenRekeningen from "./components/shared/MogelijkeEigenRekeningen.jsx";
import { uitloggen, useMagUitgebreid } from "./dossier/useRol.js";
import { useModus, isParticulier } from "./modus/index.js";
import HuishoudboekjeOverzicht from "./components/huishoudboekje/HuishoudboekjeOverzicht.jsx";
import { rechtVoorSoort } from "./modus/useDossierSoort.jsx";
import HuishoudboekjeMakenModal from "./components/huishoudboekje/HuishoudboekjeMakenModal.jsx";
import { useCategorieProfiel } from "./modus/useCategorieProfiel.jsx";
import { setBranche, setZakelijkVanPrive } from "./classification/branche.js";
import { useGedeeldeNamenLijst, useNamenTerugsturen, useNamenOpzoeken, stuurNamenToestemming } from "./dossier/useGedeeldeNamen.js";
import { zetOpgeslagenUitkomsten, opgeslagenUitkomstenBij } from "./classification/gedeeldeNamen.js";
import { useToonFijn } from "./utils/useToonFijn.js";
import DashboardHeader from "./components/dashboard/DashboardHeader.jsx";
import NextStepCard from "./components/dashboard/NextStepCard.jsx";
import DetailsPanel from "./components/dashboard/DetailsPanel.jsx";
import YearDropdown from "./components/dashboard/YearDropdown.jsx";
import UncertainTransactionsModal from "./components/dashboard/UncertainTransactionsModal.jsx";
import DuplicateGroupDetailModal from "./components/dashboard/DuplicateGroupDetailModal.jsx";
import KeywordSuggestionModal from "./components/shared/KeywordSuggestionModal.jsx";
import VerwachteMatchModal from "./components/shared/VerwachteMatchModal.jsx";
import CategoryOverviewModal from "./components/shared/CategoryOverviewModal.jsx";
import UpdateAvailableBanner from "./components/shared/UpdateAvailableBanner.jsx";
import { useVersionCheck } from "./hooks/useVersionCheck.js";
import { openVasteLastenPaneel } from "./components/settings/FixedCategoriesPanel.jsx";
import { effectieveStartersaftrekStatus } from "./tax/startersaftrekToets.js";
import LoanDetailsModal from "./components/loans/LoanDetailsModal.jsx";
import { useLeaseWizardOpening } from "./hooks/useLeaseWizardOpening.jsx";
import FinancialLeaseDetailsModal from "./components/loans/FinancialLeaseDetailsModal.jsx";
import AutoOpDeZaakDetailsModal from "./components/loans/AutoOpDeZaakDetailsModal.jsx";
import EigenRekeningenPanel from "./components/settings/EigenRekeningenPanel.jsx";
import { waarheenSleutel } from "./reports/balansPosten.js";
import { abonnementRegels, aflopendeAbonnementen } from "./content/abonnement.js";
import HandleidingVraag from "./components/shared/HandleidingVraag.jsx";
import { useRapporten } from "./reports/useRapporten.jsx";
import { useNoodmodus, NoodmodusBalk, nietBeschikbaar } from "./dossier/useNoodmodus.jsx";
import { useDossierBestand } from "./dossier/useDossierBestand.jsx";
import ActivaDetailsModal from "./components/loans/ActivaDetailsModal.jsx";
import RawFileReviewModal from "./components/upload/RawFileReviewModal.jsx";
import { exportExcel, exportCsv } from "./reports/excelExport.js";
import { printHtmlDocument } from "./reports/printReport.js";
import { downloadRapport } from "./reports/download.js";
import { suggestLeaseMerges, leaseKeyVanTx } from "./tax/loanAmortization.js";
import { BANKKOPPELING_STATUS } from "./content/bankkoppelingStatus.jsx";
import { tarievenHerinnering } from "./tax/tarievenLaden.js";
import { metRapportKop, registreerRapportKop } from "./reports/rapportKop.js";
import { PRIVACY_LABEL, PRIVACY_TITEL } from "./content/privacy.jsx";
import CategorieEnDetail from "./components/review/CategorieEnDetail.jsx";
import { useCategorieWijziging } from "./review/useCategorieWijziging.jsx";
import { useTransacties } from "./calc/useTransacties.jsx";
import { useBestandenInlezen } from "./dossier/useBestandenInlezen.jsx";
import { useAutomatischBewaren } from "./dossier/useAutomatischBewaren.jsx";

// nieuw-V3R8 — terugkeer van de bank na het geven van toestemming (/bank/terug?code=…&state=…). Eén keer bij het
// laden lezen en de adresbalk meteen opschonen, zodat de eenmalige code niet in de geschiedenis blijft staan.
const BANK_TERUG = (() => {
  if (typeof window === "undefined" || window.location.pathname !== "/bank/terug") return null;
  const q = new URLSearchParams(window.location.search);
  window.history.replaceState(null, "", "/");
  // beide-V3R4 — ?klaar=1: de Worker heeft de koppeling al afgerond en klaargezet (zie worker/bank.js, bankTerugRoute).
  return { klaar: q.get("klaar") === "1", code: q.get("code"), state: q.get("state"), error: q.get("error_description") || q.get("error") };
})();
let bankTerugAfgehandeld = false;
// beide-V3R4 — welk soort dossier (zakelijk/privé) open stond toen het koppelvenster openging. Na de terugkeer van de
// bank herlaadt de pagina; zonder bewaard dossier (nieuw, nog niets geladen) gaat de app daarmee verder in plaats
// van het beginscherm te tonen, waar het koppelvenster niet kan verschijnen.
const BANK_DOSSIER_KEY = "bankoverzicht:bankkoppeling-dossier";
const leesBankDossier = () => { try { return JSON.parse(sessionStorage.getItem(BANK_DOSSIER_KEY) || "null"); } catch { return null; } };

// ---------------------------------------------------------------------------
// Dit is de functionele schil (upload, tabbladen, dashboard, alle panelen) rond de
// logicalagen: importers/ (inlezen en aansluiting tussen bestanden), classification/
// (categoriseren van transacties), tax/ (BTW/IB/Vpb-berekeningen), storage/
// (project opslaan/laden), utils/. De reports/-map bouwt de downloadbare/printbare
// Indicatieve aangifteberekening (zzp en BV) uit diezelfde tax/-berekeningen.
// ---------------------------------------------------------------------------

import { NIET_IN_EENVOUDIG, BASISVRAGEN_EENVOUDIG_KEYS, MOBIEL_CATS, MOBIEL_LABEL, PRIVE_ONLY_HUISVESTING_STANDAARD_NUL, ZAKELIJKE_SPIEGEL_CATEGORIEEN } from "./app/constanten.js";
import { useDossierVoortgang } from "./app/useDossierVoortgang.jsx";
import { useRekeningOverzicht } from "./app/useRekeningOverzicht.jsx";
import { useJaarGroepen } from "./app/useJaarGroepen.jsx";
import { useActivaActies } from "./app/useActivaActies.jsx";
import { useLeningActies } from "./app/useLeningActies.jsx";
import { useReviewActies } from "./app/useReviewActies.jsx";
import { useInstellingenActies } from "./app/useInstellingenActies.jsx";

export default function App() {
  // nieuw-V1R0 — namen die een uitgeplaatst onderdeel nodig heeft maar die App pas later maakt (zie de use…-bestanden).
  const appLaat = useRef({}).current;
  useToonFijn(); // V82 — herrender bij de schakelaar "fijne categorieën"
  const [parsedFiles, setParsedFiles] = useState([]);
  const [accountTypeByFile, setAccountTypeByFile] = useState({});
  const [categoryRules, setCategoryRules] = useState(DEFAULT_RULES);
  const [overridesByCounterparty, setOverridesByCounterparty] = useState({});
  const [overridesByRow, setOverridesByRow] = useState({});
  const [categoryBtwRates, setCategoryBtwRates] = useState(DEFAULT_BTW_RATES);
  const [btwVerlegd, setBtwVerlegd] = useState(null); // null = nog niet gevraagd
  const [korRegeling, setKorRegeling] = useState(null); // null = nog niet gevraagd
  // V3R5 — KOR per periode (tax/korPeriode.js): null = geen periode opgegeven (KOR geldt dan voor alle jaren, zoals vóór V3R5).
  const [korPeriode, setKorPeriode] = useState(null);
  // null = nog niet gevraagd (nieuw project); "zzp" | "bv". Bij het laden van bestaande
  // instellingen/dossierbestanden die dit veld nog niet kennen (van vóór deze functie), wordt dit
  // altijd direct op "zzp" gezet — nooit null — zodat bestaande zzp-gebruikers deze vraag nooit te
  // zien krijgen en al hun bestaande gedrag exact hetzelfde blijft. Zie resolveRechtsvorm hieronder.
  const [rechtsvorm, setRechtsvorm] = useState(null);
  // beide-V1R0 — soort van het dossier: "zakelijk" of "prive" (ligt vast bij het aanmaken). Zie src/modus/.
  const [soortDossier, setSoortDossier] = useState("zakelijk");
  const modus = useModus(soortDossier);
  // huishoudboekje-V1R0 — privé en Huishoudboekje delen de privérekeningen en eigen rekeningen; alleen privé rekent belasting.
  const particulier = isParticulier(soortDossier);
  const huishoudboekje = modus.berekening === "huishoudboekje";
  // beide-V1R7 (fase 4) — antwoorden uit de privéwizard (modus/prive/wizard.js), één object per dossier.
  const [priveAntwoorden, setPriveAntwoorden] = useState({});
  setActieveRechtsvorm(rechtsvorm); // release30V6 — BV-categorieën alleen in keuzelijsten bij een BV
  // null = nog niet gevraagd, alleen relevant zolang rechtsvorm === "bv". Zie resolveHeeftHolding.
  const [heeftHolding, setHeeftHolding] = useState(null);
  // Handmatig ingevoerde boekingen van de holding zelf — géén los bankbestand/eigen classificatie
  // (dat vraagt een veel grotere uitbreiding, zie het bouwplan). { "2025": { kapitaalstorting,
  // dividendOntvangen } }. Alleen gebruikt als heeftHolding === true, puur om te vergelijken met
  // de al berekende bedragen aan de kant van de werkmaatschappij (Kapitaalstorting/
  // Dividenduitkering-categorieën) — een simpele controle, geen eigen boekhouding.
  const [holdingBoekingen, setHoldingBoekingen] = useState({});
  // v282 — open/dicht-stand van HoldingBoekingenPanel, nu hier (i.p.v. lokaal in dat paneel) zodat
  // de holding-samenvattingskaart in DetailsPanel.jsx ("Bewerken") 'm kan openklappen.
  const [showHoldingBoekingen, setShowHoldingBoekingen] = useState(false);
  const [excludedDuplicateFingerprints, setExcludedDuplicateFingerprints] = useState([]);
  const [dismissedDuplicateNotice, setDismissedDuplicateNotice] = useState(false);
  // v243 — null = "auto", zelfde patroon als showPersonReview/showOverigReview hieronder.
  const [showDuplicateDetails, setShowDuplicateDetails] = useState(null);
  // v246 — de "geen duplicaten, maar wel dezelfde datum/bedrag/omschrijving"-lijst (confirmedSeparateGroups)
  // stond altijd volledig uitgeklapt zodra de Duplicaten-sectie open was, óók als het er honderd waren —
  // dat overschaduwde de échte duplicaten die nog aandacht nodig hebben. Nu staat die lijst standaard
  // ingeklapt onder een eigen knopje, puur ter info/naslag.
  const [showConfirmedSeparateDuplicates, setShowConfirmedSeparateDuplicates] = useState(false);
  const [excludedManualFingerprints, setExcludedManualFingerprints] = useState([]);
  // v203: vrije toelichtingstekst per transactie (bijv. "naheffing Q2 2025 LB"), voor als de
  // bank-omschrijving zelf niet duidelijk genoeg is. Gesleuteld op dezelfde inhoud-gebaseerde
  // "fingerprint" als excludedManualFingerprints hierboven (niet het technische, sessie-gebonden
  // tx.id) — zie duplicates.js — zodat een toelichting ook na herladen van het project blijft staan.
  const [transactionNotes, setTransactionNotes] = useState({}); // { [fingerprint]: string }
  const [reviewFileModal, setReviewFileModal] = useState(null);
  // v237 — houdt bij welke groep "mogelijk dubbele transacties" de gebruiker in detail wil vergelijken
  // (originele regels naast elkaar, incl. IBAN/volledige omschrijving/saldo per bestand).
  const [duplicateDetailGroup, setDuplicateDetailGroup] = useState(null);
  const [openingBalanceCorrections, setOpeningBalanceCorrections] = useState({}); // { fileName: number }
  const [voorlopigeAanslag, setVoorlopigeAanslag] = useState({}); // nieuw-V10R0 — { jaar: { ib, zvw, betaald } }
  const [gedeeldeUitkomsten, setGedeeldeUitkomsten] = useState({}); // V2R5 — uitkomsten gedeelde namenlijst/AI, vast in het dossier
  const [beginsaldoZakelijk, setBeginsaldoZakelijk] = useState({}); // nieuw-V9R0 — { rekening: { jaar, bedrag } } voor bankbestanden zonder saldo
  const [businessKeywords, setBusinessKeywords] = useState([]);
  const [businessExpenseKeywords, setBusinessExpenseKeywords] = useState([]);
  const [reviewedIncomeKeys, setReviewedIncomeKeys] = useState([]);
  const [reviewedPersonKeys, setReviewedPersonKeys] = useState([]);
  const [reviewedOverigKeys, setReviewedOverigKeys] = useState([]);
  const [kwartaalStatus, setKwartaalStatus] = useState({});
  const [voorbelastingExcluded, setVoorbelastingExcluded] = useState(DEFAULT_VOORBELASTING_EXCLUDED);
  const [fixedCategories, setFixedCategories] = useState(DEFAULT_FIXED_CATEGORIES);
  const [ibStatus, setIbStatus] = useState({}); // { "2025": { gedaan: bool } }
  const [zvwStatus, setZvwStatus] = useState({}); // { "2025": { gedaan: bool } }
  // v285 — BV-equivalent van ibStatus/zvwStatus hierboven: een BV kent geen IB/Zvw (dat bestaat
  // alleen voor een zzp/eenmanszaak), maar wel een jaarlijkse Vpb-aangifte — dit vinkje vervangt
  // ibStatus/zvwStatus in de "Werkelijke aangifte"-telling (yearlyProgress) zodra rechtsvorm "bv" is.
  const [vpbStatus, setVpbStatus] = useState({}); // { "2025": { gedaan: bool } }
  // { "2025": "ja" | "nee" | "onbekend" } — ontbrekend jaar = niet aangegeven; wat dat dan betekent
  // hangt af van zaLegacyJaDefault hieronder.
  const [zelfstandigenaftrekStatus, setZelfstandigenaftrekStatusState] = useState({});
  // Een onbeantwoord urencriterium-jaar stilzwijgend met "ja" (zelfstandigenaftrek toegepast) laten
  // rekenen is veilig voor bestaande dossiers wier cijfers daarmee niet met terugwerkende kracht
  // veranderen, maar geeft een verkeerde indruk aan een gebruiker die nog niets heeft ingevuld.
  // true = dit gedrag behouden (default bij het LADEN van een dossierbestand van vóór deze regel
  // bestond, zie loadProjectFile hieronder); false = een
  // onbeantwoord jaar toont voortaan beide scenario's naast elkaar, net als een expliciete
  // "Onbekend"-keuze — de default voor een gloednieuw dossier (nog nooit een project geladen).
  // Zie resolveZelfstandigenaftrekStatusForYear in tax/incomeTax.js.
  const [zaLegacyJaDefault, setZaLegacyJaDefault] = useState(false);
  // { "2025": "ja" | "nee" } — ontbrekend jaar = niet aangegeven, geen startersaftrek toegepast.
  const [startersaftrekStatus, setStartersaftrekStatusState] = useState({});
  // release20V3 — soort ruimte per jaar voor huur/energie/gemeentelijke lasten: bedrijfsruimte | zelfstandig | niet_zelfstandig.
  const [werkruimteStatus, setWerkruimteStatusState] = useState({});
  // nieuw-V1R01 — weergave per dossier: "uitgebreid" (zoals altijd) of "eenvoudig" (vier stappen voor niet-deskundigen).
  const [weergave, setWeergave] = useState("uitgebreid");
  const { mag: magUitgebreidAccount, email: ingelogdAls, status: rolStatus, koppelen: magKoppelenAccount, bankkoppeling: bankkoppelingAan, beheerder: isBeheerder, aanvragen: openAanvragen, aanvraag: eigenAanvraag, inlog: inlogModus, voorwaarden: voorwaardenServer, voorwaardenPrive: voorwaardenPriveServer, soorten: rechtenPerSoort, geldigTot: abonnementTot, zetAanvragen, namenToestemming, zetNamenToestemming, namenAi } = useMagUitgebreid(); // nieuw-V2R0 — lijst AccessAll in de Worker
  // beide-V1R2 — Uitgebreid en de bankkoppeling gelden per soort abonnement (zakelijk/privé), dus voor de soort van dit dossier.
  const [eenvoudigUitlegOpen, setEenvoudigUitlegOpen] = useState(false); // nieuw-V7R0 — welkomstuitleg Eenvoudig staat open
  const magUitgebreid = rechtVoorSoort(rechtenPerSoort, soortDossier, "uitgebreid", magUitgebreidAccount);
  // beide-V2R6 — het abonnement, zichtbaar in de zijbalk en in Eenvoudig.
  const abonnement = useMemo(() => abonnementRegels({ soorten: rechtenPerSoort, mag: magUitgebreidAccount, koppelen: magKoppelenAccount, geldigTot: abonnementTot, beheerder: isBeheerder }),
    [rechtenPerSoort, magUitgebreidAccount, magKoppelenAccount, abonnementTot, isBeheerder]);
  // beide-V7R3 — melding als een abonnement binnen 10 dagen afloopt, met de knop om te verlengen (wegklikken = deze sessie).
  const aflopend = useMemo(() => aflopendeAbonnementen(rechtenPerSoort, { beheerder: isBeheerder }), [rechtenPerSoort, isBeheerder]);
  const [aflopendWeg, setAflopendWeg] = useState(false);
  // beide-V7R9 — noodmodus: server (Cloudflare) niet bereikbaar? Dan opent de app uit de bewaarde kopie (src/noodmodus/sw.js)
  // en meldt dat met een balk; wat de server nodig heeft, geeft dan een korte uitleg in plaats van een foutpagina.
  const nood = useNoodmodus();
  const naarServer = (url, wat) => { if (nood.weg) setDialog(nietBeschikbaar(wat)); else window.location.href = url; };
  const naarAbonnementen = () => naarServer("/aanmelden", "Aanmelden");
  const magKoppelen = rechtVoorSoort(rechtenPerSoort, soortDossier, "koppelen", magKoppelenAccount);
  // huishoudboekje-V1R5 — kleur per soort dossier: data-soort op <html> stuurt de actiekleur (src/index.css).
  useEffect(() => {
    try { document.documentElement.dataset.soort = soortDossier === "prive" || soortDossier === "huishoudboekje" ? soortDossier : "zakelijk"; } catch { /* geen document */ }
  }, [soortDossier]);
  // huishoudboekje-V1R3 — wie ook het Huishoudboekje heeft, ziet een privédossier desgewenst als Huishoudboekje en kan van
  // een zakelijk of privédossier een Huishoudboekje maken (wens Boska 2-11).
  const magHuishoudboekje = rechtVoorSoort(rechtenPerSoort, "huishoudboekje", "eenvoudig", false);
  const [alsHuishoudboekje, setAlsHuishoudboekjeState] = useState(() => { try { return localStorage.getItem("weergave-huishoudboekje") === "1"; } catch { return false; } });
  const setAlsHuishoudboekje = (v) => { setAlsHuishoudboekjeState(v); try { localStorage.setItem("weergave-huishoudboekje", v ? "1" : "0"); } catch { /* geen opslag */ } };
  const hbWeergave = soortDossier === "prive" && magHuishoudboekje && alsHuishoudboekje;
  const [hbMakenOpen, setHbMakenOpen] = useState(false);
  // nieuw-V1R02 — bij een nieuw dossier eerst kiezen: eenvoudig of uitgebreid (zie ModusKeuze.jsx).
  const [modusKeuzeOpen, setModusKeuzeOpen] = useState(false);
  const [basisEenvoudigOpen, setBasisEenvoudigOpen] = useState(false);
  // nieuw-V1R09 — uitkomst per jaar op het moment dat je Eenvoudig verliet; terug in Eenvoudig zie je wat er sindsdien veranderde.
  const [eenvoudigGezien, setEenvoudigGezien] = useState({});
  const [overgeslagenMelding, setOvergeslagenMelding] = useState(false);
  const [omzetVraag, setOmzetVraag] = useState(null); // beide-V3R2 — bevestiging Eenvoudig → Uitgebreid (eenrichting)
  const [modusNaLaden, setModusNaLaden] = useState(null); // na "Dossier laden": weergave zoals opgeslagen, ter keuze
  // beide-V1R2 — eerst zakelijk of privé (zie modus/useDossierSoort.jsx), daarna Eenvoudig of Uitgebreid.
  // huishoudboekje-V1R0 — een Huishoudboekje heeft één weergave: geen keuze Eenvoudig/Uitgebreid.
  const startNieuwDossierWizard = () => dossierSoortKeuze.startMetSoort((s) =>
    (s === "huishoudboekje" ? kiesModus("uitgebreid") : rechtVoorSoort(rechtenPerSoort, s, "uitgebreid", magUitgebreidAccount) ? setModusKeuzeOpen(true) : kiesModus("eenvoudig")));
  // beide-V7R6 — vóór het eerste dossier eerst vragen of de handleiding gelezen moet worden (HandleidingVraag.jsx).
  const [handleidingVraag, setHandleidingVraag] = useState(null); // null | "eenvoudig" | "uitgebreid"
  const [uitlegVerzoek, setUitlegVerzoek] = useState(0);
  const [wizardNaHelp, setWizardNaHelp] = useState(false);
  const kiesModus = (m) => {
    setModusKeuzeOpen(false); setWeergave(m); setActiveTab("overzicht");
    const sleutel = `bankoverzicht.handleidingGevraagd${ingelogdAls ? `:${ingelogdAls}` : ""}`;
    let gevraagd = true;
    try {
      gevraagd = !!localStorage.getItem(sleutel);
      if (!gevraagd) {
        localStorage.setItem(sleutel, "1");
        // De uitleg van Eenvoudig opent dan alleen nog als er "Ja" wordt gekozen, niet ook vanzelf.
        localStorage.setItem(`bankoverzicht.uitlegEenvoudigGezien${ingelogdAls ? `:${ingelogdAls}` : ""}`, "1");
      }
    } catch { /* geen opslag: niet vragen */ }
    if (gevraagd) setManualWizardOpen(true);
    else setHandleidingVraag(m);
  };
  const handleidingJa = () => {
    const m = handleidingVraag;
    setHandleidingVraag(null);
    if (m === "eenvoudig") { setUitlegVerzoek((n) => n + 1); setManualWizardOpen(true); } // de wizard wacht tot de uitleg dicht is
    else { setWizardNaHelp(true); setShowHelp(true); }
  };
  const handleidingNee = () => { setHandleidingVraag(null); setManualWizardOpen(true); };
  // Wizardvraag: zakelijk pand en/of werkruimte in de eigen woning. Alleen een bevestigend antwoord zet een soort (zakelijk pand =
  // zakelijke huisvestingskosten, dus geen verandering in de berekening); "nee/nee" legt alleen vast dat het gevraagd is.
  // release33V4 — het wizard-antwoord (zakelijk pand? werkruimte in de woning?) wordt de standaard voor álle jaren,
  // ook voor jaren die later bijkomen (bewaard als werkruimteStatus._standaard). "Nee" + "Nee" = privé.
  const seedWerkruimteStatus = (yearsList, { pand, woning }) => {
    snapshotBeforeAction("Zakelijk pand/werkruimte ingesteld (wizard)");
    const std = werkruimteUitWizard({ pand, woning });
    setWerkruimteStatusState((prev) => vulWerkruimteJaren({ ...prev, [WERKRUIMTE_STANDAARD]: std }, yearsList || []));
  };
  // release33V4 — dezelfde keuze voor meerdere jaren tegelijk (vraag "geldt dit ook voor de andere jaren?").
  const setWerkruimteVoorJaren = (jaren, rekening, waarde) => {
    if (!jaren?.length) return;
    snapshotBeforeAction("Soort ruimte voor meerdere jaren aangepast");
    setWerkruimteStatusState((prev) => {
      const next = { ...prev };
      for (const y of jaren) {
        const nieuw = { ...werkruimteSoorten(prev, y), [rekening]: waarde || null };
        if (!nieuw.zakelijk && !nieuw.prive) next[y] = { leeg: true }; // bewust "niet aangegeven": niet opnieuw vullen
        else next[y] = { ...(nieuw.zakelijk ? { zakelijk: nieuw.zakelijk } : {}), ...(nieuw.prive ? { prive: nieuw.prive } : {}) };
      }
      return next;
    });
  };
  const setWerkruimteStatus = (year, rekening, waarde) => {
    snapshotBeforeAction("Soort ruimte (huur/energie/gemeentelijke lasten) aangepast");
    setWerkruimteStatusState((prev) => {
      const next = { ...prev };
      const huidig = werkruimteSoorten(prev, year);
      const nieuw = { ...huidig, [rekening]: waarde || null };
      if (!nieuw.zakelijk && !nieuw.prive) next[year] = { leeg: true }; // bewust "niet aangegeven": niet opnieuw vullen
      else next[year] = { ...(nieuw.zakelijk ? { zakelijk: nieuw.zakelijk } : {}), ...(nieuw.prive ? { prive: nieuw.prive } : {}) };
      return next;
    });
  };
  // Eigen tarief-overschrijvingen per jaar ({ "2027": { ib: {...}, ahk: {...}, werkelijkeHeffingskorting: 1234 } })
  // en overig inkomen box 1 per jaar ({ "2025": 24000 }) — zie tax/incomeTax.js (resolveTariefGroep).
  const [tariefOverrides, setTariefOverridesState] = useState({});
  const [overigInkomenBox1, setOverigInkomenBox1State] = useState({});
  // Tijdens de render zetten (idempotent), zodat alle berekeningen in deze render al de actuele waarden zien.
  registerTariefInstellingen({ overrides: tariefOverrides, overigInkomen: overigInkomenBox1 });
  // Wat de berekening gebruikt: startersaftrek alleen in jaren waarin ze mag (max. 3x, binnen 5 jaar, met zelfstandigenaftrek).
  // De keuze zelf (startersaftrekStatus) blijft ongewijzigd in het dossier staan.
  const startersaftrekEff = useMemo(() => effectieveStartersaftrekStatus(startersaftrekStatus, zelfstandigenaftrekStatus), [startersaftrekStatus, zelfstandigenaftrekStatus]);
  // { "2025": "zaak" | "prive" } — of de auto van de zaak is (koop/operational/financial
  // lease), een privéauto zakelijk gebruikt wordt, of beide. Ontbrekend jaar = onbekend/niet
  // aangegeven — dan blijft de generieke %-splitsing (SPLITSBARE_CATEGORIEEN, zie
  // tax/categorySplit.js) op Brandstof/Parkeren gewoon bruikbaar. Dit veld bepaalt of
  // Brandstof/Parkeren voor dat jaar uit die %-splitsing gehaald worden ten gunste van het aparte
  // auto-bijtellings-/km-vergoedingsmodel.
  const [autoStatus, setAutoStatusState] = useState({});
  // { "2025": percentage (0-100) } — percentage zakelijk gebruik van "Huur (deels zakelijk)" per
  // jaar. Ontbrekend jaar = 100% (volledig aftrekbaar) — zie tax/gedeeldeHuur.js.
  const [huurZakelijkPercentageStatus, setHuurZakelijkPercentageStatusState] = useState({});
  // v291 — zelfde constructie, nu ook voor "Energie-water (deels zakelijk)" en "Gemeentelijke
  // kosten (deels zakelijk)" (zie tax/gedeeldeHuur.js) — elk zijn eigen { jaar: percentage }-map,
  // los van huurZakelijkPercentageStatus hierboven.
  const [energieZakelijkPercentageStatus, setEnergieZakelijkPercentageStatusState] = useState({});
  const [gemeentelijkeKostenZakelijkPercentageStatus, setGemeentelijkeKostenZakelijkPercentageStatusState] = useState({});
  // { categorie: { "2025": percentage (0-100) } } — generieke percentage-zakelijk-splitsing per
  // bestaande categorie per jaar (zie tax/categorySplit.js). In tegenstelling tot
  // huurZakelijkPercentageStatus hierboven (dat alleen voor de aparte categorie "Huur (deels
  // zakelijk)" geldt) werkt dit direct op elke bestaande "kosten"/"geen"-categorie, zonder dat
  // transacties van categorie hoeven te wisselen. Ontbrekende categorie/jaar = standaardgedrag
  // (100% voor "kosten", 0% voor "geen").
  const [categoryZakelijkPercentage, setCategoryZakelijkPercentageState] = useState({});
  // V51 — dossier met ALLEEN privérekening(en): huisvesting (huur, energie/water, gemeentelijke
  // kosten) is dan standaard 100% privé (0% zakelijk) tot er expliciet een percentage is ingesteld.
  // `categoryZakelijkPercentage` blijft de ruwe, opgeslagen invoer; de berekeningen gebruiken
  // `categoryZakelijkPercentageEff`.
  // "Correctie privé-uitgaven" is verwijderd (overbodig geworden na Route B: de app signaleert nu
  // zelf al wanneer zakelijke kosten vanaf de privérekening zijn betaald).
  const [showAangifteYearPicker, setShowAangifteYearPicker] = useState(false);
  // Fase 3 (bouwvoorstel) — per kaart onthouden of 'ie is uitgeklapt naar het volledige
  // onderliggende paneel, i.p.v. ernaartoe te springen. Alleen voor kaarten die dat aankunnen
  // (zie toggleCardExpand hieronder) — de rest blijft in fase 3 v1 gewoon "Bekijken" (springen).
  const [expandedCardKeys, setExpandedCardKeys] = useState({});
  const wizardWasOpenRef = useRef(false);
  const geenAutoInklapRef = useRef(0); // tijdstip tot wanneer kaarten niet vanzelf inklappen (bijv. na het verwijderen van een nieuw contract)
  const toggleCardExpand = (key) => {
    if (key === "bedrijfsmiddelen" && !expandedLiveRef.current?.[key]) stilLeaseBevestigen(); // release21V5 — geen venster meer bij openklappen
    // release33V9 — één kaart tegelijk open: een andere kaart openen klapt de vorige dicht, en het geopende
    // paneel komt in beeld (anders bleef bijv. "Herkomst & opschonen" open staan en viel "Import & kwaliteit" buiten beeld).
    const wordtOpen = !expandedLiveRef.current?.[key];
    // V4R4 — Boska 23-12: een geopende Detailtabellen blijft open tot je hem zelf sluit, ook als je een andere kaart opent.
    startTransition(() => setExpandedCardKeys((prev) => (prev[key] ? { ...prev, [key]: false }
      : key === "detailTabellen" ? { ...prev, detailTabellen: true }
      : { [key]: true, ...(prev.detailTabellen ? { detailTabellen: true } : {}) })));
    if (wordtOpen) {
      setTimeout(() => {
        const el = document.querySelector(`[data-paneel="${key}"]`);
        if (!el) return;
        const balk = document.querySelector("[data-stappenbalk]");
        const ruimte = balk && balk.offsetParent !== null ? Math.ceil(balk.getBoundingClientRect().height) + 24 : 16;
        el.style.scrollMarginTop = `${ruimte}px`;
        const r = el.getBoundingClientRect();
        if (r.top < ruimte || r.top > window.innerHeight * 0.6) el.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 120);
    }
  };
  const [showAangifteMeerdereJaren, setShowAangifteMeerdereJaren] = useState(false); // "Ander jaar/meerdere jaren kiezen" binnen het Aangiftevoorstel-blok
  const [selectedAangifteYears, setSelectedAangifteYears] = useState([]);
  const [periodeQuarterOverrides, setPeriodeQuarterOverrides] = useState({});
  const [reviewedPeriodeKeys, setReviewedPeriodeKeys] = useState([]);
  const [loanDetails, setLoanDetails] = useState({});
  const [loanDetailsModalKey, setLoanDetailsModalKey] = useState(null);
  const [leaseDetails, setLeaseDetails] = useState({});
  const [leaseMergedInto, setLeaseMergedInto] = useState({}); // { bronKey: doelKey }
  const [leaseDetailsModalKey, setLeaseDetailsModalKey] = useState(null);
  const { openLeaseWizard, autoOpenLeaseWizard, stilBevestigen: stilLeaseBevestigen, registreer: registreerLeaseWizard, renderLeaseWizard, leaseWizardOpen } = useLeaseWizardOpening();
  // Tijdens en kort na een lease-wizard klapt het overzicht niet vanzelf in: je wilt het resultaat kunnen controleren.
  const [activaDetails, setActivaDetails] = useState({});
  const [activaDetailsModalKey, setActivaDetailsModalKey] = useState(null);
  // Ook tijdens/na een gegevensvenster (lease, lening, activa) klapt het overzicht niet vanzelf in.
  const gegevensVensterOpen = leaseWizardOpen || !!activaDetailsModalKey || !!leaseDetailsModalKey || !!loanDetailsModalKey;
  if (gegevensVensterOpen || wizardWasOpenRef.current) geenAutoInklapRef.current = Date.now() + 5000;
  wizardWasOpenRef.current = gegevensVensterOpen;
  const [verwachteLease, setVerwachteLease] = useState(null); // null=nog niet gevraagd | [{naam, gevonden}, ...] (leeg = geen)
  // v275 — los van verwachteLease (die alleen nog gevraagd wordt als de auto-vraag daar aanleiding
  // toe geeft, zie SetupWizardModal): een aparte, altijd gestelde vraag voor overige financiële
  // leaseobjecten (machines, apparatuur — geen auto). Zelfde vorm/gebruik als verwachteLease, apart
  // gehouden zodat de twee wizardvragen elkaar niet overschrijven; bij classificatie/matching tellen
  // beide lijsten gewoon mee voor categorie "Lease (financieel)".
  const [verwachteLeaseOverig, setVerwachteLeaseOverig] = useState(null);
  const [verwachteLening, setVerwachteLening] = useState(null); // zelfde vorm als verwachteLease
  const [verwachteAOV, setVerwachteAOV] = useState(null);
  // null=nog niet gevraagd (wizard toont de vraag) | { status: "geen"|"zaak"|"prive",
  // soort: "koop"|"operational"|"financial"|null }. Eén keer gevraagd bij het opstarten van een
  // dossier (net als verwachteLease/verwachteAOV hierboven), zet bij "zaak"/"prive" de
  // standaardwaarde van autoStatus (zie hieronder) voor alle jaren in het dossier — per jaar is dat
  // daarna nog te corrigeren in "Persoonlijke aannames". Bij `soort: "financial"` verschijnt
  // aansluitend gewoon de bestaande leaseauto-vraag (stap 6) voor de contractdetails.
  const [autoWizardStatus, setAutoWizardStatus] = useState(null);
  // Bijtelling/afschrijving-gegevens voor een auto op de zaak die GEEN financiële lease is (dus
  // autoWizardStatus.soort "koop" of "operational") — zie tax/autoActiva.js en
  // AutoOpDeZaakDetailsModal.jsx. Financiële lease heeft hier al leaseDetails/
  // FinancialLeaseDetailsModal voor (gekoppeld aan de banktransacties van dat contract); "koop" en
  // "operational" hebben geen leningschema om aan op te hangen, vandaar dit eigen, eenvoudiger,
  // dossierbrede (niet per-lease) object. Standaard `{}` = niets ingevuld = geen enkel effect op de
  // berekening (net als leaseDetails/activaDetails bij een nieuw dossier).
  const [autoActivaDetails, setAutoActivaDetails] = useState({});
  const [showAutoActivaModal, setShowAutoActivaModal] = useState(false);
  // Kilometervergoeding per jaar voor een privéauto die zakelijk wordt gebruikt (autoStatus
  // "prive") — zie tax/kmVergoeding.js. { [jaar]: { zakelijkeKilometers, vergoedingPerKm } }.
  // Standaard `{}` = niets ingevuld = geen effect op de berekening.
  const [kmVergoedingDetails, setKmVergoedingDetailsState] = useState({});
  const [heeftVoorraad, setHeeftVoorraad] = useState(null); // null | true | false
  const [eigenNamen, setEigenNamen] = useState(null); // null=nog niet gevraagd | {ondernemer, partner}
  const [showRekeninghouderModal, setShowRekeninghouderModal] = useState(false);
  const [bankKoppelingen, setBankKoppelingen] = useState([]); // nieuw-V4R0 — rechtstreekse bankkoppelingen van dit dossier
  const [eigenRekeningenExtra, setEigenRekeningenExtra] = useState(null); // null=nog niet gevraagd | [{iban, accountType}, ...] (leeg = geen)
  // null=nog niet gevraagd | {status: "ja"|"nee", naam: string|null} — of er een zakelijke
  // spaarrekening aan de zakelijke rekening hangt. Herkenning van overboekingen ernaartoe werkt
  // ook zónder deze vraag te beantwoorden (generieke trefwoorden zoals "spaarrekening"), dit is
  // vooral bedoeld voor een afwijkende naamgeving bij een andere bank, en kan altijd later nog
  // via de wizard worden ingevuld/aangevuld als het pas bij het controleren opvalt.
  const [zakelijkeSpaarRekening, setZakelijkeSpaarRekening] = useState(null);
  const [opdrachtgeversGevraagd, setOpdrachtgeversGevraagd] = useState(null); // null=nog niet gevraagd | true
  // Wizard-vraag "onder welk(e) BTW-tarief/tarieven vallen je diensten" — kan meer dan één zijn
  // aangevinkt. incomeBtwTarieven onthoudt de volledige keuze (bijv. ["9","21"]); het gekozen
  // "meest voorkomende" tarief wordt los als standaard op de generieke "Zakelijke inkomsten"-
  // categorie gezet (zie setIncomeBtwRateChoice). meerdereTarievenBevestigd houdt bij of de
  // "Werk te doen"-herinnering om de minder vaak voorkomende tarieven per klant na te lopen al is
  // afgevinkt.
  const [incomeBtwTarieven, setIncomeBtwTarieven] = useState(null); // null=nog niet gevraagd | ["9","21"] e.d.
  const [meerdereTarievenBevestigd, setMeerdereTarievenBevestigd] = useState(false);
  const [verwachteMatchSuggestie, setVerwachteMatchSuggestie] = useState(null); // {type, naam, matches, targetCategory}
  const [kleinBedragInstelling, setKleinBedragInstelling] = useState(null); // huishoudboekje-V6R9 — {grens, procent}; null = standaard
  const [verwachteAangeboden, setVerwachteAangeboden] = useState({}); // {lease: aantalTransactiesToenGecontroleerd, ...}
  const [confirmedLeaseTypeKeys, setConfirmedLeaseTypeKeys] = useState([]);
  const [incomeSearch, setIncomeSearch] = useState("");
  const [personSearch, setPersonSearch] = useState("");
  // v243 — null = "auto" (open zodra er iets openstaat, ingeklapt zodra alles groen is); een
  // expliciete klik op de sectie-header zet 'm daarna op true/false en die keuze wint vanaf dan,
  // ongeacht of het aantal openstaande punten nog verandert. Dit is bewust NIET meer een simpele
  // "altijd open"-default: bij een schoon dossier hoeft niemand een leeg "niets openstaand"-paneel
  // te zien, maar via de chevron kan het altijd alsnog worden opengeklapt (zie ook
  // controlerenDashboardCards/dashboardCards hierboven, waarvan een klik hetzelfde doet).
  const [showPersonReview, setShowPersonReview] = useState(null);
  const [showOverigReview, setShowOverigReview] = useState(null);
  const [showOnverklaard, setShowOnverklaard] = useState(false);
  const [openConfidenceLevel, setOpenConfidenceLevel] = useState(null); // null | "heuristic" | "fallback"
  const [keywordSuggestion, setKeywordSuggestion] = useState(null); // { keyword, category, type, matches, sourceName }
  const [showCategoryOverview, setShowCategoryOverview] = useState(false);
  // v270 — Meerjarenoverzicht en BTW-aangifte per kwartaal stonden altijd uitgeklapt onder de
  // kaarten op Overzicht; op verzoek nu als pop-up i.p.v. daar permanent te staan.
  const [showMultiYearModal, setShowMultiYearModal] = useState(false);
  const [showQuarterlyBtwModal, setShowQuarterlyBtwModal] = useState(false);
  const { updateAvailable } = useVersionCheck();
  const [showSetupWizard, setShowSetupWizard] = useState(false); // gaat alleen open bij het laden van een bestand (zie handleFiles)
  // Handmatig geopend via de "Basisvragen bewerken"-knop — in dat geval moet de Rechtsvorm-stap
  // (zzp/BV) altijd in de wizard-wachtrij komen, ook als hij al eerder beantwoord is (zie
  // forceRechtsvormStep op SetupWizardModal), zodat je rechtsvorm achteraf nog kunt omzetten.
  const [manualWizardOpen, setManualWizardOpen] = useState(false);
  const [openVragenWizard, setOpenVragenWizard] = useState(false); // release21V1 — wizard via "Nu beantwoorden"
  // release30V7 — inlezen van bankbestanden zichtbaar maken in de wizard (bezig / foutmelding).
  const [importBezig, setImportBezig] = useState(false);
  const [showInkomenPerMaand, setShowInkomenPerMaand] = useState(false); // release31V5
  const [importHerladen, setImportHerladen] = useState(false);
  useEffect(() => { const t = setTimeout(voorladenExcel, 4000); return () => clearTimeout(t); }, []);
  const [overigSearch, setOverigSearch] = useState("");
  const [activeYear, setActiveYear] = useState(null);
  const [error, setError] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [saveState, setSaveState] = useState("idle"); // idle | saving | saved | error
  // v305 (V27) — dossierbestand-status, los van de automatische browseropslag hierboven: hoeveel
  // wijzigingen er zijn sinds het dossier voor het laatst als dossierbestand is geëxporteerd (of
  // geladen), en wanneer dat was. Zie de teller-effect onder de autosave verderop.
  const [changesSinceExport, setChangesSinceExport] = useState(0);
  const [lastExportAt, setLastExportAt] = useState(null);
  const suppressChangeCountUntilRef = useRef(0);
  // Aantal niet-geëxporteerde wijzigingen dat uit de browseropslag is hersteld (bijv. nadat iOS de app
  // uit het geheugen haalde). Binnen het "laadvenster" blijft de teller op deze waarde i.p.v. op 0.
  const restoredChangesRef = useRef(0);
  const suppressChangeCount = () => {
    restoredChangesRef.current = 0;
    // Laden/leegmaken/hervatten verandert veel state tegelijk — dat is geen "wijziging" van de
    // gebruiker. Een tijdvenster (i.p.v. een vlag) zodat het niet blijft hangen als er toevallig
    // niets daadwerkelijk verandert (bijv. hetzelfde dossierbestand twee keer laden).
    suppressChangeCountUntilRef.current = Date.now() + 2500;
  };
  const [lastSavedAt, setLastSavedAt] = useState(null); // Date — wanneer de automatische browseropslag voor het laatst is gelukt
  const [loadedProjectFileName, setLoadedProjectFileName] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const [helpPopupChapter, setHelpPopupChapter] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [showBeheer, setShowBeheer] = useState(false);
  const tariefMelding = useMemo(() => tarievenHerinnering()?.tekst || null, []); // beide-V6R8 — herinnering voor de beheerder // nieuw-V4R3 — Gebruikers en rechten (alleen beheerders) // v304 — keuzevenster, zie ConfirmDialog.jsx
  const [lastActionSnapshot, setLastActionSnapshot] = useState(null); // { label, state }
  // B4 — wijzigingslog (label + tijdstip van elke vastgelegde actie), B5 — optioneel wachtwoord op het dossierbestand
  const [auditLog, setAuditLog] = useState([]);
  const [bevestigdeControles, setBevestigdeControles] = useState({}); // C — { sleutel: true } voor 'klopt zo' bij aanvullende controles
  // nieuw-V9R8 — Balanscheck (Boska 23-11): meldingen van de balans per jaar [{ k, tekst }]; "Gezien, klopt" = bevestigdeControles["balans|jaar|k"].
  const [balansPerJaar, setBalansPerJaar] = useState({});
  // nieuw-V10R2 — na "Ja, omzet" is de vraag over die rekening beantwoord (ook als er niets terugkwam).
  const balansOpenVan = (jaar) => (balansPerJaar[jaar] || []).filter((m) => !bevestigdeControles?.[balansSleutel(jaar, m.k)] && !(m.k.startsWith("spaarsaldo:") && bevestigdeControles?.[`omzetrek|${m.k.split(":")[1]}`]));
  const balansOpen = useMemo(() => Object.fromEntries(Object.keys(balansPerJaar).map((j) => [j, balansOpenVan(j).length])), [balansPerJaar, bevestigdeControles]); // eslint-disable-line react-hooks/exhaustive-deps
  const [showLog, setShowLog] = useState(false);
  const [showZoek, setShowZoek] = useState(false);
  const [priveMakenOpen, setPriveMakenOpen] = useState(false); // beide-V13R7 — Maak er een privédossier van
  const [zakelijkMakenOpen, setZakelijkMakenOpen] = useState(false); // beide-V14R0 — Maak er een zakelijk dossier van
  const [showBegrippen, setShowBegrippen] = useState(false);
  // D2 — Ctrl/Cmd+K opent het zoekveld over alle transacties.
  useEffect(() => {
    const h = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setShowZoek(true); } };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);
  const [dossierWachtwoord, setDossierWachtwoord] = useState(null);
  const [dossierHerstelcode, setDossierHerstelcode] = useState(null);
  const projectFileInputRef = useRef(null);
  // nieuw-V3R8 — rechtstreekse bankkoppeling (proef). Na het inloggen bij de bank komt de gebruiker terug op
  // /bank/terug?code=…&state=…; dan gaat het koppelvenster meteen open om de koppeling af te ronden.
  const [bankKoppeling, setBankKoppeling] = useState(() => (BANK_TERUG ? { bezig: true, terug: BANK_TERUG } : null));
  useEffect(() => {
    if (!BANK_TERUG || bankTerugAfgehandeld) return;
    bankTerugAfgehandeld = true; // React StrictMode draait effecten twee keer; de code is maar één keer geldig
    rondKoppelingAf(BANK_TERUG)
      .then((melding) => setBankKoppeling(melding ? { melding } : {}))
      .catch((e) => setBankKoppeling({ fout: e.message || String(e) }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // beide-V4R7 — pas schrijven als het dossier geladen is. Bij de terugkeer van de bank staat het koppelvenster meteen
    // open, nog vóór het laden: dan overschreef dit de bewaarde soort met de standaard (zakelijk) en werd een nieuw
    // privédossier na Ponto een zakelijk dossier.
    if (!bankKoppeling || !loaded) return;
    try { sessionStorage.setItem(BANK_DOSSIER_KEY, JSON.stringify({ soort: soortDossier, weergave, bestanden: parsedFiles.length })); } catch { /* geen opslag */ }
  }, [bankKoppeling, loaded, soortDossier, weergave, parsedFiles.length]);
  const bankFileInputRef = useRef(null); // v227 — "Bestand laden"-knop in de header, naast "Dossier opslaan"
  const skipNextPersistRef = useRef(false);
  const duplicatesSectionRef = useRef(null);
  const confidenceSectionRef = useRef(null);
  const personReviewSectionRef = useRef(null);
  const overigReviewSectionRef = useRef(null);
  const balansCheckRef = useRef(null); // nieuw-V9R8 — Balanscheck in Controleren
  const quarterlyBtwSectionRef = useRef(null);
  const multiYearSectionRef = useRef(null);
  const btwSettingsSectionRef = useRef(null);
  const checklistSectionRef = useRef(null);
  const obIbSectionRef = useRef(null);
  const loansSectionRef = useRef(null);
  const leasesSectionRef = useRef(null);
  const incomeRatesSectionRef = useRef(null);
  // v246 — nieuw, voor het mini-dashboard op tabblad "Instellingen" (instellingenDashboardCards):
  // Activa en Persoonlijke aannames hadden nog geen eigen ref om naartoe te kunnen springen.
  const activaSectionRef = useRef(null);
  const aannamesSectionRef = useRef(null);
  // v261 — nieuw, voor de "Percentage zakelijk/privé"-kaart in het Instellingen-dashboard.
  const categoryPercentageSectionRef = useRef(null);
  const bvSignaleringSectionRef = useRef(null); // v219 — dashboard fase 3
  const holdingBoekingenSectionRef = useRef(null); // v282 — link vanuit de nieuwe holding-samenvattingskaart in DetailsPanel.jsx
  const detailsSectionRef = useRef(null); // v219 — sticky navbalk "Details"
  const importControleSectionRef = useRef(null); // v240 — mini-dashboard "Controleren"
  const aanvullendRef = useRef(null); // V3R7 — Aanvullende controles (telt nu mee als open punt)
  const incomeReviewSectionRef = useRef(null); // Fase 2 — kaart "Herkomst van geld" (Controleren)
  const categorySectionRef = useRef(null); // Fase 2 — kaart "Categorieën" (Controleren)
  const automatiseringSectionRef = useRef(null); // Fase 2 — kaart "Automatisering" (Instellingen)

  // ---- Tabbladen (v228) — de app was tot nu toe één lange scroll-pagina met een sticky navbalk die
  // alleen naar secties VERDER OP DEZELFDE PAGINA scrolde (StickyTopNav / jumpToSection hierboven).
  // Nu zijn het echte tabbladen: alle secties blijven altijd gemount (lokale state zoals
  // zoekvelden/ReviewStep-rijstate en de scroll-refs hierboven blijven zo intact), maar per sectie
  // wordt met een CSS display:none/block bepaald of hij zichtbaar is voor het actieve tabblad. Zie
  // TAB_KEYS/REF_TAB_ENTRIES/sectionTabStyle hieronder en de tabToevoeging her en der in de JSX.
  // v235 — "Details" is samengevoegd met "Controleren" (de detailtabellen staan onderaan dat
  // tabblad, ná de andere controlesecties — zie de fysieke volgorde in de JSX verderop, die bepaalt
  // wat waar staat binnen één tabblad).
  // v245 — tabblad "Resultaten" is vervallen; de inhoud is verdeeld: Meerjarenoverzicht en
  // BTW-aangifte per kwartaal naar "Overzicht", de invulpanelen (leningen/lease/activa/persoonlijke
  // aannames/percentage zakelijk per categorie/terugkerende betalingen) naar "Instellingen", en de
  // categorie-overzichten (Zakelijk/Privé) naar "Controleren" (boven de detailtabellen).
  const [activeTab, setActiveTab] = useState("overzicht");
  // v267 — Onthoudt het vorige tabblad voor de floating "Terug"-knop hieronder — bijgewerkt ná elke
  // activeTab-wijziging, zodat previousTabRef.current altijd het tabblad is waar je vandaan kwam
  // (niet het huidige). Geen wijziging aan setActiveTab zelf nodig: alle bestaande aanroepen
  // (onSelectTab, jumpToSection, enz.) blijven ongewijzigd werken.
  const previousTabRef = useRef("overzicht");
  const activeTabTrackerRef = useRef("overzicht");
  const [previousTab, setPreviousTab] = useState("overzicht"); // V84 — state, zodat de navigatiebalk direct klopt
  useEffect(() => {
    previousTabRef.current = activeTabTrackerRef.current;
    setPreviousTab(activeTabTrackerRef.current);
    activeTabTrackerRef.current = activeTab;
  }, [activeTab]);
  // Eén bron van waarheid voor "welke sectie-ref hoort bij welk tabblad" — gebruikt door
  // jumpToSection hieronder om bij een kruis-tabblad-sprong eerst het juiste tabblad te activeren
  // en dan pas te scrollen (de sectie stond tot dat moment op display:none).
  const REF_TAB_ENTRIES = [
    [importControleSectionRef, "controleren"],
    [aanvullendRef, "controleren"],
    [balansCheckRef, "controleren"],
    [confidenceSectionRef, "controleren"],
    [incomeReviewSectionRef, "controleren"], // V90 — ontbrak: "Ga naar deze stap" bij Herkomst van inkomsten deed daardoor niets
    [personReviewSectionRef, "controleren"],
    [overigReviewSectionRef, "controleren"],
    [duplicatesSectionRef, "controleren"],
    [checklistSectionRef, "overzicht"],
    [multiYearSectionRef, "overzicht"],
    [quarterlyBtwSectionRef, "overzicht"],
    [obIbSectionRef, "overzicht"],
    [bvSignaleringSectionRef, "overzicht"],
    [loansSectionRef, "controleren"],
    [leasesSectionRef, "controleren"],
    [activaSectionRef, "controleren"],
    [aannamesSectionRef, "controleren"],
    [btwSettingsSectionRef, "instellingen"],
    [incomeRatesSectionRef, "instellingen"],
    [categoryPercentageSectionRef, "controleren"],
    [automatiseringSectionRef, "instellingen"],
    [detailsSectionRef, "controleren"],
  ];
  // Fase 3 — sommige van de secties hierboven staan zelf op !expandedCardKeys.<key> (verborgen/
  // unmounted zodra de bijbehorende SectionCard is uitgeklapt, zie controlerenCardGroups/
  // instellingenCardGroups hieronder), zodat er nooit twee live kopieën van hetzelfde paneel
  // tegelijk zichtbaar zijn. Een link die naar zo'n ref springt (bijv. vanuit "Details en
  // overzichten" op Overzicht, of vanuit een "Nog te controleren/in te stellen"-rollup-item) deed
  // dan niets: ref.current was null omdat die sectie op dat moment niet gemount was. jumpToSection
  // hieronder klapt de kaart daarom eerst automatisch in (als hij openstond) vóór het scrollen —
  // geen enkele aanroepende plek hoeft hier zelf rekening mee te houden.
  // v281 — op verzoek staat de onderliggende sectie voor de meeste kaarten nu ALLEEN nog gemount
  // zolang de kaart is uitgeklapt (in plaats van andersom); alleen "Categorieën" en "Aansluiting &
  // detail" op Controleren blijven de uitzondering (die staan juist standaard zichtbaar, en
  // verdwijnen van hun vaste plek zodra je ze uitklapt — het oude gedrag). Het derde getal hieronder
  // geeft aan welke expandedCardKeys-stand nodig is om de sectie zichtbaar te maken: true = de kaart
  // moet uitgeklapt zijn, false = de kaart moet ingeklapt zijn.
  const REF_COLLAPSE_KEYS = [
    [importControleSectionRef, "importKwaliteit", true],
    [aanvullendRef, "importKwaliteit", true],
    [balansCheckRef, "importKwaliteit", true],
    [confidenceSectionRef, "importKwaliteit", true],
    [incomeReviewSectionRef, "herkomstOpschonen", true],
    [personReviewSectionRef, "herkomstOpschonen", true],
    [categorySectionRef, "categorieen", false],
    [activaSectionRef, "bedrijfsmiddelen", true],
    [leasesSectionRef, "bedrijfsmiddelen", true],
    [loansSectionRef, "bedrijfsmiddelen", true],
    [aannamesSectionRef, "aannamesPercentages", true],
    [categoryPercentageSectionRef, "aannamesPercentages", true],
    [btwSettingsSectionRef, "btw", true],
    [automatiseringSectionRef, "automatisering", true],
    [incomeRatesSectionRef, "tegenpartijen", true],
    [overigReviewSectionRef, "herkomstOpschonen", true],
    [duplicatesSectionRef, "herkomstOpschonen", true],
    [detailsSectionRef, "detailTabellen", true],
  ];
  // Klein hulpje om een sectie te tonen/verbergen op basis van het actieve tabblad, zonder 'm te
  // unmounten (zie de kop van dit blok hierboven).
  // Zonder recht op Uitgebreid altijd de eenvoudige weergave (ook zonder bankbestanden); de opgeslagen keuze blijft staan.
  // nieuw-V2R4 — ook zonder bankbestanden: wie Eenvoudig koos en de wizard afbreekt, blijft in Eenvoudig (stap Gegevens).
  const eenvoudigActief = !modus.eenWeergave && (!magUitgebreid || weergave === "eenvoudig");
  const sectionTabStyle = (tabKey) => ({ display: activeTab === tabKey && !eenvoudigActief ? undefined : "none" });
  // Wordt gezet door jumpToSection zodra er eerst nog van tabblad gewisseld moet worden — de
  // daadwerkelijke scrollIntoView gebeurt pas ná die tabwissel (zie de useEffect hieronder), anders
  // scrollt hij naar een sectie die nog display:none staat.
  const [pendingScrollRef, setPendingScrollRef] = useState(null);

  registerKorPeriode({ korRegeling, korPeriode }); // V3R5 — KOR per periode (tax/korPeriode.js)
  const korPeriodeKey = korPeriodeSleutel();
  // Met een periode rekent elke boeking zelf (btwTariefVoor in categorySplit.js); een nieuw object bij elke andere periode zorgt dat
  // alle berekeningen die van de tarieven afhangen opnieuw lopen.
  const tarievenMetKorPeriode = useMemo(() => ({ ...categoryBtwRates }), [categoryBtwRates, korPeriodeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const effectiveCategoryBtwRates = korRegeling ? (heeftKorPeriode() ? tarievenMetKorPeriode : EMPTY_BTW_RATES) : categoryBtwRates;
  setKorFiscaal(!!korRegeling, heeftKorPeriode() ? korVoorObBetaling : null); // V3R2 — onder de KOR is betaalde omzetbelasting een kostenpost (categories.js); V3R5 per boeking
  // V3R5 — KOR voor het actieve jaar (true alleen als het hele jaar onder de KOR valt); null/false blijven zoals ze zijn.
  const korJaarActief = korRegeling === true ? (heeftKorPeriode() ? korHeelJaar(activeYear) : true) : korRegeling;
  registerActivaBtw({ activaDetails, korRegeling }); // V2R7 — btw handmatige bedrijfsmiddelen (tax/activaBtw.js)
  registerBuitenlandBtw(bevestigdeControles); // V3R0 — buitenlandse diensten: btw verlegd, tenzij gezet op "met NL-btw"

  const { applyCategoryPercentageToYears, applySettingsToState, pendingCategoryPercentage, requestPercentageScope, requestSetCategoryZakelijkPercentage, requestSetRekeningPercentage, seedAutoStatusForAllYears, seedStartersaftrekStatus, seedZelfstandigenaftrekMap, seedZelfstandigenaftrekStatusForAllYears, setAutoActivaDetailsField, setAutoStatus, setCategoryZakelijkPercentage, setEnergieZakelijkPercentageStatus, setGemeentelijkeKostenZakelijkPercentageStatus, setHoldingBoekingField, setHuurZakelijkPercentageStatus, setIbGedaan, setKmVergoedingField, setKwartaalStatusField, setOverigInkomenBox1Met, setStartersaftrekStatus, setTransactionNote, setVpbGedaan, setZelfstandigenaftrekStatus, setZvwGedaan, volgendePending, zetRekeningPercentageVoorJaren } = useInstellingenActies({ activeYear, setAccountTypeByFile, setActivaDetails, setAutoActivaDetails, setAutoStatusState, setAutoWizardStatus, setBankKoppelingen, setBevestigdeControles, setBtwVerlegd, setBusinessExpenseKeywords, setBusinessKeywords, setCategoryBtwRates, setCategoryRules, setCategoryZakelijkPercentageState, setConfirmedLeaseTypeKeys, setDismissedDuplicateNotice, setEenvoudigGezien, setEigenNamen, setEigenRekeningenExtra, setEnergieZakelijkPercentageStatusState, setExcludedDuplicateFingerprints, setExcludedManualFingerprints, setFixedCategories, setGemeentelijkeKostenZakelijkPercentageStatusState, setHeeftHolding, setHeeftVoorraad, setHoldingBoekingen, setHuurZakelijkPercentageStatusState, setIbStatus, setIncomeBtwTarieven, setKleinBedragInstelling, setKmVergoedingDetailsState, setKorRegeling, setKorPeriode, setKwartaalStatus, setLeaseDetails, setLeaseMergedInto, setLoadedProjectFileName, setLoanDetails, setMeerdereTarievenBevestigd, setOpdrachtgeversGevraagd, setOpeningBalanceCorrections, setOverigInkomenBox1State, setOverridesByCounterparty, setOverridesByRow, setPeriodeQuarterOverrides, setPriveAntwoorden, setRechtsvorm, setReviewedIncomeKeys, setReviewedOverigKeys, setReviewedPeriodeKeys, setReviewedPersonKeys, setSoortDossier, setStartersaftrekStatusState, setTariefOverridesState, setTransactionNotes, setBeginsaldoZakelijk, setVoorlopigeAanslag, setGedeeldeUitkomsten, setVerwachteAOV, setVerwachteAangeboden, setVerwachteLease, setVerwachteLeaseOverig, setVerwachteLening, setVoorbelastingExcluded, setVpbStatus, setWeergave, setWerkruimteStatusState, setZaLegacyJaDefault, setZakelijkeSpaarRekening, setZelfstandigenaftrekStatusState, setZvwStatus, appLaat });

  // ---- Eerder opgeslagen dossier laden bij openen — met keuze i.p.v. automatisch ----
  const [showStartupChoice, setShowStartupChoice] = useState(false);
  const [startMetNieuw, setStartMetNieuw] = useState(false); // beide-V3R8 — zonder bewaard dossier meteen een nieuw dossier
  const [bevestigNieuwStart, setBevestigNieuwStart] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false); // true, of { onderwerp, bericht } om voor te vullen
  const pendingProjectRef = useRef(null);
  // Gebruiksvoorwaarden per soort (zakelijk/privé), zie dossier/useVoorwaarden.js (beide-V1R9).
  const voorwaarden = useVoorwaarden({ email: ingelogdAls, rolStatus, soorten: rechtenPerSoort, server: { zakelijk: voorwaardenServer, prive: voorwaardenPriveServer } });
  // Startscherm (verder / nieuw / laden). release22V8 — niet meer één keer per tabblad (op de iPad blijft
  // dat tabblad open, dus kwam de vraag na het heropenen niet meer), maar zodra de app langer dan 60
  // minuten niet gebruikt is. Een snelle herlading (bijv. na de nieuwe inlog bij Cloudflare of een update)
  // gaat nog steeds direct verder.
  const LAATST_ACTIEF_SLEUTEL = "bankoverzicht-laatst-actief";
  const START_PAUZE_MS = 60 * 60 * 1000;
  const startGezien = () => {
    try { const t = Number(localStorage.getItem(LAATST_ACTIEF_SLEUTEL)); return t > 0 && Date.now() - t < START_PAUZE_MS; } catch { return false; }
  };
  const markeerStartGezien = () => { try { localStorage.setItem(LAATST_ACTIEF_SLEUTEL, String(Date.now())); } catch { /* ignore */ } };
  // Zolang de app open en zichtbaar is: elke minuut "laatst actief" bijwerken, en ook bij wegklikken/sluiten.
  useEffect(() => {
    if (!loaded) return undefined;
    const tik = () => { if (document.visibilityState === "visible") markeerStartGezien(); };
    const weg = () => markeerStartGezien();
    const iv = setInterval(tik, 60 * 1000);
    document.addEventListener("visibilitychange", weg);
    window.addEventListener("pagehide", weg);
    return () => { clearInterval(iv); document.removeEventListener("visibilitychange", weg); window.removeEventListener("pagehide", weg); };
  }, [loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    (async () => {
      const pendingData = await loadPersistedParsedFiles();
      const pendingSettings = await loadPersistedSettings();
      // beide-V3R4 — terug van de bank vanuit een nieuw dossier zonder bestanden terwijl er nog een ouder dossier in de
      // browser staat: niet dat oude dossier openen, maar verder in het nieuwe (lege) dossier.
      const bankDossierNieuw = !!BANK_TERUG && leesBankDossier()?.bestanden === 0 && (pendingData?.length || 0) > 0;
      if (pendingData && pendingData.length > 0 && !bankDossierNieuw) {
        // Er is een eerder project met geüploade bestanden — laat de gebruiker kiezen (of ga direct
        // verder als het startscherm in dit tabblad al is geweest).
        pendingProjectRef.current = { parsedFiles: pendingData, settings: pendingSettings };
        // beide-V3R4 — terug van de bank: altijd direct verder, anders blijft de koppeling achter het beginscherm hangen.
        if (startGezien() || BANK_TERUG) resumeLastProjectRef.current?.(); else setShowStartupChoice(true);
      } else if (heeftBewaardeAntwoorden(pendingSettings) && !bankDossierNieuw) {
        // release22V8 — dossier met alleen antwoorden (wizard ingevuld, nog geen bankbestanden): ook dan
        // "Vorig dossier gevonden" met "Verder met dit dossier". Instellingen pas inladen bij "Verder",
        // zodat "Nieuw dossier" echt leeg begint.
        pendingProjectRef.current = { parsedFiles: [], settings: pendingSettings };
        if (startGezien() || BANK_TERUG) resumeLastProjectRef.current?.(); else setShowStartupChoice(true);
      } else {
        // Geen bewaard dossier — eventuele losse instellingen (zonder bestanden) alsnog inladen.
        skipNextPersistRef.current = true;
        suppressChangeCount();
        if (pendingSettings && !bankDossierNieuw) applySettingsToState(pendingSettings);
        // nieuw-V7R1 — zonder bewaard dossier altijd het beginscherm (Nieuw dossier / Dossier laden), ook binnen
        // 60 minuten na eerder gebruik op dit apparaat. Voorheen kwam een nieuwe gebruiker dan meteen in een leeg dossier.
        // beide-V3R4 — behalve bij terugkeer van de bank vanuit een nieuw (nog leeg) dossier: dan verder in dat dossier.
        const bankDossier = BANK_TERUG ? leesBankDossier() : null;
        if (bankDossier) {
          if (bankDossier.soort) setSoortDossier(bankDossier.soort);
          if (bankDossier.weergave) setWeergave(bankDossier.weergave);
          markeerStartGezien();
          setLoaded(true);
        } else {
          // beide-V3R8 / V8R2 — besluit Boska 24-10: zonder bewaard dossier geen beginscherm meer, maar meteen een nieuw
          // dossier (Zakelijk/Privé, Eenvoudig/Uitgebreid, wizard); zie het effect bij startMetNieuw. Dossier laden kan
          // via de knop Dossier.
          markeerStartGezien();
          setLoaded(true);
          setStartMetNieuw(true);
        }
      }
    })();
  }, []);
  const resumeLastProjectRef = useRef(null);
  function heeftBewaardeAntwoorden(st) {
    if (!st) return false;
    const n = st.eigenNamen;
    return !!(n && (n.ondernemer || n.partner)) ||
      ["rechtsvorm", "korRegeling", "btwVerlegd", "autoWizardStatus", "verwachteLease", "verwachteLeaseOverig", "verwachteLening", "verwachteAOV", "heeftVoorraad"]
        .some((k) => st[k] !== null && st[k] !== undefined);
  }
  const resumeLastProject = () => {
    markeerStartGezien();
    const pending = pendingProjectRef.current;
    skipNextPersistRef.current = true;
    suppressChangeCount();
    if (pending) {
      setParsedFiles(pending.parsedFiles);
      if (pending.settings) applySettingsToState(pending.settings);
      // Niet-geëxporteerde wijzigingen blijven onthouden over een herstart heen.
      const n = Number(pending.settings?.changesSinceExport) || 0;
      restoredChangesRef.current = n;
      setChangesSinceExport(n);
      if (pending.settings?.lastExportAtMs) setLastExportAt(new Date(pending.settings.lastExportAtMs));
    }
    setShowStartupChoice(false);
    setLoaded(true);
  };
  resumeLastProjectRef.current = resumeLastProject;
  const startEmpty = () => {
    markeerStartGezien();
    // Bewust niets wissen — de eerder opgeslagen data in deze browser blijft intact totdat er
    // weer iets nieuws wordt opgeslagen (bijv. door een bestand toe te voegen). (v304: een
    // tussentijdse versie wiste hier de browseropslag zonder bevestiging — dat is teruggedraaid:
    // één klik naast "Verder met dit dossier" mag nooit een niet-geëxporteerd dossier vernietigen.)
    skipNextPersistRef.current = true;
    suppressChangeCount();
    setShowStartupChoice(false);
    setLoaded(true);
  };

  // beide-V6R4 — alle gegevens van het dossier op één plek (namen in dossier/dossierVelden.js). Automatisch bewaren,
  // het dossierbestand, het tellen van wijzigingen en "Ongedaan maken" gebruiken deze twee objecten.
  const dossierGegevens = {
    parsedFiles, accountTypeByFile, overridesByCounterparty, overridesByRow, categoryRules, categoryBtwRates,
    btwVerlegd, korRegeling, korPeriode, rechtsvorm, heeftHolding, holdingBoekingen, excludedDuplicateFingerprints,
    dismissedDuplicateNotice, bevestigdeControles, businessKeywords, businessExpenseKeywords, reviewedIncomeKeys, reviewedPersonKeys,
    reviewedOverigKeys, kwartaalStatus, voorbelastingExcluded, periodeQuarterOverrides, reviewedPeriodeKeys, loanDetails,
    leaseDetails, leaseMergedInto, activaDetails, confirmedLeaseTypeKeys, fixedCategories, excludedManualFingerprints,
    transactionNotes, verwachteLease, verwachteLeaseOverig, verwachteLening, verwachteAOV, heeftVoorraad,
    eigenNamen, eigenRekeningenExtra, bankKoppelingen, zakelijkeSpaarRekening, opdrachtgeversGevraagd, ibStatus,
    zvwStatus, vpbStatus, zelfstandigenaftrekStatus, zaLegacyJaDefault, startersaftrekStatus, werkruimteStatus,
    weergave, eenvoudigGezien, tariefOverrides, overigInkomenBox1, priveAntwoorden, autoStatus,
    autoWizardStatus, autoActivaDetails, kmVergoedingDetails, huurZakelijkPercentageStatus, energieZakelijkPercentageStatus, gemeentelijkeKostenZakelijkPercentageStatus,
    categoryZakelijkPercentage, openingBalanceCorrections, incomeBtwTarieven, meerdereTarievenBevestigd, verwachteAangeboden, kleinBedragInstelling,
    beginsaldoZakelijk, voorlopigeAanslag, gedeeldeUitkomsten,
  };
  const dossierZetters = {
    parsedFiles: setParsedFiles, accountTypeByFile: setAccountTypeByFile, overridesByCounterparty: setOverridesByCounterparty,
    overridesByRow: setOverridesByRow, categoryRules: setCategoryRules, categoryBtwRates: setCategoryBtwRates,
    btwVerlegd: setBtwVerlegd, korRegeling: setKorRegeling, korPeriode: setKorPeriode, rechtsvorm: setRechtsvorm,
    heeftHolding: setHeeftHolding, holdingBoekingen: setHoldingBoekingen, excludedDuplicateFingerprints: setExcludedDuplicateFingerprints,
    dismissedDuplicateNotice: setDismissedDuplicateNotice, bevestigdeControles: setBevestigdeControles, businessKeywords: setBusinessKeywords,
    businessExpenseKeywords: setBusinessExpenseKeywords, reviewedIncomeKeys: setReviewedIncomeKeys, reviewedPersonKeys: setReviewedPersonKeys,
    reviewedOverigKeys: setReviewedOverigKeys, kwartaalStatus: setKwartaalStatus, voorbelastingExcluded: setVoorbelastingExcluded,
    periodeQuarterOverrides: setPeriodeQuarterOverrides, reviewedPeriodeKeys: setReviewedPeriodeKeys, loanDetails: setLoanDetails,
    leaseDetails: setLeaseDetails, leaseMergedInto: setLeaseMergedInto, activaDetails: setActivaDetails,
    confirmedLeaseTypeKeys: setConfirmedLeaseTypeKeys, fixedCategories: setFixedCategories, excludedManualFingerprints: setExcludedManualFingerprints,
    transactionNotes: setTransactionNotes, verwachteLease: setVerwachteLease, verwachteLeaseOverig: setVerwachteLeaseOverig,
    verwachteLening: setVerwachteLening, verwachteAOV: setVerwachteAOV, heeftVoorraad: setHeeftVoorraad,
    eigenNamen: setEigenNamen, eigenRekeningenExtra: setEigenRekeningenExtra, bankKoppelingen: setBankKoppelingen,
    zakelijkeSpaarRekening: setZakelijkeSpaarRekening, opdrachtgeversGevraagd: setOpdrachtgeversGevraagd, ibStatus: setIbStatus,
    zvwStatus: setZvwStatus, vpbStatus: setVpbStatus, zelfstandigenaftrekStatus: setZelfstandigenaftrekStatusState,
    zaLegacyJaDefault: setZaLegacyJaDefault, startersaftrekStatus: setStartersaftrekStatusState, werkruimteStatus: setWerkruimteStatusState,
    weergave: setWeergave, eenvoudigGezien: setEenvoudigGezien, tariefOverrides: setTariefOverridesState,
    overigInkomenBox1: setOverigInkomenBox1State, priveAntwoorden: setPriveAntwoorden, autoStatus: setAutoStatusState,
    autoWizardStatus: setAutoWizardStatus, autoActivaDetails: setAutoActivaDetails, kmVergoedingDetails: setKmVergoedingDetailsState,
    huurZakelijkPercentageStatus: setHuurZakelijkPercentageStatusState, energieZakelijkPercentageStatus: setEnergieZakelijkPercentageStatusState, gemeentelijkeKostenZakelijkPercentageStatus: setGemeentelijkeKostenZakelijkPercentageStatusState,
    categoryZakelijkPercentage: setCategoryZakelijkPercentageState, openingBalanceCorrections: setOpeningBalanceCorrections, incomeBtwTarieven: setIncomeBtwTarieven,
    meerdereTarievenBevestigd: setMeerdereTarievenBevestigd, verwachteAangeboden: setVerwachteAangeboden, kleinBedragInstelling: setKleinBedragInstelling,
    beginsaldoZakelijk: setBeginsaldoZakelijk, voorlopigeAanslag: setVoorlopigeAanslag, gedeeldeUitkomsten: setGedeeldeUitkomsten,
  };

  useAutomatischBewaren({
    parsedFiles, soortDossier, loaded, setSaveState, changesSinceExport, setChangesSinceExport, lastExportAt, suppressChangeCountUntilRef, restoredChangesRef, setLastSavedAt, loadedProjectFileName, skipNextPersistRef, dossierGegevens, setAuditLog,
  });
  const { pendingAccountTypeRef, handleFiles, handleBankImport, sluitBankKoppeling } = useBestandenInlezen({
    setParsedFiles, setAccountTypeByFile, setExpandedCardKeys, setShowSetupWizard, setImportBezig, setImportHerladen, setError, setBankKoppeling,
  });
  const { fingerprintByTxId, duplicateFingerprints, duplicateGroups, allTransactions, ownAccountsElsewhereByFile, transactions, ownAccountByFile, eigenRekeningenGeladen, importDiagnostics, fileContinuity, overlapKoppeling, confirmedSeparateGroups } = useTransacties({
    parsedFiles, accountTypeByFile, overridesByRow, setOverridesByRow, excludedDuplicateFingerprints, excludedManualFingerprints, openingBalanceCorrections, eigenRekeningenExtra, bevestigdeControles,
  });
  // ---- Ongedaan maken laatste actie — momentopname/herstel voor de grote, risicovolle acties
  // (duplicaten verwijderen, wis alles). Bewust maar 1 stap terug — elke volgende momentopname
  // overschrijft de vorige. ----
  // samenvoegen: bij typen in een veld (elke toets roept dit aan) blijft de toestand van VÓÓR het typen bewaard zolang
  // je binnen 2 seconden doorgaat, zodat "Ongedaan maken" terugzet naar de waarde van voor je begon te typen.
  const snapMeta = useRef({ label: null, t: 0 });
  const snapshotBeforeAction = (label, { samenvoegen = false } = {}) => {
    const nu = Date.now();
    const doorgaand = samenvoegen && snapMeta.current.label === label && nu - snapMeta.current.t < 2000;
    snapMeta.current = { label: samenvoegen ? label : null, t: nu };
    setAuditLog((prev) => {
      const laatste = prev[prev.length - 1];
      if (laatste && laatste.label === label && Date.now() - laatste.t < 2000) return prev;
      return [...prev, { t: Date.now(), label }].slice(-300);
    });
    if (doorgaand) return;
    setLastActionSnapshot({
      label,
      state: { ...dossierGegevens },
    });
  };
  // v305 (V27) — alleen deze ingrijpende acties houden de opvallende, blijvende "Ongedaan maken"-
  // kaart in de zijbalk; alle kleine acties krijgen een tijdelijke melding (UndoToast.jsx).
  const isBigUndoLabel = (label) =>
    /^(Nieuw dossier|Dossier geladen|Duplicaten verwijderen|Alle transacties|Bestand ")/.test(label || "");
  // V3R6 — in de wizard geen "Ongedaan maken"-meldingen (er is al Terug), en ook niet meer de laatste wizardkeuze
  // zodra de wizard dicht is. De wijziging blijft terug te draaien via het wijzigingslog.
  const stilleSnapshot = useRef(null);
  const undoLastAction = () => {
    if (!lastActionSnapshot) return;
    snapMeta.current = { label: null, t: 0 };
    zetDossierTerug(lastActionSnapshot.state, dossierZetters);
    setLastActionSnapshot(null);
  };

  // Wrappers voor panelen die de raw setState-functie direct doorkrijgen (CategoryRulesPanel,
  // FixedCategoriesPanel, BtwRatesPanel, CounterpartyRulesPanel) — zodat ook die wijzigingen
  // ongedaan te maken zijn. Zie utils/withUndo.js.
  const withUndo = makeUndoWrapped(snapshotBeforeAction);
  const setCategoryRulesWithUndo = withUndo("Categorieregels aangepast", setCategoryRules);
  const setFixedCategoriesWithUndo = withUndo("Vaste/variabele kosten aangepast", setFixedCategories);
  const setCategoryBtwRatesWithUndo = withUndo("BTW-percentage aangepast", setCategoryBtwRates);
  const setBtwVerlegdWithUndo = withUndo("BTW-verlegd aangepast", setBtwVerlegd);
  const setKorRegelingWithUndo = withUndo("KOR-instelling aangepast", setKorRegeling);
  const setRechtsvormWithUndo = withUndo("Rechtsvorm aangepast", setRechtsvorm);
  const setHeeftHoldingWithUndo = withUndo("Holdingstructuur aangepast", setHeeftHolding);
  const setOverridesByCounterpartyWithUndo = withUndo("Tegenpartijregel verwijderd", setOverridesByCounterparty);
  const setOpeningBalanceCorrection = (fileName, value) => {
    snapshotBeforeAction("Beginsaldo gecorrigeerd");
    setOpeningBalanceCorrections((prev) => {
      if (value == null) {
        const next = { ...prev };
        delete next[fileName];
        return next;
      }
      return { ...prev, [fileName]: value };
    });
  };

  const removeDuplicates = () => {
    snapshotBeforeAction("Duplicaten verwijderen");
    setExcludedDuplicateFingerprints((prev) => [...new Set([...prev, ...duplicateFingerprints])]);
  };
  // v246 — hetzelfde mechanisme als removeDuplicates hierboven, maar dan per afzonderlijke groep, zodat
  // je niet alles in 1 keer hoeft te verwijderen — en met een tegenhanger (restoreDuplicateGroup) om een
  // eerdere verwijdering weer ongedaan te maken, ook rechtstreeks vanuit de detailweergave (originele
  // regels bekijken) waar je de boeking nog eens goed kunt bekijken voordat je beslist.
  const isDuplicateGroupRemoved = (group) => group.slice(1).every((t) => excludedDuplicateFingerprints.includes(t.fingerprint));
  const removeDuplicateGroup = (group) => {
    snapshotBeforeAction("Duplicaat verwijderd");
    const fps = group.slice(1).map((t) => t.fingerprint);
    setExcludedDuplicateFingerprints((prev) => [...new Set([...prev, ...fps])]);
  };
  // nieuw-V11R0 — wens Boska 5-12: dubbele boeking (dubbel ingelezen) bekijken en 1 verwijderen, of OK.
  const verwijderDubbel = (ids) => {
    snapshotBeforeAction("Dubbele boeking verwijderd");
    const fps = ids.map((id) => fingerprintByTxId[id]).filter(Boolean);
    setExcludedDuplicateFingerprints((prev) => [...new Set([...prev, ...fps])]);
  };
  const restoreDuplicateGroup = (group) => {
    snapshotBeforeAction("Duplicaat hersteld");
    const fpSet = new Set(group.slice(1).map((t) => t.fingerprint));
    setExcludedDuplicateFingerprints((prev) => prev.filter((fp) => !fpSet.has(fp)));
  };
  const pendingDuplicateCount = duplicateFingerprints.size - excludedDuplicateFingerprints.filter((fp) => duplicateFingerprints.has(fp)).length;
  // v246 — splitst pendingDuplicateCount uit naar "zeker" (het lopende saldo bevestigt met zekerheid dat
  // het dezelfde boeking is — er valt niets meer te beoordelen, alleen nog te verwijderen) versus
  // "onzeker" (geen saldogegevens beschikbaar, dus dit vraagt echt een eigen beoordeling). Alleen de
  // onzekere groepen rechtvaardigen nog de amber "aandacht nodig"-kleur/melding; zodra die op 0 staan is
  // er in feite niets meer te BEOORDELEN (ook al staan de zekere duplicaten nog niet verwijderd).
  const duplicatePendingBreakdown = useMemo(() => {
    let zeker = 0, onzeker = 0;
    for (const group of duplicateGroups) {
      const pendingInGroup = group.slice(1).filter((t) => !excludedDuplicateFingerprints.includes(t.fingerprint)).length;
      if (pendingInGroup === 0) continue;
      if (group[0].certainty === "onzeker") onzeker += pendingInGroup;
      else zeker += pendingInGroup;
    }
    return { zeker, onzeker };
  }, [duplicateGroups, excludedDuplicateFingerprints]);

  const pendingAccountFiles = useMemo(
    () => parsedFiles.map((f) => f.fileName).filter((name) => !(name in accountTypeByFile)),
    [parsedFiles, accountTypeByFile]
  );
  // release30V2 — zelf ingevuld/gecorrigeerd eigen rekeningnummer per bestand (in de wizard). Wordt op het
  // bestand zelf bewaard (parsedFiles → ook in het dossierbestand) en gaat vóór wat uit het bestand gelezen is.
  const setEigenRekeningVoorBestanden = (fileNames, iban) => {
    snapshotBeforeAction("Rekeningnummer van bestand aangepast");
    setParsedFiles((prev) => prev.map((f) => (fileNames.includes(f.fileName) ? { ...f, eigenRekening: iban || undefined } : f)));
  };
  const bestandInfo = useMemo(() => {
    const info = {};
    for (const tx of allTransactions) {
      if (!tx.date) continue;
      const i = (info[tx.source] ||= { van: tx.date, tot: tx.date });
      if (tx.date < i.van) i.van = tx.date;
      if (tx.date > i.tot) i.tot = tx.date;
    }
    return info;
  }, [allTransactions]);
  // release31V4 — periode per rekeningsoort (zakelijk / privé), voor de controle zakelijk ↔ privé.
  const periodePerSoort = useMemo(() => periodesPerSoort(bestandInfo, accountTypeByFile), [bestandInfo, accountTypeByFile]);
  const setAccountType = (fileName, type) => {
    snapshotBeforeAction("Rekeningtype aangepast");
    setAccountTypeByFile((prev) => ({ ...prev, [fileName]: type }));
  };

  const removeFile = (fileName) => {
    snapshotBeforeAction(`Bestand "${fileName}" verwijderd`);
    setParsedFiles((prev) => prev.filter((f) => f.fileName !== fileName));
    setAccountTypeByFile((prev) => {
      const next = { ...prev };
      delete next[fileName];
      return next;
    });
    setOpeningBalanceCorrections((prev) => {
      if (!(fileName in prev)) return prev;
      const next = { ...prev };
      delete next[fileName];
      return next;
    });
  };

  const eigenNamenKeywords = useMemo(() => {
    if (!eigenNamen) return [];
    // v223: voorheen extractKeywordCandidate (bedoeld voor bedrijfsnamen) — die reduceert een naam
    // tot één kaal woord, meestal de achternaam, wat bij een veelvoorkomende achternaam veel te
    // makkelijk ook naamgenoten/familieleden matcht (zie classify.js/normalizePersonName).
    return [eigenNamen.ondernemer, eigenNamen.partner].map((n) => normalizePersonName(n)).filter(Boolean);
  }, [eigenNamen]);

  // Extra, door de gebruiker zelf opgegeven naam voor de zakelijke spaarrekening (bijv. bij een
  // bank die niet het generieke woord "spaarrekening" gebruikt) — de generieke herkenning in
  // autoClassify werkt sowieso al, dit is puur een aanvulling voor een afwijkende naamgeving.
  const zakelijkeSpaarKeywords = useMemo(() => {
    const naam = zakelijkeSpaarRekening?.naam;
    const priveNaam = zakelijkeSpaarRekening?.priveNaam;
    return [naam ? naam.toLowerCase() : null, priveNaam ? `prive:${priveNaam.toLowerCase()}` : null].filter(Boolean);
  }, [zakelijkeSpaarRekening]);

  // beide-V1R6 — categorie-indeling en herkenning volgens het dossierprofiel (modus/useCategorieProfiel.jsx).
  const herkenning = useCategorieProfiel(modus, setCategoryRules, setFixedCategories, categoryRules);
  // beide-V17R7 — soort bedrijf uit de wizard (classification/branche.js); verandert eigenNamen, dan ook eigenNamenKeywords en dus de indeling.
  setBranche(eigenNamen?.branche || null);
  setZakelijkVanPrive(eigenNamen?.zakelijkVanPrive); // huishoudboekje-V6R5
  const gedeeldeNamenVersie0 = useGedeeldeNamenLijst(ingelogdAls); // nieuw-V2R1
  const gedeeldeNamenVersie = `${gedeeldeNamenVersie0}|${zetOpgeslagenUitkomsten(gedeeldeUitkomsten)}`; // V2R5
  const classifiedBasis = useClassified({
    ZAKELIJKE_SPIEGEL_CATEGORIEEN, accountTypeByFile, businessExpenseKeywords, businessKeywords, categoryRules,
    eigenNamenKeywords, overridesByCounterparty, overridesByRow, ownAccountsElsewhereByFile, parsedFiles,
    transactions, zakelijkeSpaarKeywords, categoryZakelijkPercentage, werkruimteStatus, herkenning,
    leaseSoortWizard: autoWizardStatus?.soort || null,
    reviewedOverigKeys, // V3R3 — "Klopt zo" bij Overig: geen betaaldienst-voorstel
    reviewedPersonKeys, // V4R3 — idem bij personen (GC re …)
    factuurjaar: bevestigdeControles?.factuurjaar || null,
    verkoopJaar: Number(bevestigdeControles?.verkoopJaar) || null,
    kostenVorigJaar: bevestigdeControles?.kostenVorigJaar || null,
    kostenVorigJaarNiet: bevestigdeControles?.kostenVorigJaarNiet || null,
    eigenRekeningAanpasbaar: huishoudboekje, gedeeldeNamenVersie,
  });
  useNamenTerugsturen(classifiedBasis, namenToestemming); // nieuw-V2R1 — alleen met toestemming
  // V2R5 — wat de gedeelde namenlijst of de AI opleverde, vastleggen in het dossier (zie gedeeldeNamen.js).
  useEffect(() => {
    const nieuw = opgeslagenUitkomstenBij(classifiedBasis, gedeeldeUitkomsten);
    if (nieuw) setGedeeldeUitkomsten(nieuw);
  }, [classifiedBasis]); // eslint-disable-line react-hooks/exhaustive-deps
  useNamenOpzoeken(classifiedBasis, categoryRules, namenAi); // nieuw-V2R2 — onbekende bedrijfsnamen opzoeken met AI
  // huishoudboekje-V6R9 — kleine onzekere boekingen tellen niet als open punt (zie classification/kleineBedragen.js).
  // nieuw-V10R2 — eigen rekening zonder bankbestand met omzet (Balanscheck "Ja, omzet"): overschot telt als omzet.
  // Sleutel als tekst, zodat andere afgevinkte controles niet alles opnieuw laten berekenen. Niet bij BV (daar geen Balanscheck).
  const omzetRekeningenSleutel = rechtsvorm === "bv" ? "" : Object.keys(bevestigdeControles || {}).filter((k) => k.startsWith("omzetrek|") && bevestigdeControles[k]).map((k) => k.slice(9)).sort().join("|");
  const omzetRekeningen = useMemo(() => (omzetRekeningenSleutel ? omzetRekeningenSleutel.split("|") : []), [omzetRekeningenSleutel]);
  const geladenIbansSleutel = Object.values(ownAccountByFile || {}).filter(Boolean).sort().join("|");
  // V1R9 — Boska 8-12: deel van de koopsom dat na de laatste bankdatum nog binnenkomt (tariefOverrides[jaar].staking.nogTeOntvangen).
  const nogTeOntvangenSleutel = Object.entries(tariefOverrides || {}).filter(([, v]) => Number(v?.staking?.nogTeOntvangen) > 0).map(([j, v]) => `${j}:${Number(v.staking.nogTeOntvangen)}`).join("|");
  const classified = useMemo(() => {
    const basis = markeerKleineBedragen(markeerOmzetViaRekening(classifiedBasis, omzetRekeningen, { geladen: geladenIbansSleutel.split("|"), overridesByRow }), kleinBedragInstelling);
    if (!nogTeOntvangenSleutel || rechtsvorm === "bv") return basis;
    const jaren = new Set(basis.filter((t) => !t.isMirror && t.category === VERKOOP_ONDERNEMING).map((t) => Number(t.year)));
    const extra = nogTeOntvangenSleutel.split("|").map((s) => s.split(":").map(Number)).filter(([j]) => jaren.has(j)).map(([j, bedrag]) => nogTeOntvangenBoeking(j, bedrag));
    return extra.length ? [...basis, ...extra] : basis;
  }, [classifiedBasis, omzetRekeningen, geladenIbansSleutel, overridesByRow, kleinBedragInstelling, nogTeOntvangenSleutel, rechtsvorm]); // eslint-disable-line react-hooks/exhaustive-deps
  const kleinBedragOverzicht = useMemo(() => kleinOverzicht(classified, kleinBedragInstelling), [classified, kleinBedragInstelling]);
  const kleinBedragGroepen = useMemo(() => kleineGroepen(classified), [classified]);
  // nieuw-V1R5 — één set props voor de kaart bij Controleren en bij Instellingen (bevestigd = melding bij Controleren afgesloten)
  const kleinBedragProps = {
    overzicht: kleinBedragOverzicht, groepen: kleinBedragGroepen, metPrive: !huishoudboekje, bevestigd: kleinBedragInstelling?.bevestigd === true,
    onInstelling: (v) => { snapshotBeforeAction("Grens kleine bedragen"); setKleinBedragInstelling(v); },
    onBevestig: (aan) => { snapshotBeforeAction(aan ? "Kleine boekingen akkoord" : "Kleine boekingen weer tonen"); setKleinBedragInstelling((prev) => ({ ...(prev || {}), bevestigd: aan })); },
    onZetCategorie: (groepen, category) => {
      const ids = groepen.flatMap((g) => g.ids);
      if (!ids.length) return;
      snapshotBeforeAction(`${ids.length} kleine boekingen naar ${category}`);
      setOverridesByRow((prev) => { const next = { ...prev }; for (const id of ids) next[id] = { ...(prev[id] || {}), category }; return next; });
    },
  };

  // Zoekt, na een "ja" op de lease/lening/AOV-vraag in de wizard (met een naam erbij), of die naam
  // al voorkomt in de geladen transacties — zowel meteen na het invullen als steeds opnieuw
  // wanneer er later nog een bestand bijkomt (classified.length verandert dan). Ná een keer
  // aanbieden/afwijzen voor de HUIDIGE dataset niet opnieuw hetzelfde voorstel doen — pas weer als
  // er méér transacties bijkomen (een nieuw bestand), niet bij elke herclassificatie op zich.
  useEffect(() => {
    if (verwachteMatchSuggestie) return;
    const proberen = [];
    (verwachteLease || []).forEach((item, idx) => proberen.push({ type: "lease", idx, naam: item.naam, aliassen: item.aliassen, gevonden: item.gevonden, targetCategory: "Lease (financieel)" }));
    // v275 — losse lijst voor overige leaseobjecten (machines, apparatuur), zie verwachteLeaseOverig
    // hierboven; eigen "type" (i.p.v. "lease") zodat de idx-gebaseerde verwachteAangeboden-sleutel
    // niet botst met die van verwachteLease.
    (verwachteLeaseOverig || []).forEach((item, idx) => proberen.push({ type: "lease-overig", idx, naam: item.naam, aliassen: item.aliassen, gevonden: item.gevonden, targetCategory: "Lease (financieel)" }));
    (verwachteLening || []).forEach((item, idx) => proberen.push({ type: "lening", idx, naam: item.naam, gevonden: item.gevonden, targetCategory: "Leningen" }));
    if (verwachteAOV?.status === "ja") {
      proberen.push({ type: "aov", idx: null, naam: verwachteAOV.naam, gevonden: verwachteAOV.gevonden, targetCategory: "AOV (arbeidsongeschiktheidsverzekering)" });
    }
    for (const { type, idx, naam, aliassen, gevonden, targetCategory } of proberen) {
      if (!naam || gevonden) continue;
      const aangebodenKey = `${type}${idx ?? ""}`;
      if (verwachteAangeboden[aangebodenKey] === classified.length) continue;
      // V58 — ook een kort woord ("Pon") telt als zoekwoord (als heel woord), en een naam waarvan alle
      // transacties al op de doelcategorie staan ("Volkswagen Pon Financial Services" zat al via een
      // ander woord bij lease) geldt als gevonden i.p.v. voor altijd als "nog niet gevonden" open te blijven.
      // Een contract kan meerdere namen hebben (aliassen): een transactie hoort erbij als één ervan past.
      const zoek = [naam, ...(aliassen || [])].map((nm) => {
        const naamTrim = String(nm).trim().toLowerCase();
        // nieuw-V5R8 — alle kenmerkende woorden moeten voorkomen, niet alleen het eerste: bij "Stichting Ontvangsten Hiltermann Lease"
        // was dat "stichting", en kwamen alle stichtingen (Assuradeuren, Mollie Payments) bij lease (Boska 16-11, PS).
        const woorden = kenmerkendeWoorden(nm);
        if (woorden.length) return { woorden };
        const keyword = extractKeywordCandidate(nm) || (naamTrim.length >= 3 ? naamTrim : "");
        if (!keyword) return null;
        const kortRe = keyword.length < 4 ? new RegExp(`(^|[^a-z0-9])${keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`) : null;
        return { keyword, kortRe };
      }).filter(Boolean);
      if (zoek.length === 0) continue;
      const hits = classified.filter((t) => {
        if (t.isMirror) return false;
        const text = `${t.counterparty} ${t.description} ${t.fullDescription}`.toLowerCase();
        return zoek.some(({ woorden, keyword, kortRe }) => (woorden ? woorden.every((w) => text.includes(w)) : kortRe ? kortRe.test(text) : text.includes(keyword)));
      });
      const matches = hits.filter((t) => t.category !== targetCategory);
      if (matches.length === 0 && hits.length > 0) {
        if (type === "lease") setVerwachteLease((prev) => prev.map((item, i) => (i === idx ? { ...item, gevonden: true } : item)));
        if (type === "lease-overig") setVerwachteLeaseOverig((prev) => prev.map((item, i) => (i === idx ? { ...item, gevonden: true } : item)));
        if (type === "lening") setVerwachteLening((prev) => prev.map((item, i) => (i === idx ? { ...item, gevonden: true } : item)));
        if (type === "aov") setVerwachteAOV((prev) => ({ ...prev, gevonden: true }));
        continue;
      }
      if (matches.length > 0) {
        setVerwachteMatchSuggestie({ type, idx, naam, matches, targetCategory });
        return;
      }
    }
  }, [classified, verwachteLease, verwachteLeaseOverig, verwachteLening, verwachteAOV, verwachteAangeboden, verwachteMatchSuggestie]);

  const { leningAllesKlopt, markLeaseNotALease, acceptVerwachteMatch, addBusinessExpenseKeywords, addBusinessKeywords, dismissVerwachteMatch, leningOpschonen, markLoanAsPrive, markLoanAsZakelijk, markLoanNotALoan, nietLeningAantal } = useLeningActies({ overridesByRow, accountTypeByFile, businessExpenseKeywords, businessKeywords, categoryRules, classified, eigenNamenKeywords, overridesByCounterparty, ownAccountsElsewhereByFile, setBusinessExpenseKeywords, setBusinessKeywords, setOpdrachtgeversGevraagd, setOverridesByCounterparty, setOverridesByRow, setVerwachteAOV, setVerwachteAangeboden, setVerwachteLease, setVerwachteLeaseOverig, setVerwachteLening, setVerwachteMatchSuggestie, snapshotBeforeAction, verwachteMatchSuggestie, zakelijkeSpaarKeywords, appLaat });

  // ---- Zekerheid van de classificatie — hoeveel transacties zijn automatisch met vertrouwen
  // ingedeeld, en hoeveel verdienen een blik? Spiegelboekingen tellen niet mee (die zijn een
  // afgeleide van een al beoordeelde boeking, geen eigen bankregel). ----
  // V58 — geteld per GROEP (zelfde tegenpartij + teken + categorie) in plaats van per transactie: 30
  // maandelijkse incasso's van dezelfde partij zijn één beslissing, niet dertig. Het aantal
  // transacties staat er apart bij (needsReviewTx) voor wie dat wil weten.
  const { addBusinessExpenseKeyword, addBusinessKeyword, bevestigdInBulkVenster, bulkMarkOverigAsPriveOpname, bulkMarkOverigAsWinkelsDivers, businessExpenseEntries, businessIncomeEntries, confidenceSummary, confirmOverigAsIs, confirmPersonAsIs, eenvoudigAntwoordenLijst, eigenKandidaten, eigenKandidatenOpen, exclusiveIbanKey, gesplitst, incomeSummary, jumpToOverigFromModal, jumpToPersonenFromModal, keuzeSleutel, keyForTx, kiesEigenKandidaat, markIncomeSource, markOverigItem, markPersonSource, neeEigenKandidaat, overigPrivePending, overigSummary, overigZakelijkPending, pendingIncomeReview, pendingOverigReview, pendingPersonReview, personBulkAction, personSummary, reclassifyBusinessEntry, removeBusinessExpenseKeyword, removeBusinessKeyword, rijAntwoord, setCounterpartyBtwVerlegd, setCounterpartyOverride, setEigenKandidatenOpen, setIncomeBtwRateChoice, setIncomeRate, setRekeningKeuzeOpSleutel, setRowOverride, splitsRekening, uncertainModalData, wijzigAntwoord, wisAntwoord } = useReviewActies({ accountTypeByFile, activeYear, bevestigdeControles, businessKeywords, classified, eenvoudigActief, eigenNamen, eigenRekeningenExtra, eigenRekeningenGeladen, incomeReviewSectionRef, modus, openConfidenceLevel, overigReviewSectionRef, overridesByCounterparty, ownAccountByFile, parsedFiles, personReviewSectionRef, reviewedIncomeKeys, reviewedOverigKeys, reviewedPersonKeys, setBevestigdeControles, setBusinessExpenseKeywords, setBusinessKeywords, setCategoryBtwRatesWithUndo, setEigenRekeningenExtra, setIncomeBtwTarieven, setMeerdereTarievenBevestigd, setOpenConfidenceLevel, setOverridesByCounterparty, setOverridesByRow, setReviewedIncomeKeys, setReviewedOverigKeys, setReviewedPersonKeys, setShowOverigReview, setShowPersonReview, showSetupWizard, snapshotBeforeAction, transactions, appLaat });

  // ---- Leningen & Lease — zie hooks/useLoansAndLease.js ----
  const {
    loanSummary, privateLoanSummary, leaseSummary, leaseMerges, setLoanDetailField, markLoanUnknown, unmarkLoanUnknown,
    setLeaseDetailField, markLeaseUnknown, unmarkLeaseUnknown, confirmLeaseType, mergeLeaseInto, undoMergeLease, addManualLease, removeManualLease: removeManualLeaseRaw, koppelBetalingen, wijsKandidatenAf, behandelAlsLease, wijsZoekAf,
  } = useLoansAndLease({
    classified, setLoanDetails, setLeaseDetails, setConfirmedLeaseTypeKeys, setLeaseDetailsModalKey, openLeaseWizard,
    snapshotBeforeAction, setCounterpartyOverride, leaseMergedInto, setLeaseMergedInto, leaseDetails,
    setRowOverridesBulk: (ids, patch) => setOverridesByRow((prev) => { const next = { ...prev }; for (const id of ids) next[id] = { ...(prev[id] || {}), ...patch }; return next; }),
    onHerbeoordeelOverig: (lijst) => {
      const keys = new Set(lijst.flatMap((o) => [counterpartyKey(o.counterparty, o.amount), o.iban && exclusiveIbanKey(o.iban, o.amount)]).filter(Boolean));
      setReviewedOverigKeys((prev) => prev.filter((k) => !keys.has(k)));
    },
  });
  const removeManualLease = (key) => { geenAutoInklapRef.current = Date.now() + 2000; removeManualLeaseRaw(key); };
  registreerLeaseWizard({ leaseSummary, confirmedLeaseTypeKeys, leaseDetails, autoWizardStatus, verwachteLease, verwachteLeaseOverig, confirmLeaseType });

  // release21V6 — lease-controle in de start-wizard (scherm 37, zie LeaseControleScherm.jsx): direct na
  // het laden laten bevestigen welke leasebetalingen gevonden zijn. Komt alleen terug als er sindsdien
  // nieuwe leasebetalingen (of een nog niet gevonden opgave) bij zijn gekomen; wat gezien is staat in
  // bevestigdeControles.leaseControle.
  const pendingLeaseInvullenRef = useRef(false);
  const leaseControle = useMemo(() => {
    if (classified.length === 0) return null;
    const leases = leaseSummary.filter((l) => !l.handmatig && !l.splitVan && (l.transactions || []).length > 0);
    const verwachte = [
      ...(verwachteLease || []).map((v, idx) => ({ ...v, lijst: "auto", idx })),
      ...(verwachteLeaseOverig || []).map((v, idx) => ({ ...v, lijst: "overig", idx })),
    ];
    const ids = [
      ...leases.flatMap((l) => l.transactions.map((t) => `tx:${t.id}`)),
      ...verwachte.filter((v) => !v.gevonden).map((v) => `verwacht:${v.lijst}:${v.idx}:${v.naam || ""}`),
    ];
    const gezien = new Set(bevestigdeControles?.leaseControle || []);
    const nieuw = ids.filter((id) => !gezien.has(id));
    const nodig = nieuw.length > 0 && (leases.length > 0 || verwachte.some((v) => !v.gevonden));
    // Vaste maandelijkse betalingen die (nog) niet als lease staan: om een niet gevonden lease aan te wijzen.
    const groepen = {};
    for (const tx of classified) {
      if (tx.isMirror || tx.amount >= 0 || String(tx.category || "").startsWith("Lease")) continue;
      const k = extractRecurringName(tx);
      if (!k) continue;
      if (!groepen[k]) groepen[k] = { key: k, name: (tx.counterparty || tx.description || "").trim(), category: tx.category, txs: [], maanden: new Set() };
      groepen[k].txs.push(tx);
      groepen[k].maanden.add(tx.month);
    }
    const kandidaten = Object.values(groepen)
      .filter((g) => g.maanden.size >= 3)
      .map((g) => ({ ...g, count: g.txs.length, gem: g.txs.reduce((a, t) => a + t.amount, 0) / g.txs.length }))
      .sort((a, b) => b.maanden.size - a.maanden.size || a.gem - b.gem)
      .slice(0, 12);
    return {
      nodig, leases, verwachte, kandidaten, ids,
      autoSoort: autoWizardStatus?.soort || null,
      wizardZeiGeenLease: Array.isArray(verwachteLease) && verwachteLease.length === 0 && (verwachteLeaseOverig || []).length === 0 && autoWizardStatus?.soort !== "financial" && autoWizardStatus?.soort !== "operational",
      mergeGroepen: suggestLeaseMerges(leases),
      confirmedLeaseTypeKeys,
    };
  }, [classified, leaseSummary, verwachteLease, verwachteLeaseOverig, autoWizardStatus, confirmedLeaseTypeKeys, bevestigdeControles]);
  const pasLeaseControleToe = ({ keuzes, samenvoegen, aanwijzingen, naamloosKoppelen, nuInvullen }) => {
    if (!leaseControle) return;
    const extraIds = [];
    for (const { lease, type } of keuzes) {
      if (type === "financieel" || type === "operationeel") confirmLeaseType(lease, type, { zonderWizard: true });
      else if (type === "geen") {
        snapshotBeforeAction("Lease op Overig gezet");
        for (const tx of lease.transactions) setCounterpartyOverride(tx.counterparty || tx.description, tx.amount, { category: "Overig", type: tx.type }, tx.counterpartyIban);
        setConfirmedLeaseTypeKeys((prev) => prev.filter((k) => k !== lease.key));
      }
    }
    for (const [bron, doel] of samenvoegen) mergeLeaseInto(bron, doel);
    const zetNaam = (v, naam) => {
      const setter = v.lijst === "overig" ? setVerwachteLeaseOverig : setVerwachteLease;
      setter((prev) => (prev || []).map((it, i) => {
        if (i !== v.idx) return it;
        if (!it.naam) return { ...it, naam };
        const al = [it.naam, ...(it.aliassen || [])].some((n) => n.toLowerCase() === naam.toLowerCase());
        return al ? it : { ...it, aliassen: [...(it.aliassen || []), naam] };
      }));
    };
    for (const { verwacht, kandidaat } of aanwijzingen) {
      if (!kandidaat) continue;
      behandelAlsLease(kandidaat.txs);
      const key = leaseKeyVanTx(kandidaat.txs[0]);
      setConfirmedLeaseTypeKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
      zetNaam(verwacht, kandidaat.name);
      extraIds.push(...kandidaat.txs.map((t) => `tx:${t.id}`));
    }
    for (const { verwacht, lease } of naamloosKoppelen) zetNaam(verwacht, (lease.transactions[0]?.counterparty || lease.name).trim());
    setBevestigdeControles((p) => ({ ...p, leaseControle: [...new Set([...(p.leaseControle || []), ...leaseControle.ids, ...extraIds])] }));
    if (nuInvullen) pendingLeaseInvullenRef.current = true;
  };

  // ---- Activa (bedrijfsmiddelen) — eenvoudiger dan Leningen/Lease: geen type-bevestiging nodig,
  // gegroepeerd per transactie (elke aanschaf is meestal eenmalig, niet per tegenpartij).
  const { activaSummary, addManualActiva, voegActivaLijstToe, markActivaUnknown, removeActivum, setActivaDetailField, unmarkActivaUnknown, voegActivaToe } = useActivaActies({ activaDetails, classified, setActivaDetails, setActivaDetailsModalKey, snapshotBeforeAction });
  registerKia({ activaSummary, activaDetails, leaseSummary, leaseDetails, actief: modus?.berekening !== "prive" }); // V3R3 — controle 2.5 (tax/kia.js)

  const { requestCategoryChange, confirmClassificationCorrect, pendingCategoryChange, applyPendingToRowOnly, applyPendingToAllYears, applyPendingToRekening, applyPendingToYears, setPendingCategoryChange, confirmAllUncertain, acceptKeywordSuggestion, wijzigGroep } = useCategorieWijziging({
    accountTypeByFile, setCategoryRules, setOverridesByCounterparty, overridesByCounterparty, setOverridesByRow, setKeywordSuggestion, keywordSuggestion, ownAccountByFile, snapshotBeforeAction, classified, setRekeningKeuzeOpSleutel, keuzeSleutel, exclusiveIbanKey, keyForTx, setCounterpartyOverride, setRowOverride,
  });

  // v303 — op verzoek: het type (Zakelijk/Prive) is niet meer handmatig aanpasbaar, dus de
  // sleepfunctionaliteit tussen de Zakelijk/Prive-tabellen (die `type` wijzigde) is verwijderd.
  const [expandedTable, setExpandedTable] = useState(null); // "Zakelijk" | "Prive" | null
  const [expandedBusinessIncomeList, setExpandedBusinessIncomeList] = useState(false);
  const [expandedBusinessExpenseList, setExpandedBusinessExpenseList] = useState(false);

    const groups = useMemo(() => {
    const map = {};
    for (const tx of classified) {
      const vt = tx.viewType || tx.type;
      const key = `${vt} ${tx.year}`;
      if (!map[key]) map[key] = { label: `${vt === "Zakelijk" ? "Zakelijk" : "Privé"} ${tx.year}`, type: vt, year: tx.year, items: [] };
      map[key].items.push(tx);
    }
    return Object.values(map).sort((a, b) => a.year - b.year || (a.type === "Zakelijk" ? -1 : 1));
  }, [classified]);
  const years = useMemo(() => [...new Set(groups.map((g) => g.year))].sort((a, b) => a - b), [groups]);
  // release33V4 — jaren zonder soort ruimte krijgen de standaard uit de wizard (ook jaren die later bijkomen, en
  // jaren die in een ouder dossier alleen als "gevraagd" stonden: dat was twee keer "Nee" = privé).
  useEffect(() => {
    if (years.length === 0) return;
    setWerkruimteStatusState((prev) => vulWerkruimteJaren(prev, years));
  }, [years, werkruimteStatus]);
  // v300 — gecorrigeerd op verzoek: de eerste versie telde jaren met minstens één transactie van
  // het TYPE "Prive" (tx.type, na classificatie) — maar een "prive opname"-boeking (en zijn
  // spiegelboeking) op de ZAKELIJKE rekening krijgt ook type "Prive", terwijl dat jaar geen eigen
  // privérekening-bestand heeft. Dat telde een privérekening-jaar te veel (3 i.p.v. 2 bij één
  // zakelijk bestand 2020-2026 + twee privébestanden 2024/2025). Nu geteld via het brongegeven van
  // elke transactie (`tx.source`, de bestandsnaam) opgezocht in `accountTypeByFile` — dus welk jaar
  // heeft minstens één transactie UIT EEN ALS ZAKELIJK/PRIVÉ GEMARKEERD BESTAND, ongeacht hoe de
  // transactie zelf later geclassificeerd is.
  const zakelijkYearsCount = useMemo(() => {
    const s = new Set();
    for (const tx of classified) if (accountTypeByFile[tx.source] === "Zakelijk") s.add(tx.year);
    return s.size;
  }, [classified, accountTypeByFile]);
  const priveYearsCount = useMemo(() => {
    const s = new Set();
    for (const tx of classified) if (accountTypeByFile[tx.source] === "Prive") s.add(tx.year);
    return s.size;
  }, [classified, accountTypeByFile]);
  // Kwartalen voor de wizard-stap: alleen kwartalen die al voorbij zijn (geen zin om te vragen of
  // een kwartaal dat nog loopt al is aangegeven/betaald) — én die nog GEEN status hebben. Zonder
  // deze laatste voorwaarde kwam deze stap ("Welke BTW-kwartalen zijn al aangegeven/betaald?")
  // steeds weer terug bij elke volgende keer dat de wizard opende (bijv. bij het laden van nog een
  // rekening, ook een privérekening die met BTW niets te maken heeft) — ook als alle kwartalen al
  // een keer waren afgevinkt. Zodra een kwartaal hier ooit een status heeft gekregen (aangegeven
  // en/of betaald aangevinkt, of bewust op "nee" gelaten via de checkboxen), blijft die stap er dus
  // buiten; een kwartaal dat écht nog nooit is bekeken (bijv. een nieuw jaar) komt wél weer langs.
  // V65 — suggesties uit de al ingelezen bankdata voor de wizard (lease, lening, AOV, klanten, leveranciers).
  const wizardSuggesties = useMemo(() => ((showSetupWizard || manualWizardOpen || openVragenWizard) ? computeWizardSuggesties(classified) : {}), [showSetupWizard, manualWizardOpen, openVragenWizard, classified]);
  const wizardQuarters = useMemo(() => {
    const now = new Date();
    const list = [];
    for (const year of years) {
      for (let kwartaal = 1; kwartaal <= 4; kwartaal++) {
        const quarterEnd = new Date(year, kwartaal * 3, 0);
        const key = `${year}-Q${kwartaal}`;
        if (heeftKorPeriode() && korInKwartaal(year, kwartaal) === "heel") continue; // V3R5 — kwartaal binnen de KOR: geen aangifte
        if (quarterEnd < now && !kwartaalStatus[key]) list.push({ year, kwartaal });
      }
    }
    return list;
  }, [years, kwartaalStatus, korPeriodeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // De wizard-vragen over de auto en het urencriterium (zie SetupWizardModal) worden maar één keer
  // per dossier gesteld en zetten dan meteen autoStatus/zelfstandigenaftrekStatus voor alle jaren
  // die op dát moment al bekend waren. Komt er daarna nog een jaar bij (een later geladen bestand
  // met een nieuw jaartal — heel gebruikelijk in dit dossier-per-jaar-erbij-laden-patroon), dan
  // vraagt de wizard niet opnieuw (bewust, zie de "=== null"-check daar), maar zonder deze aanvulling
  // bleef zo'n nieuw jaar dan gewoon leeg in "Persoonlijke aannames" — alsof er nooit iets was
  // ingevuld. Vul een ontbrekend jaar daarom automatisch aan: voor de auto met de ene dossierbrede
  // keuze die de wizard kent, voor het urencriterium met het antwoord van het dichtstbijzijnde al
  // bekende jaar (er is geen dossierbrede variant van die vraag). Blijft in beide gevallen gewoon
  // per jaar te corrigeren in "Persoonlijke aannames" zelf.
  useEffect(() => {
    if (!autoWizardStatus?.status) return;
    if (!years.some((y) => !(y in autoStatus))) return;
    setAutoStatusState((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const y of years) {
        if (!(y in next)) { next[y] = autoWizardStatus.status; changed = true; }
      }
      return changed ? next : prev;
    });
  }, [years, autoWizardStatus, autoStatus]);
  // nieuw-V8R1 — privéauto zakelijk gebruikt (wens Boska 18-11): vul per jaar de vergoeding per km in met het fiscale
  // maximum van dat jaar (tax/kmVergoeding.js), ook voor jaren die later met een bankbestand binnenkomen. Een eigen bedrag blijft staan.
  useEffect(() => {
    // Eén keer per jaar (vlag automatisch), zodat het veld daarna vrij te wijzigen of leeg te maken is.
    const ontbreekt = years.filter((y) => autoStatus?.[y] === "prive" && kmBekend(y) && kmVergoedingDetails?.[y]?.vergoedingPerKm == null && !kmVergoedingDetails?.[y]?.automatisch);
    if (!ontbreekt.length) return;
    setKmVergoedingDetailsState((prev) => {
      const next = { ...prev };
      for (const y of ontbreekt) next[y] = { ...(next[y] || {}), vergoedingPerKm: String(kmMaxVoorJaar(y)), automatisch: true };
      return next;
    });
  }, [years, autoStatus, kmVergoedingDetails]);
  useEffect(() => {
    const bekendeJaren = Object.keys(zelfstandigenaftrekStatus || {}).map(Number).sort((a, b) => a - b);
    if (bekendeJaren.length === 0) return;
    if (!years.some((y) => !(y in zelfstandigenaftrekStatus))) return;
    setZelfstandigenaftrekStatusState((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const y of years) {
        if (y in next) continue;
        const eerderJaar = bekendeJaren.filter((ky) => ky < y).pop();
        const bronJaar = eerderJaar ?? bekendeJaren[0];
        next[y] = prev[bronJaar];
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [years, zelfstandigenaftrekStatus]);
  useEffect(() => {
    if (!activeYear && years.length) setActiveYear(years[0]);
    if (activeYear && !years.includes(activeYear) && years.length) setActiveYear(years[years.length - 1]);
  }, [years, activeYear]);
  const prevActiveYearRef = useRef(null);
  useEffect(() => {
    if (prevActiveYearRef.current != null && activeYear != null && prevActiveYearRef.current !== activeYear) {
      // Van jaar gewisseld — de Help-uitleg is voor de vorige context, dus sluit die.
      setShowHelp(false);
      setHelpPopupChapter(null);
    }
    prevActiveYearRef.current = activeYear;
  }, [activeYear]);
  // nieuw-V7R7 — giften (categorie "Giften & donaties") per jaar voor de aftrekpost in de IB-indicatie (incomeTax.js).
  const giftenPerJaar = useMemo(() => {
    const r = {};
    for (const tx of classified) if (!tx.isMirror && tx.category === "Giften & donaties") r[tx.year] = (r[tx.year] || 0) - Number(tx.amount || 0);
    return r;
  }, [classified]);
  registerGiften(giftenPerJaar);
  // V1R1 — stakingswinst per jaar (categorie Verkoop onderneming (goodwill)) voor de stakingsaftrek (incomeTax.js).
  const stakingswinstPerJaar = useMemo(() => {
    const r = {}, betaald = new Set();
    for (const tx of classified) if (!tx.isMirror && tx.category === VERKOOP_ONDERNEMING) { r[tx.year] = (r[tx.year] || 0) + Number(tx.amount || 0); betaald.add(Number(tx.betaaldJaar || tx.year)); }
    return { r, betaald: [...betaald] };
  }, [classified]);
  registerStakingswinst(stakingswinstPerJaar.r, stakingswinstPerJaar.betaald);
  // V1R3 — Boska 7-12: in de kop zichtbaar dat de onderneming verkocht is; klik = naar het blok Verkoop onderneming.
  const verkoopJaren = Object.keys(stakingswinstPerJaar.r).map(Number).filter((y) => stakingswinstPerJaar.r[y] > 0).sort((a, b) => a - b);
  const verkoopLabel = rechtsvorm === "bv" || !verkoopJaren.length ? null : verkoopJaren.length === 1 ? `Verkocht in ${verkoopJaren[0]}` : "Verkoop onderneming: jaar kiezen";
  const { autoExactIngevuld, belastingTotaalJaar, bvSignalering, categorieTotalenActiveYear, categoryZakelijkPercentageEff, confirmPeriodeAsIs, costBreakdownByQuarter, costBreakdownByYear, dashboardAangifteIndicatie, dashboardVpbBreakdown, dashboardVpbIndicatie, dgaSalarisByYear, eenvoudigLease, eigenPriveIbans, evVerloop, fiscaalVoorJaar, gedeeldeEnergieForActiveYear, gedeeldeGemeentelijkeKostenForActiveYear, gedeeldeHuurForActiveYear, heeftLeaseAutoDossierBreed, holdingSummaryCard, ibEstimate, kostenTotaalByYear, leaseGroepenEenv, movePeriodeToQuarter, ondernemersaftrekPerJaar, overigeDelen, periodeSignalenActiefJaar, priGroupForYear, priGroupShown, priGroupWeergave, priveOnlyDossier, priveOverzicht, quarterlyBtwData, rcVerloop, rekeningenVoorGroep, yearCoverage, yearlyOpenOB, yearlySummaries, yearlySummary, zakGroupForYear, zakGroupWeergave, zetEenvoudigLease, zvwEstimate } = useJaarGroepen({ accountTypeByFile, activaDetails, activaSummary, activeYear, autoActivaDetails, autoStatus, autoWizardStatus, bevestigdInBulkVenster, bevestigdeControles, btwVerlegd, categoryZakelijkPercentage, classified, eenvoudigActief, effectiveCategoryBtwRates, eigenRekeningenExtra, eigenRekeningenGeladen, energieZakelijkPercentageStatus, fixedCategories, gemeentelijkeKostenZakelijkPercentageStatus, groups, heeftHolding, holdingBoekingen, holdingBoekingenSectionRef, huurZakelijkPercentageStatus, importDiagnostics, kmVergoedingDetails, korRegeling, kwartaalStatus, leaseDetails, leaseSummary, loanDetails, loanSummary, modus, overigInkomenBox1, ownAccountByFile, periodeQuarterOverrides, priveAntwoorden, rechtsvorm, reviewedOverigKeys, reviewedPeriodeKeys, reviewedPersonKeys, setBevestigdeControles, setPeriodeQuarterOverrides, setReviewedPeriodeKeys, setShowHoldingBoekingen, snapshotBeforeAction, startersaftrekEff, tariefOverrides, voorbelastingExcluded, werkruimteStatus, years, zaLegacyJaDefault, zelfstandigenaftrekStatus, appLaat });
  const { aansluitControleInfo, businessAdvies, checklistData, incompleteActivaCount, incompleteLeasesCount, incompleteLoansCount, priveRekeningGeladen, rekeningTypeTekst, volledigeJaren, yearlyProgress, zakelijkRekeningGeladen } = useRekeningOverzicht({ balansOpen, accountTypeByFile, activaDetails, activaSummary, activeYear, autoStatus, bevestigdInBulkVenster, bevestigdeControles, btwVerlegd, categoryZakelijkPercentageEff, classified, confirmedLeaseTypeKeys, effectiveCategoryBtwRates, eigenRekeningenExtra, eigenRekeningenGeladen, energieZakelijkPercentageStatus, fileContinuity, gemeentelijkeKostenZakelijkPercentageStatus, groups, heeftLeaseAutoDossierBreed, huurZakelijkPercentageStatus, ibEstimate, ibStatus, korRegeling, kwartaalStatus, leaseDetails, leaseSummary, loanDetails, loanSummary, modus, parsedFiles, periodePerSoort, periodeQuarterOverrides, priGroupForYear, priveOverzicht, quarterlyBtwData, rechtsvorm, reviewedOverigKeys, reviewedPersonKeys, voorbelastingExcluded, vpbStatus, yearlyOpenOB, yearlySummary, years, zakGroupForYear, zelfstandigenaftrekStatus, zvwEstimate, zvwStatus });

  // ---- Dashboard-overzicht (v217-v219) — dossierbrede + per-jaar + situationele kaarten met live
  // cijfers, elk een snelkoppeling naar de bijbehorende sectie verderop op dezelfde pagina.
  // v222: dit blok staat hier bewust op TWEE manieren precies goed geplaatst, allebei nodig:
  // 1) Het leest yearlyProgress/yearlySummary/loanSummary/leaseSummary/checklistData/bvSignalering/
  //    periodeMismatches, die hierboven (allemaal `const`) al gedeclareerd zijn — hoger in de
  //    component (zoals in v217/v218) gaf een "Cannot access before initialization"-crash.
  // 2) Het staat VÓÓR de vroege returns hieronder (showStartupChoice/!loaded) — hooks (useMemo) MOETEN
  //    bij elke render in dezelfde volgorde aangeroepen worden; erna zetten (zoals per ongeluk in
  //    v221 gebeurde) betekent dat deze twee useMemo's worden OVERGESLAGEN zolang het project nog aan
  //    het laden is, en er dus bij de overgang naar "geladen" ineens twee hooks BIJKOMEN — exact de
  //    "Rendered more hooks than during the previous render"-crash (ook een wit scherm, met dank aan
  //    de ErrorBoundary die dit nu tenminste zichtbaar maakt in plaats van stil te falen).
  // V90 — jumpToSection wordt aangeroepen vanuit onClick-handlers die in useMemo-kaarten zijn vastgelegd
  // (controlerenDashboardCards e.d.); die zagen daardoor een verouderde activeTab/expandedCardKeys en
  // deden soms niets (bijv. na "Terug naar Overzicht" of een zelf ingeklapte kaart). Lezen via refs = altijd actueel.
  const expandedLiveRef = useRef(expandedCardKeys);
  expandedLiveRef.current = expandedCardKeys;
  const activeTabLiveRef = useRef(activeTab);
  activeTabLiveRef.current = activeTab;
  // Klapt het inklapbare paneel in de doelsectie open (zie components/shared/useOpenOnJump.js).
  // release30V7 — scrollen met ruimte voor de vaste stappenbalk bovenaan (Controleren/Instellingen):
  // anders viel de kop van het doelpaneel eronder en zag je alleen het paneel dáárna.
  const scrollNaarSectie = (el) => {
    if (!el) return;
    const balk = document.querySelector("[data-stappenbalk]");
    const ruimte = balk && balk.offsetParent !== null ? Math.ceil(balk.getBoundingClientRect().height) + 24 : 16;
    el.style.scrollMarginTop = `${ruimte}px`;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const openPaneelIn = (el) => { el?.querySelector?.("section")?.dispatchEvent(new Event("bankoverzicht-open")); };
  const jumpToSection = (ref) => {
    if (ref === leasesSectionRef) autoOpenLeaseWizard();
    // v281 — als deze ref bij een kaart hoort waarvan de zichtbaarheid afhangt van de
    // uitgeklapt/ingeklapt-stand (zie REF_COLLAPSE_KEYS hierboven), en de kaart staat nu niet in de
    // daarvoor benodigde stand, is de sectie op dit moment niet gemount — eerst de kaart in de juiste
    // stand zetten, dan pas (na een extra render) scrollen, anders gebeurt er niets (ref.current is
    // null).
    const visibilityEntry = REF_COLLAPSE_KEYS.find(([r]) => r === ref);
    const visibilityKey = visibilityEntry ? visibilityEntry[1] : null;
    const requiredExpanded = visibilityEntry ? visibilityEntry[2] : null;
    const needsToggle = !!(visibilityKey && !!expandedLiveRef.current[visibilityKey] !== requiredExpanded);
    if (needsToggle) {
      setExpandedCardKeys((prev) => ({ ...prev, [visibilityKey]: requiredExpanded }));
    }
    const entry = REF_TAB_ENTRIES.find(([r]) => r === ref);
    const targetTab = entry ? entry[1] : null;
    if (targetTab && targetTab !== activeTabLiveRef.current) {
      // Sectie zit op een ander tabblad: eerst wisselen, dan pas scrollen (zie de useEffect
      // hieronder — deze ref staat nu nog op display:none).
      setActiveTab(targetTab);
      setPendingScrollRef(ref);
      return;
    }
    if (needsToggle) {
      // Zelfde tabblad, maar de sectie moet eerst weer (op)nieuw gemount worden nu de kaart net van
      // stand is gewisseld — via dezelfde pendingScrollRef-route als een tabwissel hierboven.
      setPendingScrollRef(ref);
      return;
    }
    if (!ref.current) { setPendingScrollRef(ref); return; }
    openPaneelIn(ref.current);
    setTimeout(() => scrollNaarSectie(ref.current), 50);
  };
  // Voert de scroll pas uit nadat het doel-tabblad daadwerkelijk actief (en dus zichtbaar) is
  // geworden — requestAnimationFrame wacht op de eerstvolgende render/paint na de tabwissel. Ook
  // opnieuw triggeren op expandedCardKeys (Fase 3): na het automatisch inklappen van een kaart
  // (zie jumpToSection hierboven) moet er ook zonder tabwissel een extra render/paint afgewacht
  // worden vóórdat de doel-sectie weer gemount is.
  useEffect(() => {
    if (!pendingScrollRef) return;
    // V90 — wacht tot de sectie echt gemount is (max ~40 frames) i.p.v. na één frame op te geven
    let raf, pogingen = 0, gestopt = false;
    const probeer = () => {
      if (gestopt) return;
      const el = pendingScrollRef.current;
      if (el) {
        openPaneelIn(el);
        scrollNaarSectie(el);
        setPendingScrollRef(null);
      } else if (pogingen++ < 40) {
        raf = requestAnimationFrame(probeer);
      } else {
        setPendingScrollRef(null);
      }
    };
    raf = requestAnimationFrame(probeer);
    return () => { gestopt = true; cancelAnimationFrame(raf); };
  }, [activeTab, expandedCardKeys, pendingScrollRef]);
  const dashboardCards = useDashboardCards({
    modus,
    aansluitControleInfo, accountTypeByFile, activeYear, btwSettingsSectionRef, btwVerlegd,
    businessAdvies, bvSignalering, bvSignaleringSectionRef, checklistData, checklistSectionRef,
    confidenceSectionRef, confidenceSummary, confirmedLeaseTypeKeys, dashboardAangifteIndicatie, detailsSectionRef,
    duplicatePendingBreakdown, duplicatesSectionRef, ibStatus, incomeReviewSectionRef, incompleteLeasesCount,
    incompleteLoansCount, jumpToSection, korRegeling: korJaarActief, leaseDetails, leaseSummary,
    leasesSectionRef, loanDetails, loanSummary, loansSectionRef, overigReviewSectionRef,
    pendingDuplicateCount, pendingIncomeReview, pendingOverigReview, pendingPersonReview, personReviewSectionRef,
    quarterlyBtwData, rechtsvorm, setDismissedDuplicateNotice, setShowDuplicateDetails, setOpenConfidenceLevel, setShowAangifteYearPicker,
    setShowMultiYearModal, setShowOverigReview, setShowPersonReview, setShowQuarterlyBtwModal, transactions, startBtwOverzicht: () => startBtwOverzicht(), // beide-V7R8 — komt verderop uit useRapporten
    vpbStatus, yearlyProgress, yearlySummary, zvwStatus,
  });

  // v240 — hoeveel geladen bestanden een saldo-afwijking hebben (per bestand zelf, via
  // checkBalanceConsistency) of een echt aansluitgat hebben met het volgende bestand van dezelfde
  // rekening (computeFileContinuity). Gebruikt door de "Import controle"-kaart in het mini-
  // dashboard op het Controleren-tabblad hieronder. v260 — de twee soorten afwijking hebben elk hun
  // eigen, losstaande drempel: de saldocontrole bínnen één bestand blijft bij €100 (ongewijzigd,
  // zie INTRA_FILE_BALANCE_THRESHOLD), de aansluiting tússen bestanden gebruikt nu de rode grens
  // van de drie niveaus (€1000, zie classifyContinuityGap) — een verschil van €500–€999 daar is nu
  // "geel" (de moeite waard om te bekijken) en telt hier bewust niet meer als een telbaar probleem.
  const controlerenImportProblemCount = useMemo(() => {
    const balansProblemen = importDiagnostics.filter(
      (d) => d.balanceCheck && !d.balanceCheck.ok && Math.abs(d.balanceCheck.diff) >= INTRA_FILE_BALANCE_THRESHOLD && !bevestigdeControles[saldoControleSleutel(d)]
    ).length;
    const aansluitProblemen = fileContinuity.filter((c) => !c.ok && classifyContinuityGap(c.diff) === "rood").length;
    return balansProblemen + aansluitProblemen;
  }, [importDiagnostics, fileContinuity, bevestigdeControles]);

  // v240 — Mini-dashboard voor tabblad "Controleren": dezelfde kaartstijl als Overzicht, maar dan
  // precies de items die je tijdens het daadwerkelijk controleren van een dossier afloopt (import,
  // classificatie, openstaande overboekingen/tegenpartijen, duplicaten, factuurperiode) — bij elkaar
  // op de plek waar je toch al aan het controleren bent, i.p.v. terug te moeten naar Overzicht.
  // "Factuurperiode" stond eerder op Overzicht en is hiernaartoe verhuisd (zie dashboardCards
  // hierboven, waar die kaart is weggehaald).
  const yearPeriod = useMemo(() => berekenJaarPeriodes(allTransactions), [allTransactions]);
  // Aanvullende controles (C1 dekking, C2 terugkerende betalingen, C3 jaarvergelijking)
  const aanvullendeControles = useMemo(() => {
    if (!allTransactions.length) return null;
    return {
      dekking: berekenDekking({ allTransactions, importDiagnostics, fileContinuity, accountTypeByFile, ownAccountByFile, bevestigd: bevestigdeControles }),
      terugkerend: vindTerugkerendeInconsistenties({ classified, overridesByRow, bevestigd: bevestigdeControles }),
      sprongen: vindJaarSprongen({ classified, bevestigd: bevestigdeControles, gatenAlleen: rechtsvorm !== "bv" }),
      kostenIn: vindInkomstenInKosten({ classified, bevestigd: bevestigdeControles }),
      // nieuw-V11R0 — regressietest 5-12
      uitgavenAlsOmzet: modus?.berekening === "prive" ? [] : vindUitgavenAlsOmzet({ classified, bevestigd: bevestigdeControles }),
      dubbeleBetalingen: vindDubbeleBetalingen({ classified, bevestigd: bevestigdeControles }),
      btwSchuld: vindGroeiendeBtwSchuld({ yearlyOpenOB, classified, bevestigd: bevestigdeControles, korRegeling: korRegeling && !heeftKorPeriode() }),
      leaseSignalen: vindLeaseSignalen({ leaseSummary, leaseDetails, classified, bevestigd: bevestigdeControles }),
      gatenAlleen: rechtsvorm !== "bv",
      eenzijdig: gezamenlijkePeriode(periodePerSoort.Zakelijk, periodePerSoort.Prive)?.eenzijdig || [],
      factuurjaar: factuurjaarOverzicht(classified),
      factuurjaarUit: !!bevestigdeControles?.factuurjaar?.uit,
      kostenVorigJaar: classified.filter((t) => t.kostenjaarVerschoven),
      // nieuw-V3R0 — grote teruggaven (>= € 1.000) in januari–juni in een kostencategorie: horen ze bij het vorige jaar?
      grooteTeruggaven: (() => {
        const jaren = new Set(allTransactions.map((t) => t.year));
        return classified.filter((t) => !t.isMirror && !t.kostenjaarVerschoven && t.amount >= 1000 && fiscalTreatmentOf(t.category, t) === "kosten"
          && Number(String(t.month || "").split("-")[1]) <= 6 && jaren.has(t.year - 1) && !bevestigdeControles?.[`teruggave|${t.id}`]
          && jaarUitOmschrijving(t) !== t.year) // jaar staat al in de omschrijving: niet vragen
          .sort((a, b) => b.amount - a.amount);
      })(),
      jaren: [...new Set(allTransactions.map((t) => t.year))],
      // V2R7 — Boska 18-12: bankaankoop met de aanschafwaarde inclusief btw (de btw is al voorbelasting).
      // V3R0 — buitenlandse digitale diensten: btw verlegd (4b/5b) of toch met Nederlandse btw. Open zolang niet bevestigd.
      buitenlandVerlegd: modus?.berekening === "prive" || (korRegeling && !heeftKorPeriode()) ? [] : buitenlandOverzicht(classified, bevestigdeControles).filter((b) => !b.bevestigd),
      korVerlegd: modus?.berekening === "prive" || !korRegeling ? [] : korVerlegdOverzicht(classified, bevestigdeControles).filter((j) => !j.bevestigd),
      // V3R5 — KOR: de boeking waarmee de omzet in een KOR-jaar boven € 20.000 komt (daar stopt de KOR direct).
      korGrens: modus?.berekening === "prive" || !korRegeling || rechtsvorm === "bv" ? [] : korGrensOverschrijding(classified, bevestigdeControles, (t) => t.amount - computeBtw(t, categoryBtwRates, btwVerlegd)).filter((g) => !g.bevestigd),
      // V3R3 — controle 2.5: per jaar de bedrijfsmiddelen met een nog open KIA-vraag (Ja/Nee).
      kiaVragen: modus?.berekening === "prive" ? [] : [...new Set([...allTransactions.map((t) => t.year), ...kiaJaren()])].sort().map((jaar) => ({ jaar, ...kiaVoorJaar(jaar) })).filter((j) => j.items.some((i) => !i.klein)),
      activaInclBtw: modus?.berekening === "prive" ? [] : activaSummary.map((a) => {
        const r = lijktInclusiefBtw(a, activaDetails[a.key], effectiveCategoryBtwRates);
        return r && { key: a.key, naam: activaDetails[a.key]?.naam || a.naam, datum: a.tx.date, ...r };
      }).filter(Boolean),
    };
  }, [allTransactions, importDiagnostics, fileContinuity, accountTypeByFile, ownAccountByFile, classified, overridesByRow, bevestigdeControles, rechtsvorm, modus, periodePerSoort, yearlyOpenOB, korRegeling, korPeriodeKey, categoryBtwRates, btwVerlegd, leaseSummary, leaseDetails, activaSummary, activaDetails, effectiveCategoryBtwRates, kiaSleutel()]);
  // V3R5 — omzetgrens KOR overschreden: de KOR stopt op de datum van die verkoop. Zonder periode: KOR vanaf het eerste jaar.
  const zetKorPeriodeWithUndo = withUndo("KOR-periode aangepast", setKorPeriode);
  const korStoptHier = (g) => {
    const eerste = Math.min(...[...new Set(allTransactions.map((t) => t.year))].filter(Number.isFinite), g.jaar);
    zetKorPeriodeWithUndo((prev) => ({ ...(prev && prev.vanafJaar ? prev : { vanafJaar: eerste, vanafKwartaal: 1 }), totSoort: "grens", totDatum: g.datum, totJaar: null, totKwartaal: null }));
  };
  // V3R3 — controle 2.5: KIA-antwoord per bedrijfsmiddel ("ja" | "uitgesloten"); lease-object: op het eerste contract van de groep.
  const zetKia = (item, status) => {
    if (item.soort === "lease") {
      snapshotBeforeAction("KIA-antwoord");
      setLeaseDetails((prev) => {
        const d = prev?.[item.key]; if (!d) return prev;
        if (Array.isArray(d.contracts) && d.contracts.length > 0) {
          const contracts = d.contracts.map((c, i) => (i === item.segment ? { ...c, kiaStatus: status } : c));
          return { ...prev, [item.key]: { ...d, contracts } };
        }
        return { ...prev, [item.key]: { ...d, kiaStatus: status } };
      });
    } else setActivaDetailField(item.key, { ...(activaDetails[item.key] || {}), kiaStatus: status });
  };
  const zetActivaExcl = (key, excl) => setActivaDetailField(key, { ...(activaDetails[key] || {}), aanschafwaarde: excl });
  // beide-V11R7 — omzet in het factuurjaar aan/uit, of één boeking toch in het jaar van ontvangst (classification/factuurjaar.js).
  const zetFactuurjaar = (uit) => setBevestigdeControles((prev) => ({ ...(prev || {}), factuurjaar: { ...(prev?.factuurjaar || {}), uit } }));
  const zetFactuurjaarBoeking = (id, niet) => setBevestigdeControles((prev) => {
    const oud = prev?.factuurjaar || {};
    const set = new Set(oud.niet || []);
    if (niet) set.add(id); else set.delete(id);
    return { ...(prev || {}), factuurjaar: { ...oud, niet: [...set] } };
  });
  // nieuw-V3R0 — teruggave in een kostencategorie bij het vorige jaar laten tellen (of weer terug).
  const zetVerkoopJaar = (j) => setBevestigdeControles((prev) => { const n = { ...(prev || {}) }; if (j) n.verkoopJaar = Number(j); else delete n.verkoopJaar; return n; });
  const zetKostenVorigJaar = (ids, aan) => setBevestigdeControles((prev) => {
    const set = new Set(prev?.kostenVorigJaar || []);
    const niet = new Set(prev?.kostenVorigJaarNiet || []);
    for (const id of ids) { if (aan) { set.add(id); niet.delete(id); } else { set.delete(id); niet.add(id); } }
    return { ...(prev || {}), kostenVorigJaar: [...set], kostenVorigJaarNiet: [...niet] };
  });
  const bevestigControle = (sleutel) => setBevestigdeControles((prev) => ({ ...prev, [sleutel]: true }));
  const bevestigControles = (sleutels) => setBevestigdeControles((prev) => { const next = { ...prev }; for (const k of sleutels) next[k] = true; return next; });
  const herroepControle = (sleutel) => setBevestigdeControles((prev) => { const next = { ...prev }; delete next[sleutel]; return next; });
  const toepassenTerugkerend = (t) => {
    snapshotBeforeAction(`Terugkerende betalingen ${t.naam} → ${t.hoofdCategorie}`);
    setOverridesByRow((prev) => { const next = { ...prev }; for (const a of t.afwijkend) next[a.id] = { ...(prev[a.id] || {}), category: t.hoofdCategorie, type: t.hoofdType }; return next; });
  };
  // release33V7 — bijschrijvingen van één tegenpartij in een kostencategorie naar een andere categorie (bijv. omzet).
  const verplaatsBijschrijvingen = (ids, categorie, naam) => {
    snapshotBeforeAction(`Boekingen ${naam} → ${categorie}`);
    const type = mainCategoryOf(categorie) === "Privé" ? "Prive" : "Zakelijk"; // beide-V10R9 — privékeuze is geen zakelijke boeking
    setOverridesByRow((prev) => { const next = { ...prev }; for (const id of ids) next[id] = { ...(prev[id] || {}), category: categorie, type }; return next; });
  };
  // release22V9 — alle betalingen van deze terugkerende reeks op een zelf gekozen categorie zetten.
  const toepassenTerugkerendAlle = (t, categorie, type) => {
    snapshotBeforeAction(`Terugkerende betalingen ${t.naam} → ${categorie}`);
    setOverridesByRow((prev) => { const next = { ...prev }; for (const a of t.alle || []) next[a.id] = { ...(prev[a.id] || {}), category: categorie, type }; return next; });
  };
  // V3R7 — springt de app voor een open punt naar een ander jaar, dan een melding met "Terug naar {jaar}" (mockup V3R7).
  const [jaarMelding, setJaarMelding] = useState(null); // { van, naar }
  const activeYearLiveRef = useRef(activeYear);
  activeYearLiveRef.current = activeYear;
  const naarJaarVoorPunt = useCallback((j) => {
    const n = Number(j);
    const huidig = activeYearLiveRef.current;
    if (!n || n === Number(huidig)) return;
    setJaarMelding({ van: huidig, naar: n });
    setActiveYear(n);
  }, []);
  useEffect(() => {
    if (jaarMelding && Number(activeYear) !== Number(jaarMelding.naar)) setJaarMelding(null);
  }, [activeYear]); // eslint-disable-line react-hooks/exhaustive-deps
  const controlerenDashboardCards = useControlerenDashboardCards({
    modus,
    confidenceSectionRef, confidenceSummary, controlerenImportProblemCount, duplicatePendingBreakdown, duplicatesSectionRef,
    importControleSectionRef, incomeReviewSectionRef, jumpToSection, overigReviewSectionRef, pendingDuplicateCount,
    pendingIncomeReview, pendingOverigReview, pendingPersonReview, personReviewSectionRef, setDismissedDuplicateNotice,
    setOpenConfidenceLevel, setShowOverigReview, setShowPersonReview, transactions, activeYear, setActiveYear: naarJaarVoorPunt,
    balansOpen: rechtsvorm !== "bv" && !priveOverzicht ? balansOpen : null, balansCheckRef,
    aanvullendOpen: telAanvullend(aanvullendeControles), aanvullendRef,
  });

  // v261 — telt, over alle (niet-vaste-tarief) subtype-categorieën, hoeveel er op 21%/9%/0% staan —
  // gebruikt door de "BTW-instellingen"-kaart hieronder. Losstaand van het actieve jaar: dit zijn
  // dossierbrede instellingen, geen jaargebonden aannames.
  const btwRateCounts = useMemo(() => {
    let c21 = 0, c9 = 0, c0 = 0;
    for (const main of MAIN_CATEGORY_ORDER) {
      for (const c of subtypesForMainCategory(main)) {
        if (FIXED_BTW_RATE_CATEGORIES[c] != null) continue;
        const rate = categoryBtwRates[c] ?? 21;
        if (rate === 21) c21++;
        else if (rate === 9) c9++;
        else c0++;
      }
    }
    return { c21, c9, c0 };
  }, [categoryBtwRates]);

  // v246 — mini-dashboard voor tabblad "Instellingen", zelfde soort kaarten als op Overzicht/
  // Controleren (zie dashboardCards/controlerenDashboardCards hierboven) maar dan precies de
  // instellingen-items die een compleet/onvolledig-status hebben: Leningen, Lease en Activa
  // (rentepercentages/afschrijving nodig voor een kloppende winstberekening), Persoonlijke aannames
  // (urencriterium voor de zelfstandigenaftrek — bepaalt of die aftrek uberhaupt van toepassing is)
  // en BTW-instellingen (KOR/btw-verlegd, dezelfde kaart als al op Overzicht stond — hier ook, want
  // de daadwerkelijke instelling staat nu fysiek op dit tabblad). Categorie-/tegenpartijregels en de
  // andere pure configuratielijsten (geen vaste lijst met wel/niet-compleet) staan er bewust niet
  // bij, net zoals "Geladen files" ook geen eigen kaart kreeg op het Controleren-dashboard.
  const instellingenDashboardCards = useInstellingenDashboardCards({
    modus,
    aannamesSectionRef, activaSectionRef, activaSummary, activeYear, autoStatus,
    btwRateCounts, btwSettingsSectionRef, btwVerlegd, businessExpenseEntries, businessIncomeEntries,
    categorieTotalenActiveYear, categoryPercentageSectionRef, categoryZakelijkPercentage, energieZakelijkPercentageStatus, gedeeldeEnergieForActiveYear,
    gedeeldeGemeentelijkeKostenForActiveYear, gedeeldeHuurForActiveYear, gemeentelijkeKostenZakelijkPercentageStatus, huurZakelijkPercentageStatus, incomeRatesSectionRef,
    incompleteActivaCount, incompleteLeasesCount, incompleteLoansCount, jumpToSection, korRegeling: korJaarActief,
    leaseSummary, leasesSectionRef, loanSummary, loansSectionRef, parsedFiles,
    rechtsvorm, setExpandedBusinessExpenseList, setExpandedBusinessIncomeList, startersaftrekStatus, startersaftrekEff, transactions,
    zaLegacyJaDefault, zelfstandigenaftrekStatus,
  });

  // Fase 2 (bouwvoorstel Stijl F) — groepeert de bestaande controlerenDashboardCards/
  // instellingenDashboardCards (dezelfde berekeningen, geen nieuwe) in precies de 5 categorieën uit
  // het bouwvoorstel, weergegeven als SectionCard (dezelfde kaartstijl als Overzicht, fase 1)
  // i.p.v. de oudere DashboardOverview-tegel. Een paar categorieën ("Categorieën",
  // "Aansluiting & detail" op Controleren; "Automatisering" op Instellingen) hadden nog geen eigen
  // kaart/telling — die krijgen hier een informatieve kaart (geen nieuw berekend aantal) die naar de
  // bestaande sectie springt. De onderliggende panelen/componenten en hun logica blijven ongewijzigd.
  const controlerenCardsByKey = useMemo(
    () => Object.fromEntries(controlerenDashboardCards.map((c) => [c.key, c])),
    [controlerenDashboardCards]
  );
  const instellingenCardsByKey = useMemo(
    () => Object.fromEntries(instellingenDashboardCards.map((c) => [c.key, c])),
    [instellingenDashboardCards]
  );
  // Groepeert een aantal bestaande kaarten (by key) tot 1 SectionCard: elk lid wordt 1 regel
  // (🟢/🟠/🔴 + de bestaande waarde), de "ergste" tone van de leden bepaalt de tone van de groep, en
  // een klik springt naar het lid dat aandacht nodig heeft (of anders het eerste lid).
  const groupCards = (membersByKey, memberKeys, extra) => {
    const members = memberKeys.map((k) => membersByKey[k]).filter(Boolean);
    if (members.length === 0) return extra || null;
    // release22V4 — "niets te controleren" (neutral) telt niet zwaarder dan "in orde" (ok): de kaart wordt
    // alleen grijs als álle onderdelen grijs zijn; oranje/rood gaan zoals altijd voor.
    const toneRank = { risk: 3, attention: 2, ok: 1, neutral: 0 };
    const worstTone = members.reduce((acc, m) => (toneRank[m.tone] > toneRank[acc] ? m.tone : acc), "neutral");
    const primary = members.find((m) => m.tone === "risk") || members.find((m) => m.tone === "attention") || members[0];
    const lines = members.flatMap((m) =>
      m.lines
        ? m.lines
        : [
            {
              label: m.title,
              value: `${m.tone === "ok" ? "🟢 " : m.tone === "attention" ? "🟠 " : m.tone === "risk" ? "🔴 " : ""}${m.value ?? m.subtitle ?? ""}`,
            },
          ]
    );
    return { tone: worstTone, lines, onClick: primary.onClick, hint: primary.hint };
  };
  // Fase 3 — maakt een kaart "uitklapbaar": i.p.v. naar de sectie te springen, klapt de kaart zelf
  // open en toont dan (via expandedContent) een live kopie van het volledige onderliggende paneel,
  // met dezelfde props/state als de sectie verderop op de pagina — geen nieuwe berekening, alleen
  // hetzelfde paneel ook hier tonen. Alleen toegepast op kaarten die 1-op-1 uit kant-en-klare,
  // zelfstandige paneelcomponenten bestaan (geen met andere ui-state verweven inline secties) — zie
  // de toelichting bij de kaarten hieronder voor welke dat (nog) niet zijn.
  const withExpand = (card, key, expandedContent) => {
    if (!card) return null;
    const isOpen = !!expandedCardKeys[key];
    // v283 — "Uitklappen ↓" hernoemd naar hetzelfde "Alle …… bekijken"-patroon als de RollupCard-
    // knoppen op tabblad "Overzicht" ("Alle controles bekijken →" e.d.), op verzoek om dit
    // consistent te maken. "Inklappen ↑" (uitgeklapte stand) blijft ongewijzigd — dat werd niet
    // gevraagd.
    return {
      ...card,
      expandable: true,
      expanded: isOpen,
      expandedContent,
      onClick: () => toggleCardExpand(key),
      actionLabel: isOpen ? "Inklappen ↑" : "Bekijken", // V3R8 — korter: brak over twee regels op de iPad
    };
  };
  const controlerenCardGroups = useControlerenCardGroups({
    balansCheck: rechtsvorm !== "bv" && !priveOverzicht ? {
      lijst: (balansPerJaar[activeYear] || []).filter((m) => !(m.k.startsWith("spaarsaldo:") && bevestigdeControles?.[`omzetrek|${m.k.split(":")[1]}`])).map((m) => ({ ...m, bevestigd: !!bevestigdeControles?.[balansSleutel(activeYear, m.k)] })),
      onBevestig: (k, j = activeYear) => bevestigControle(balansSleutel(j, k)),
      onHerroep: (k, j = activeYear) => herroepControle(balansSleutel(j, k)),
      onOmzet: (iban) => bevestigControle(`omzetrek|${iban}`),
      omzetRekeningen, onOmzetTerug: (iban) => herroepControle(`omzetrek|${iban}`),
      onBestandToevoegen: () => startBankbestandToevoegen(),
      // V3R7 — tweede knop bij een Balanscheck-punt: naar de boekingen of instelling die erbij hoort (punt blijft open).
      onUitzoeken: (k, j) => {
        if (Number(j)) naarJaarVoorPunt(j);
        if (k.startsWith("btw:") || k.startsWith("btwprive:")) setShowQuarterlyBtwModal(true);
        else if (k.startsWith("verschil:")) setTimeout(() => jumpToSection(categorySectionRef), 50);
        else if (k.startsWith("lease:")) jumpToSection(leasesSectionRef);
        else if (k.startsWith("lening:")) jumpToSection(loansSectionRef);
        else if (k.startsWith("overig:")) { setShowOverigReview(true); setShowPersonReview(false); jumpToSection(overigReviewSectionRef); }
      },
      // V1R6 — Boska 7-12: "Waar is dit geld gebleven?" (opgeslagen bij beginsaldoZakelijk["waarheen:IBAN:jaar"]).
      // V1R7 — jaar mag ook een lijst jaren zijn (één vraag voor alle jaren); antwoord dan ook per jaar als lijst.
      onWaarheen: (iban, jaar, antwoord) => { const jaren = [].concat(jaar); snapshotBeforeAction(`Geld naar ${iban} in ${jaren.join(", ")}`); setBeginsaldoZakelijk((prev) => ({ ...(prev || {}), ...Object.fromEntries(jaren.map((j, i) => [waarheenSleutel(iban, j), Array.isArray(antwoord) ? antwoord[i] : antwoord])) })); },
      // V1R8 — boekwaarde bij verkoop overnemen uit de activalijst.
      onStakingBoekwaarde: (jaar, bedrag) => { snapshotBeforeAction(`Boekwaarde verkoop ${jaar}`); setTariefOverridesState((prev) => ({ ...(prev || {}), [jaar]: { ...(prev?.[jaar] || {}), staking: { ...(prev?.[jaar]?.staking || {}), boekwaarde: bedrag } } })); },
      onWaarheenTerug: (iban, jaar) => { snapshotBeforeAction(`Geld naar ${iban} in ${jaar} terug`); setBeginsaldoZakelijk((prev) => { const { [waarheenSleutel(iban, jaar)]: _weg, ...rest } = prev || {}; return rest; }); },
      onWaarheenKosten: (iban, jaar, categorie) => { // jaar: getal of lijst jaren
        const norm = (x) => String(x || "").replace(/\s+/g, "").toUpperCase();
        const ids = classified.filter((tx) => !tx.isMirror && tx.amount < 0 && tx.date && [].concat(jaar).includes(new Date(tx.date).getFullYear()) && norm(tx.counterpartyIban) === iban && tx.category === "Interne overboeking").map((tx) => tx.id);
        if (ids.length) verplaatsBijschrijvingen(ids, categorie, iban);
      },
      waarheenAntwoorden: Object.entries(beginsaldoZakelijk || {}).filter(([k, v]) => k.startsWith("waarheen:") && v && Number(k.split(":")[2]) === Number(activeYear)).map(([k, v]) => ({ iban: k.split(":")[1], jaar: Number(k.split(":")[2]), ...v })),
      andereJaren: Object.keys(balansOpen).filter((j) => balansOpen[j] > 0 && Number(j) !== Number(activeYear)).sort(),
      // nieuw-V10R2 — Boska 23-11 ("ik kan ze niet zien"): open punten van de andere jaren ook tonen.
      andereLijsten: Object.fromEntries(Object.keys(balansOpen).filter((j) => balansOpen[j] > 0 && Number(j) !== Number(activeYear)).map((j) => [j, balansOpenVan(j)])),
    } : null, balansCheckRef, aanvullendRef,
    rechtsvorm, confidenceOpenJaren: confidenceSummary?.openJaren || [], setActiveYear, overlapKoppeling: overlapKoppeling.overlap,
    PRIVE_ONLY_HUISVESTING_STANDAARD_NUL, aannamesSectionRef, aansluitControleInfo, accountTypeByFile, activaDetails,
    activaSectionRef, activaSummary, activeYear, autoStatus, autoWizardStatus,
    btwVerlegd, bulkMarkOverigAsPriveOpname, bulkMarkOverigAsWinkelsDivers, categorieTotalenActiveYear, categoryPercentageSectionRef,
    categoryZakelijkPercentage, classified, confidenceSectionRef, confirmClassificationCorrect, confirmLeaseType,
    confirmOverigAsIs, confirmPersonAsIs, requestCategoryChange, confirmedLeaseTypeKeys, confirmedSeparateGroups, controlerenCardsByKey,
    detailsSectionRef, duplicateGroups, duplicatePendingBreakdown, duplicatesSectionRef, effectiveCategoryBtwRates,
    energieZakelijkPercentageStatus, expandedCardKeys, expandedTable, fileContinuity, fingerprintByTxId,
    gedeeldeEnergieForActiveYear, gedeeldeGemeentelijkeKostenForActiveYear, gedeeldeHuurForActiveYear, gemeentelijkeKostenZakelijkPercentageStatus, groupCards,
    aanvullendeControles, bevestigControle, bevestigControles, herroepControle, bevestigdeControles, toepassenTerugkerend, toepassenTerugkerendAlle, verplaatsBijschrijvingen, zetFactuurjaar, zetFactuurjaarBoeking, zetKostenVorigJaar, zetVerkoopJaar,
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
    showDuplicateDetails, showOverigReview, showPersonReview, startersaftrekStatus, tariefOverrides, setTariefOverridesState, overigInkomenBox1, setOverigInkomenBox1State: setOverigInkomenBox1Met, years, transactionNotes,
    transactions, undoMergeLease, unmarkActivaUnknown, unmarkLeaseUnknown, unmarkLoanUnknown,
    withExpand, yearlySummary, zaLegacyJaDefault, zakGroupForYear, zakelijkRekeningGeladen,
    zelfstandigenaftrekStatus,
  });
  const dossierProfiel = useMemo(
    () => bouwDossierProfiel({
      parsedFiles, accountTypeByFile, years, rechtsvorm, heeftHolding, korRegeling, btwVerlegd, kwartaalStatus,
      autoWizardStatus, verwachteLease, verwachteLeaseOverig, verwachteLening, verwachteAOV, heeftVoorraad,
      zelfstandigenaftrekStatus, startersaftrekStatus, eigenNamen, eigenRekeningenExtra, zakelijkeSpaarRekening,
      leaseSummary, leaseMerges, confirmedLeaseTypeKeys, leaseDetails, autoStatus, modus, priveAntwoorden: modus.wizard ? priveAntwoorden : null,
    }),
    [korPeriodeKey, parsedFiles, accountTypeByFile, years, rechtsvorm, heeftHolding, korRegeling, btwVerlegd, kwartaalStatus,
      autoWizardStatus, verwachteLease, verwachteLeaseOverig, verwachteLening, verwachteAOV, heeftVoorraad,
      zelfstandigenaftrekStatus, startersaftrekStatus, eigenNamen, eigenRekeningenExtra, zakelijkeSpaarRekening,
      leaseSummary, leaseMerges, confirmedLeaseTypeKeys, leaseDetails, autoStatus, modus, priveAntwoorden]
  );
  const instellingenCardGroups = useInstellingenCardGroups({
    dossierProfiel,
    tarievenEditor: modus.berekening === "prive" ? <TarievenJaarEditor activeYear={activeYear} years={years} tariefOverrides={tariefOverrides} onSetTariefOverrides={setTariefOverridesState} groepen={PRIVE_TARIEF_GROEPEN} resolve={resolvePriveTarief} statusVoorJaar={priveTarievenStatus} toonWerkelijk={false} /> : null,
    activaDetails, activaSummary, activeYear, addBusinessExpenseKeyword, addBusinessKeyword,
    autoStatus, autoWizardStatus, automatiseringSectionRef, btwSettingsSectionRef, btwVerlegd,
    businessExpenseEntries, businessExpenseKeywords, businessIncomeEntries, businessKeywords, categorieTotalenActiveYear,
    categoryBtwRates, categoryRules, categoryZakelijkPercentage, classified, confirmedLeaseTypeKeys,
    effectiveCategoryBtwRates, eigenRekeningenExtra, eigenRekeningenGeladen, energieZakelijkPercentageStatus, expandedBusinessExpenseList,
    expandedBusinessIncomeList, expandedCardKeys, fixedCategories, gedeeldeEnergieForActiveYear, gedeeldeGemeentelijkeKostenForActiveYear,
    gedeeldeHuurForActiveYear, gemeentelijkeKostenZakelijkPercentageStatus, groupCards, huurZakelijkPercentageStatus, incomeBtwTarieven,
    incomeRatesSectionRef, instellingenCardsByKey, kmVergoedingDetails, korRegeling, korPeriode, zetKorPeriodeWithUndo, years, leaseDetails,
    leaseMerges, leaseSummary, loanDetails, loanSummary, meerdereTarievenBevestigd,
    overridesByCounterparty, privateLoanSummary, reclassifyBusinessEntry, removeBusinessExpenseKeyword, removeBusinessKeyword,
    setBtwVerlegdWithUndo, setCategoryBtwRatesWithUndo, setCategoryRulesWithUndo, setCounterpartyBtwVerlegd, setEigenRekeningenExtra,
    setExpandedBusinessExpenseList, setExpandedBusinessIncomeList, setFixedCategoriesWithUndo, setHelpPopupChapter, setIncomeRate,
    setKorRegelingWithUndo, setMeerdereTarievenBevestigd, setOverridesByCounterpartyWithUndo, snapshotBeforeAction, startersaftrekStatus,
    transactions, withExpand, yearlySummary, zaLegacyJaDefault, zelfstandigenaftrekStatus,
  });

  // ---- Navigatie (fase 1, dashboard-restyling) — de 3 tabbladen zitten nu in AppSidebar.jsx i.p.v.
  // in een sticky bovenbalk (StickyTopNav is uitgefaseerd). v271 — voorheen (net als bij de oude
  // topNavItems) pas zichtbaar zodra er transacties geladen zijn; op verzoek blijven de tabbladen nu
  // altijd zichtbaar (ook na "Wis alles" of vóór het laden van een eerste bestand) — de tabs tonen
  // dan gewoon een leeg/nul dashboard i.p.v. dat het hele linkermenu zijn navigatie verliest.
  const { basisvragenNietGestart, boekingenInfo, controlerenBadge, dashboardCardsByKey, dossierOpenBreakdown, dossierOpenPoints, dossierPct, inTeStellenItems, instellingenBadge, mobielOpenJarenVan, openBasisvragen, openBasisvragenTelling, tabsVisible, teControlerenItems, yearRing } = useDossierVoortgang({ kleinBedragInstelling, activeYear, autoExactIngevuld, autoStatus, autoWizardStatus, bevestigdInBulkVenster, categoryZakelijkPercentage, classified, confidenceSummary, controlerenDashboardCards, dashboardCards, eenvoudigActief, eenvoudigLease, eigenNamen, eigenRekeningenExtra, heeftVoorraad, instellingenDashboardCards, korRegeling, korPeriode, leaseGroepenEenv, modus, overigInkomenBox1, parsedFiles, priveAntwoorden, rechtsvorm, reviewedOverigKeys, reviewedPersonKeys, setShowMultiYearModal, setShowQuarterlyBtwModal, startersaftrekStatus, verwachteAOV, verwachteLease, verwachteLeaseOverig, verwachteLening, werkruimteStatus, yearlyProgress, years, zelfstandigenaftrekStatus });
  // nieuw-V6R6 — alleen in ontwikkeling: tellers voor de regressietest van de controles (tests/e2e/controles.mjs).
  if (import.meta.env.DEV && typeof window !== "undefined") {
    const kaart = (c) => ({ key: c.key, title: c.title, value: typeof c.value === "object" ? null : c.value, openCount: c.openCount, tone: c.tone });
    window.__bt = {
      activeYear, years, setActiveYear, confidenceSummary: { ...confidenceSummary, reviewTxList: undefined },
      controleren: controlerenDashboardCards.map(kaart), instellingen: instellingenDashboardCards.map(kaart),
      route: teControlerenItems.map((i) => ({ key: i.key, label: i.label, count: i.count, jaren: i.jaren })), inTeStellen: inTeStellenItems.map((i) => ({ key: i.key, label: i.label, count: i.count })),
      klik: Object.fromEntries([...controlerenDashboardCards, ...instellingenDashboardCards].map((c) => [c.key, c.onClick])),
      controlerenBadge, instellingenBadge, dossierOpenPoints, yearRing,
      alles: () => classified.filter((tx) => !tx.isMirror).map((tx) => ({ id: tx.id, jaar: tx.year, datum: tx.date ? new Date(tx.date).toISOString().slice(0, 10) : null, bedrag: tx.amount, naam: tx.counterparty, iban: tx.counterpartyIban, oms: String(tx.fullDescription || tx.description || "").slice(0, 160), cat: tx.category, type: tx.type, rek: tx.accountType, niveau: tx.confidence?.level, label: tx.confidence?.label, slot: !!tx.transferLocked, row: !!overridesByRow[tx.id] })),
      vraagWijziging: (q, cat) => { const tx = classified.find((t) => !t.isMirror && !(t.transferLocked && !t.transferAanpasbaar) && `${t.counterparty} ${t.description} ${t.fullDescription}`.toLowerCase().includes(q.toLowerCase()) && t.amount < 0 && t.year === activeYear); if (tx) requestCategoryChange(tx, { category: cat, type: tx.type }, { searchQuery: q }); return tx?.id; },
      openLijst: () => classified.filter((tx) => !tx.isMirror && (tx.confidence.level === "heuristic" || tx.confidence.level === "fallback") && !bevestigdInBulkVenster(tx)).map((tx) => ({ id: tx.id, jaar: tx.year, datum: String(tx.date).slice(0, 15), bedrag: tx.amount, naam: tx.counterparty, oms: String(tx.description || "").slice(0, 80), cat: tx.category, niveau: tx.confidence.level, label: tx.confidence.label, row: overridesByRow[tx.id] || null })),
      jaarOpen: Object.fromEntries(Object.entries(yearlyProgress || {}).map(([y, v]) => [y, v?.openPunten || 0])),
      perJaar: (() => {
        const r = {};
        for (const tx of classified) {
          if (tx.isMirror) continue;
          const o = (tx.confidence.level === "heuristic" || tx.confidence.level === "fallback") && !bevestigdInBulkVenster(tx);
          const y = (r[tx.year] ||= { open: 0, openExBulk: 0, overig: 0, personen: 0 });
          if (!o) continue;
          y.open++;
          if (tx.category === "Overig") y.overig++; else if (tx.category === "Overboekingen aan personen") y.personen++; else y.openExBulk++;
        }
        return r;
      })(),
    };
  }
  // V90 — vaste volgorde voor "eerstvolgende stap": eerst de importcontrole (klopt de data?), dan lease,
  // leningen en activa (die bepalen of andere open punten, zoals Overig/Overboekingen, nog nodig zijn),
  // daarna de rest. Een stap die je overslaat blijft in de lijst maar wordt niet meer als "volgende" getoond.
  const [overgeslagenStappen, setOvergeslagenStappen] = useState([]);
  const stapVolgorde = ["importControle", "leases", "loans", "activa", "aannames", "duplicates", "incomeReview", "personReview", "overigReview", "confidence"];
  const alleStappen = useAlleStappen({
    inTeStellenItems, stapVolgorde, teControlerenItems,
  });
  const {
    bouwRapportHtml, exportAangiftevoorstel, setAangiftevoorstelPreview, startBtwOverzicht, startKlantSamenvatting, startOnderbouwing,
    rapportVensters, indicatieTotaal,
  } = useRapporten({
    naarBalanscheck: (jaar) => { if (jaar) naarJaarVoorPunt(jaar); jumpToSection(balansCheckRef); }, bevestigdeControles, voorlopigeAanslag,
    accountTypeByFile, activaDetails, activaSummary, activeYear, alleStappen, beginsaldoZakelijk, autoActivaDetails, autoStatus,
    autoWizardStatus, btwVerlegd, categoryZakelijkPercentageEff, classified, dossierProfiel, eenvoudigActief,
    effectiveCategoryBtwRates, eigenNamen, energieZakelijkPercentageStatus, fileContinuity,
    gemeentelijkeKostenZakelijkPercentageStatus, heeftHolding, heeftLeaseAutoDossierBreed, heeftVoorraad,
    huurZakelijkPercentageStatus, importDiagnostics, incompleteLeasesCount, incompleteLoansCount,
    kmVergoedingDetails, korRegeling, kwartaalStatus, leaseDetails, leaseSummary, loanDetails, loanSummary,
    ondernemersaftrekPerJaar, overigInkomenBox1, periodeQuarterOverrides, priveOverzicht, priveRekeningGeladen,
    rechtsvorm, reviewedOverigKeys, reviewedPersonKeys, selectedAangifteYears, setSelectedAangifteYears,
    setShowAangifteMeerdereJaren, setShowAangifteYearPicker, startersaftrekEff, startersaftrekStatus,
    tariefOverrides, voorbelastingExcluded, werkruimteStatus, yearPeriod, yearlySummaries, years, zaLegacyJaDefault,
    zelfstandigenaftrekStatus,
  });
  // nieuw-V9R8 — Balanscheck: na elke wijziging die de balans raakt de meldingen per jaar opnieuw bepalen (na het tekenen).
  useEffect(() => {
    if (rechtsvorm === "bv" || priveOverzicht || !years.length || !classified.length) { setBalansPerJaar({}); return undefined; }
    const t = setTimeout(() => {
      try { setBalansPerJaar(haalMeldingen(bouwRapportHtml([...years].sort(), "met"))); } catch { setBalansPerJaar({}); }
    }, 300);
    return () => clearTimeout(t);
  }, [classified, years, leaseDetails, loanDetails, activaDetails, autoActivaDetails, autoWizardStatus, reviewedOverigKeys, reviewedPersonKeys, kwartaalStatus, beginsaldoZakelijk, accountTypeByFile, rechtsvorm, priveOverzicht, effectiveCategoryBtwRates, btwVerlegd, voorbelastingExcluded, korRegeling, periodeQuarterOverrides, huurZakelijkPercentageStatus, energieZakelijkPercentageStatus, gemeentelijkeKostenZakelijkPercentageStatus, categoryZakelijkPercentageEff, autoStatus, kmVergoedingDetails, leaseSummary, loanSummary, tariefOverrides, overigInkomenBox1]); // eslint-disable-line react-hooks/exhaustive-deps
  // nieuw-V7R9 — fiscale regressietest (tests/regressie/fiscaal.mjs): de jaartotalen van het rapport over alle jaren (alleen DEV).
  if (import.meta.env.DEV && typeof window !== "undefined" && window.__bt) {
    window.__bt.fiscaal = () => { bouwRapportHtml([...years].sort()); return { rechtsvorm, prive: !!priveOverzicht, jaren: rechtsvorm === "bv" ? laatsteJaarTotalenBv() : laatsteJaarTotalen() }; };
    window.__bt.km = () => ({ autoStatus, kmVergoedingDetails }); // nieuw-V8R1 — controle km-vergoeding
    window.__bt.kor = (r, p = null) => { setKorRegeling(r); setKorPeriode(p); }; // V3R5 — controle KOR per periode
    window.__bt.korGrens = () => (aanvullendeControles?.korGrens || []).map((g) => ({ jaar: g.jaar, datum: g.datum, voor: g.voor, na: g.na, naam: g.tx.counterparty }));
    window.__bt.rapport = (jaren, balans) => bouwRapportHtml(jaren, balans); // nieuw-V8R3 — rapport-HTML voor controle
    window.__bt.aangiftePicker = () => { setShowAangifteMeerdereJaren(false); setShowAangifteYearPicker(true); };
    window.__bt.voorlopig = (v) => setVoorlopigeAanslag(v); window.__bt.meerjaren = () => setShowMultiYearModal(true); // nieuw-V10R1 — mockups
    window.__bt.lease = () => leaseSummary.map((l) => ({ key: l.key, category: l.category, tx: (l.transactions || []).map((t) => [new Date(t.date).toISOString().slice(0, 10), t.amount]) })); // nieuw-V8R4 — controle leaseschuld
  }
  const volgendeStap = alleStappen.find((i) => i.onClick && !overgeslagenStappen.includes(i.key)) || null;
  // beide-V7R0 — gegevens voor de vaste kop op elk rapport (reports/rapportKop.js), bij elke render bijgewerkt.
  registreerRapportKop({
    naam: [eigenNamen?.ondernemer, eigenNamen?.partner].filter(Boolean).join(" en "),
    soort: soortDossier === "prive" ? "Privé" : huishoudboekje ? "Huishoudboekje" : rechtsvorm === "bv" ? "Zakelijk · BV" : "Zakelijk · eenmanszaak / zzp",
    jaren: years,
    dekking: (importDiagnostics || []).filter((d) => d.from && d.to).map((d) => ({ label: d.fileName, type: accountTypeByFile?.[d.fileName] || null, van: d.from, tot: d.to })),
    gaten: (fileContinuity || []).filter((g) => !g.ok && classifyContinuityGap(g.diff) === "rood").map((g) => ({ van: g.aTo, tot: g.bFrom })),
    openPunten: alleStappen.map((st) => ({ label: st.label, count: st.count || 0 })),
  });
  // V22 — een uitgeklapte Controleren-kaart klapt vanzelf in zodra de LAATSTE open stap erin is afgerond
  // (bijv. Overig opruimen → 0 open en de rest van "Herkomst & opschonen" ook klaar). Alleen bij de overgang
  // "had open punten → geen open punten meer"; bij het laden van een dossier of een al-groene kaart gebeurt niets.
  const STAP_GROEPEN = {
    importKwaliteit: ["importControle", "aanvullende", "confidence", "balanscheck"],
    herkomstOpschonen: ["incomeReview", "personReview", "overigReview", "duplicates"],
    bedrijfsmiddelen: ["loans", "leases", "activa"],
    aannamesPercentages: ["aannames"],
  };
  const vorigeOpenGroepenRef = useRef(null);
  useEffect(() => {
    const open = new Set(Object.entries(STAP_GROEPEN).filter(([, keys]) => alleStappen.some((st) => keys.includes(st.key))).map(([g]) => g));
    const vorige = vorigeOpenGroepenRef.current;
    vorigeOpenGroepenRef.current = open;
    if (!vorige) return;
    const klaar = [...vorige].filter((g) => !open.has(g));
    if (klaar.length === 0) return;
    if (Date.now() < geenAutoInklapRef.current) return; // een zojuist verwijderd nieuw contract is geen 'klaar'
    setExpandedCardKeys((prev) => {
      if (!klaar.some((g) => prev[g])) return prev;
      const next = { ...prev };
      for (const g of klaar) if (next[g]) next[g] = false;
      return next;
    });
  }, [alleStappen]);
  // D1 — route Import → Controleren → Bedrijfsmiddelen → Aannames → Advies, afgeleid van dezelfde open stappen.
  const ROUTE_BEDRIJFSMIDDELEN = ["loans", "leases", "activa"];
  // Alles op het tabblad Controleren dat niet bij Import of Bedrijfsmiddelen hoort (ook Balanscheck, Aanvullende controles, Aannames).
  const ROUTE_CONTROLEREN = alleStappen.map((st) => st.key).filter((k) => k !== "importControle" && !(ROUTE_BEDRIJFSMIDDELEN.includes(k) && modus.onderdelen.activa !== false) && !inTeStellenItems.some((st) => st.key === k));
  const routeStapVan = (key) => key === "importControle" ? "Import" : ROUTE_BEDRIJFSMIDDELEN.includes(key) && modus.onderdelen.activa !== false ? "Bedrijfsmiddelen" : inTeStellenItems.some((st) => st.key === key) ? "Instellingen" : "Controleren";
  const routeStappen = (() => {
    // V3R7 — elk open punt telt bij precies één stap; samen = de kop en het menu (mockup V3R7, akkoord Boska 23-12).
    // Zelfde telling als de badges (openPointsOf): openCount, of 1 voor een kaart zonder aantal.
    const som = (keys) => alleStappen.filter((st) => keys.includes(st.key)).reduce((n, st) => n + (st.punten ?? 1), 0);
    const eerste = (keys) => alleStappen.find((st) => keys.includes(st.key) && st.onClick);
    const maak = (key, label, keys, klaarTekst, fallbackTab) => {
      const open = som(keys);
      return { key, label, open, geenData: parsedFiles.length === 0, sub: parsedFiles.length === 0 ? "nog geen input" : open > 0 ? `${open} open` : klaarTekst, eerste: eerste(keys), fallbackTab };
    };
    const lijst = [
      maak("import", "Import", ["importControle"], parsedFiles.length === 1 ? "1 bestand, klopt" : `${parsedFiles.length} bestanden, klopt`, "controleren"),
      maak("controleren", "Controleren", ROUTE_CONTROLEREN, "afgehandeld", "controleren"),
      ...(modus.onderdelen.activa === false ? [] : [maak("bedrijfsmiddelen", "Bedrijfsmiddelen", ROUTE_BEDRIJFSMIDDELEN, "afgehandeld", "controleren")]),
      maak("aannames", "Instellingen", inTeStellenItems.map((st) => st.key), "afgehandeld", "instellingen"),
    ];
    // release21V1 — openstaande basisvragen horen bij stap "Instellingen"; een klik opent de wizard
    if (openBasisvragenTelling > 0) {
      const st = lijst[lijst.length - 1];
      st.open += openBasisvragen.length;
      if (!st.geenData) st.sub = `${st.open} open`;
      st.basisvragen = true;
    }
    const vorigOpen = lijst.reduce((n, s) => n + s.open, 0);
    lijst.push({ key: "advies", label: "Advies", open: vorigOpen > 0 ? 1 : 0, geenData: parsedFiles.length === 0, sub: parsedFiles.length === 0 ? "nog geen input" : vorigOpen > 0 ? "na de stappen" : "klaar om te bekijken", advies: true });
    return lijst;
  })();
  // release20V10 — dialoog voor het (extra) bankbestand als losse functie, zodat ook de knop in de
  // zijbalk bij een leeg dossier (wizard doorlopen zonder bestand) en stap 1 "Import" hem gebruiken.
  // beide-V1R2 — in een privédossier zijn alle rekeningen privé: dan niet naar het type vragen (profiel: modus.rekeningen).
  const kiesBestand = (type) => { pendingAccountTypeRef.current = type; bankFileInputRef.current?.click(); };
  const startBankbestandToevoegen = () =>
    setDialog({
      title: parsedFiles.length > 0 ? "Extra bankbestand toevoegen" : "Bankbestand toevoegen",
      message: modus.rekeningen.vraagSoort
        ? <p>Is het bankbestand van een zakelijke rekening of van een privérekening? Bij meerdere bestanden van verschillend type: kies de laatste optie en geef het type daarna per bestand aan.</p>
        : <p>Kies een of meer bankbestanden (CSV, MT940 of CAMT){bankkoppelingAan ? ", of haal de transacties rechtstreeks bij de bank op" : ""}.</p>,
      actions: [
        ...(modus.rekeningen.vraagSoort ? [
          { label: "Zakelijke rekening", variant: "primary", onClick: () => kiesBestand("Zakelijk") },
          { label: "Privérekening", variant: "primary", onClick: () => kiesBestand("Prive") },
          { label: "Meerdere bestanden / verschillende typen — daarna per bestand kiezen", onClick: () => kiesBestand(null) },
        ] : [{ label: "Bankbestand kiezen", variant: "primary", onClick: () => kiesBestand(modus.rekeningen.standaard) }]),
        // beide-V5R8 — staat de bankkoppeling uit (Worker-variabele BANKKOPPELING), dan nergens een koppelknop.
        ...(bankkoppelingAan ? [{ label: "Rechtstreeks koppelen met de bank (in ontwikkeling)", onClick: startKoppelen }] : []),
      ],
    });
  // huishoudboekje-V1R0 — rapport van de getoonde maand of week (of de laatste volledige), zonder belasting.
  const startHuishoudRapport = (doel = "pdf", { soort = "maand", periode = null } = {}) => {
    const html = metRapportKop(buildHuishoudRapportHtml({ transacties: classified, vasteCategorieen: fixedCategories, antwoorden: priveAntwoorden, budgetten: priveAntwoorden?.budgetten || {}, soort, periode, label: categorieLabel, namen: eigenNamen }), years);
    if (doel === "print") printHtmlDocument(html);
    else downloadRapport({ soort: doel === "download" ? "pdf" : doel, html, naam: `Huishoudboekje_${periode || years.join("-")}` });
  };
  // beide-V2R2/V2R4 — privé: andere eigen rekeningen (alleen het rekeningnummer); in Eenvoudig stap 1, de wizard en Instellingen.
  const priveEigenRekeningen = particulier ? (
    <EigenRekeningenPanel vasteSoort="Prive" uitleg={PRIVE_EENVOUDIG.eigenRekeningen} loadedAccounts={eigenRekeningenGeladen} eigenRekeningenExtra={eigenRekeningenExtra}
      onChange={(v) => { snapshotBeforeAction("Eigen rekeningen aangepast"); setEigenRekeningenExtra(v); }} classified={classified} />
  ) : null;
  // nieuw-V4R5 — vanuit Eenvoudig Uitgebreid aanvragen (komt bij de beheerder in Gebruikers en rechten).
  // beide-V1R0 — via de abonnementenpagina van de Worker: daar staan de verplichte naam, reden en de soort (zakelijk/privé)
  // van dit dossier al klaar. Lokaal (vite dev, geen Worker) zoals voorheen via het feedbackformulier.
  const vraagAan = (plan) => {
    if (import.meta.env?.DEV) {
      setShowFeedback({ onderwerp: "Uitgebreid aanvragen", bericht: "Graag wil ik Uitgebreid in mijn abonnement van BankafschriftenTool.\n\nReden: " });
      return;
    }
    naarServer(`/aanmelden?soort=${encodeURIComponent(soortDossier)}&plan=${encodeURIComponent(plan)}`, "Aanmelden");
  };
  const startAanvraagUitgebreid = () => setDialog({
    title: "Uitgebreid aanvragen",
    message: <>
      <p>Met Uitgebreid krijg je alle tabbladen, de controles, de aangifteberekening en het maandoverzicht.{bankkoppelingAan ? " Met de bankkoppeling komen de transacties ook rechtstreeks van de bank." : ""}</p>
      {bankkoppelingAan && <p className="text-amber-800">{BANKKOPPELING_STATUS}</p>}
      {eigenAanvraag && <p className="font-medium text-amber-800">Je hebt al een aanvraag lopen ({eigenAanvraag === "koppelen" ? "Uitgebreid met bankkoppeling" : eigenAanvraag === "uitgebreid" ? "Uitgebreid" : "Eenvoudig"}).</p>}
    </>,
    actions: [
      { label: "Uitgebreid aanvragen", variant: "primary", onClick: () => vraagAan("uitgebreid") },
      ...(bankkoppelingAan ? [{ label: "Uitgebreid met bankkoppeling aanvragen", onClick: () => vraagAan("koppelen") }] : []),
    ],
  });
  // nieuw-V4R2 — koppelen en ontkoppelen alleen in de uitgebreide weergave. In de eenvoudige weergave
  // een melding: met recht op Uitgebreid kan de gebruiker overstappen, anders is een uitgebreid account nodig.
  // nieuw-V4R3 — daarnaast moet het recht "koppelen" aan staan (Gebruikers en rechten, of AccessAll/BEHEERDERS).
  const startKoppelen = () => {
    if (nood.weg) { setDialog(nietBeschikbaar("De bankkoppeling")); return; }
    if (magUitgebreid && !magKoppelen) {
      setDialog({
        title: "Bankkoppeling",
        message: <p>{BANKKOPPELING_STATUS}</p>,
        actions: [],
      });
      return;
    }
    if (!eenvoudigActief) { setBankKoppeling({}); return; }
    setDialog(magUitgebreid
      ? {
          title: "Bankkoppeling",
          message: <p>Een bank koppelen of ontkoppelen kan alleen in Uitgebreid. In Eenvoudig kunnen wel bankbestanden (CSV, MT940 of CAMT) worden toegevoegd.</p>,
          actions: [{ label: "Naar Uitgebreid en koppelen", variant: "primary", onClick: () => naarUitgebreidVanuitEenvoudig(() => setBankKoppeling({})) }],
        }
      : {
          title: "Bankkoppeling",
          message: <p>Een bank rechtstreeks koppelen kan alleen met Uitgebreid in het abonnement. Voeg in Eenvoudig de bankbestanden (CSV, MT940 of CAMT) toe; die werken net zo goed.</p>,
          actions: [],
        });
  };
  // release21V0 — zijn de vragen per jaar al eens beantwoord? De wizard gold voorheen als "al ingericht"
  // zodra een bestand een rekeningtype had. Wie de wizard zonder bestand doorliep en daarna een bestand
  // laadde (zakelijk/privé al gekozen), kreeg de jaarvragen (urencriterium, startersaftrek, werkruimte,
  // overig inkomen, BTW-kwartalen) en eerder overgeslagen vragen dus nooit meer te zien. Beantwoorde
  // vragen herhaalt de wizard niet (needs = alleen wat nog leeg is).
  const jaarvragenGesteld = [zelfstandigenaftrekStatus, startersaftrekStatus, werkruimteStatus, overigInkomenBox1]
    .some((m) => Object.keys(m || {}).length > 0);
  const kiesRouteStap = (s) => {
    if (parsedFiles.length === 0) { if (s.key === "import") startBankbestandToevoegen(); return; } // zonder bestanden: Import opent het toevoegen van een bankbestand, de rest wacht
    if (s.basisvragen && openBasisvragen.length > 0) { setOpenVragenWizard(true); return; }
    if (s.advies) {
      setActiveTab("overzicht");
      window.dispatchEvent(new Event("bankoverzicht-toon-advies"));
      const zoek = (n) => {
        const el = document.getElementById("advies-sectie");
        if (!el || el.offsetParent === null) { if (n < 10) setTimeout(() => zoek(n + 1), 150); return; }
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        el.classList.add("ring-4", "ring-teal-500", "transition-shadow");
        setTimeout(() => el.classList.remove("ring-4", "ring-teal-500"), 2000);
      };
      setTimeout(() => zoek(0), 150);
    } else if (s.eerste?.onClick) s.eerste.onClick();
    else setActiveTab(s.fallbackTab || "controleren");
  };
  const stapOverslaan = () => volgendeStap && setOvergeslagenStappen((prev) => [...prev, volgendeStap.key]);
  // V90 — alleen overgeslagen stappen die nog echt openstaan tellen als "overgeslagen"
  const openOvergeslagen = alleStappen.filter((i) => overgeslagenStappen.includes(i.key));
  // voortgang: "stap X van N" — N = het hoogste aantal open stappen dat we in deze sessie/dit dossier zagen
  const [maxStappen, setMaxStappen] = useState(0);
  useEffect(() => { if (alleStappen.length > maxStappen) setMaxStappen(alleStappen.length); }, [alleStappen.length, maxStappen]);
  const stappenKlaar = Math.max(0, maxStappen - alleStappen.length);

  const automatischeHerkenningItems = useAutomatischeHerkenningItems({
    categoryRules, instellingenDashboardCards,
  });

  // Jaaroverzicht-kaart (omzet/kosten/winst) — %-vergelijking t.o.v. vorig jaar alleen tonen als
  // beide jaren "volledig" zijn (zelfde voorwaarde als het bestaande Meerjarenoverzicht hanteert).
  const previousYearlySummary = activeYear ? yearlySummaries[Number(activeYear) - 1] : null;
  const showJaaroverzichtTrend = !!(activeYear && volledigeJaren.has(Number(activeYear)) && volledigeJaren.has(Number(activeYear) - 1));

  // Springt naar de juiste plek voor het "Details en overzichten"-paneel (DetailsPanel.jsx) — hergebruikt
  // dezelfde refs/handlers die de rest van de app al gebruikt, geen nieuwe navigatielogica.
  const handleDetailsJump = (target) => {
    switch (target) {
      case "inkomen":
        setShowInkomenPerMaand(true);
        break;
      case "onderbouwing":
        startOnderbouwing();
        break;
      case "details":
      case "categorieen":
        jumpToSection(detailsSectionRef);
        break;
      case "activa":
        jumpToSection(activaSectionRef);
        break;
      case "leningen":
        jumpToSection(loansSectionRef);
        break;
      case "lease":
        jumpToSection(leasesSectionRef);
        break;
      case "btw":
        jumpToSection(btwSettingsSectionRef);
        break;
      case "meerjaren":
        setShowMultiYearModal(true);
        break;
      case "herkenningsregels":
        setActiveTab("instellingen");
        break;
      case "csv":
        exportCsv(groups, effectiveCategoryBtwRates, btwVerlegd);
        break;
      case "excel":
        if (huishoudboekje) exportHuishoudExcel({ transacties: classified, vasteCategorieen: [...new Set([...fixedCategories, ...(Array.isArray(priveAntwoorden?.vasteLasten) ? priveAntwoorden.vasteLasten : [])])], label: categorieLabel });
        else if (priveOverzicht) exportPriveExcel({ jaren: years, overzicht: priveOverzicht, transacties: classified, label: categorieLabel });
        else exportExcel(groups, effectiveCategoryBtwRates, btwVerlegd);
        break;
      // beide-V4R1 — Downloaden als PDF of HTML: hetzelfde rapport als Printen. beide-V8R0 — alleen nog privé (budgetoverzicht);
      // het zakelijke geldstroomoverzicht is weg (wens Boska 27-10), zakelijk heeft alleen het controlebestand (Excel).
      case "pdf":
      case "html":
        if (huishoudboekje) startHuishoudRapport(target);
        else if (priveOverzicht) downloadRapport({ soort: target, html: metRapportKop(buildBudgetRapportHtml({ jaren: years, overzicht: priveOverzicht, namen: eigenNamen }), years), naam: `Inkomsten_en_uitgaven_${years.join("-")}` });
        break;
      case "print":
        if (huishoudboekje) startHuishoudRapport("print");
        else if (priveOverzicht) printHtmlDocument(metRapportKop(buildBudgetRapportHtml({ jaren: years, overzicht: priveOverzicht, namen: eigenNamen }), years));
        break;
      case "aangifte":
        setShowAangifteMeerdereJaren(false);
        setShowAangifteYearPicker(true);
        break;
      default:
        break;
    }
  };

  // Korte bullet-lijst voor de "Aangiftevoorstel"-tussenstap. Bevat bewust NIET meer de punten die
  // de Aangifte-checklist hieronder al met (meer) detail toont (Overig-transacties, BTW-kwartalen,
  // ontbrekende spiegelboeking) — dat stond dubbel. Hier staat alleen wat de checklist niet laat zien.
  const aangifteOpenPunten = useAangifteOpenPunten({
    activeYear, ibStatus, rechtsvorm, vpbStatus, yearlyProgress,
    zvwStatus, prive: modus.berekening === "prive",
  });

  // Simpele 5-stappen workflow-indicator boven het actieve jaar — puur afgeleid uit bestaande
  // state (geen nieuwe reliability-engine): Bankbestanden → Transacties → BTW → Jaarcontrole →
  // Aangiftevoorstel. "Jaarcontrole" hergebruikt letterlijk yearlyProgress[activeYear].status.
  const workflowSteps = useWorkflowSteps({
    activeYear, btwVerlegd, checklistData, korRegeling: korJaarActief, parsedFiles,
    yearlyProgress,
  });

  // ---- "Werk te doen" — bundelt de belangrijkste openstaande signalen ----
  const todoItems = useTodoItems({
    pendingDuplicateCount, dismissedDuplicateNotice, duplicatesSectionRef, pendingPersonReview, personReviewSectionRef,
    pendingOverigReview, overigReviewSectionRef, loanSummary, loanDetails, loansSectionRef, leaseSummary, leaseDetails,
    confirmedLeaseTypeKeys, leasesSectionRef, verwachteLease, setVerwachteLease, verwachteLeaseOverig, setVerwachteLeaseOverig,
    verwachteLening, setVerwachteLening, verwachteAOV, setVerwachteAOV, transactions, korRegeling, korPeriode, btwSettingsSectionRef,
    btwVerlegd, incomeBtwTarieven, meerdereTarievenBevestigd, incomeRatesSectionRef, confidenceSummary, confidenceSectionRef,
    activeYear, quarterlyBtwData, kwartaalStatus,
    btwAan: modus.onderdelen.btw !== false,
  });

  const {
    dossierVensters, setHerstelcodeToon, setWachtwoordModal,
    clearAllData, dossierSoortKeuze, opslaanHerinnering, requestLoadProject, resumeHint,
    sessie, setResumeHint, maakHuishoudboekje, maakPrivedossier, maakZakelijkdossier,
    startLoadProject, startOpslaan,
  } = useDossierBestand({ setKorPeriode,
    activeTab, activeYear, auditLog, basisvragenNietGestart, changesSinceExport, dossierGegevens, dossierHerstelcode,
    dossierOpenPoints, dossierWachtwoord, eigenNamen, lastExportAt, loadedProjectFileName, magUitgebreid,
    overgeslagenStappen, parsedFiles, projectFileInputRef, rechtenPerSoort, restoredChangesRef,
    setAangiftevoorstelPreview, setAccountTypeByFile, setActivaDetails, setActivaDetailsModalKey, setActiveTab,
    setActiveYear, setAuditLog, setAutoActivaDetails, setAutoStatusState, setAutoWizardStatus, setBankKoppelingen,
    setBevestigdeControles, setBtwVerlegd, setBusinessExpenseKeywords, setBusinessKeywords, setCategoryBtwRates,
    setCategoryRules, setCategoryZakelijkPercentageState, setChangesSinceExport, setConfirmedLeaseTypeKeys,
    setDialog, setDismissedDuplicateNotice, setDossierHerstelcode, setDossierWachtwoord, setEenvoudigGezien,
    setEigenNamen, setEigenRekeningenExtra, setEnergieZakelijkPercentageStatusState, setError,
    setExcludedDuplicateFingerprints, setExcludedManualFingerprints, setExpandedCardKeys, setFixedCategories,
    setGemeentelijkeKostenZakelijkPercentageStatusState, setHeeftHolding, setHeeftVoorraad,
    setHoldingBoekingen, setHuurZakelijkPercentageStatusState, setIbStatus, setIncomeBtwTarieven,
    setKmVergoedingDetailsState, setKorRegeling, setKwartaalStatus, setLastExportAt, setLeaseDetails,
    setLeaseDetailsModalKey, setLeaseMergedInto, setLoadedProjectFileName, setLoanDetails, setLoanDetailsModalKey,
    setManualWizardOpen, setMaxStappen, setMeerdereTarievenBevestigd, setModusKeuzeOpen, setModusNaLaden,
    setOpdrachtgeversGevraagd, setOpeningBalanceCorrections, setBeginsaldoZakelijk, setVoorlopigeAanslag, setGedeeldeUitkomsten, setOvergeslagenStappen, setOverigInkomenBox1State,
    setOverridesByCounterparty, setOverridesByRow, setParsedFiles, setPeriodeQuarterOverrides, setPriveAntwoorden,
    setRechtsvorm, setReviewFileModal, setReviewedIncomeKeys, setReviewedOverigKeys, setReviewedPeriodeKeys,
    setReviewedPersonKeys, setSaveState, setSelectedAangifteYears, setShowAangifteYearPicker, setSoortDossier,
    setStartersaftrekStatusState, setTariefOverridesState, setTransactionNotes, setVerwachteAOV,
    setVerwachteAangeboden, setKleinBedragInstelling, setVerwachteLease, setVerwachteLeaseOverig, setVerwachteLening,
    setVerwachteMatchSuggestie, setVoorbelastingExcluded, setVpbStatus, setWeergave, setWerkruimteStatusState,
    setZaLegacyJaDefault, setZakelijkeSpaarRekening, setZelfstandigenaftrekStatusState, setZvwStatus,
    snapshotBeforeAction, soortDossier, startNieuwDossierWizard, suppressChangeCount, 
  });
  // V3R7 — de soort dossier geldt als gekozen na de keuze in het startvenster, of zodra er gegevens of antwoorden zijn.
  const soortGekozen = dossierSoortKeuze.gekozen || !!eigenNamen?.ondernemer || !basisvragenNietGestart || transactions.length > 0;

  // nieuw-V5R2 — eerst wachten tot bekend is wie er is ingelogd. Anders gold kort het adres van de vorige gebruiker op dit
  // apparaat: het startscherm verscheen en de voorwaarden van de nieuwe gebruiker kwamen er pas daarna overheen.
  // beide-V3R8 — de nieuwe-dossier-wizard pas starten als rechten en voorwaarden bekend zijn.
  useEffect(() => {
    if (!startMetNieuw || rolStatus === "laden" || !voorwaarden.ok) return;
    setStartMetNieuw(false);
    setActiveTab("overzicht");
    setWeergave("uitgebreid");
    startNieuwDossierWizard();
  }, [startMetNieuw, rolStatus, voorwaarden.ok]); // eslint-disable-line react-hooks/exhaustive-deps
  Object.assign(appLaat, { fingerprintByTxId, jumpToSection, requestCategoryChange, setCounterpartyOverride, snapshotBeforeAction, years });
  if (rolStatus === "laden") return <div className="min-h-screen bg-stone-50 flex items-center justify-center text-sm text-slate-500">Bezig met laden…</div>;
  if (!voorwaarden.ok) return <VoorwaardenScherm soorten={voorwaarden.ontbrekend} namenVraag={!!ingelogdAls && !namenToestemming}
    onAkkoord={(namen) => { if (namen) { zetNamenToestemming(true); stuurNamenToestemming(true); } voorwaarden.akkoord(); }} />;

  if (showStartupChoice) {
    const pending = pendingProjectRef.current;
    const heeftBewaard = !!pending;
    const fileCount = pending ? pending.parsedFiles.length : 0;
    const pendingFileNames = pending ? pending.parsedFiles.map((f) => f.fileName).filter(Boolean) : [];
    const ondernemer = pending?.settings?.eigenNamen?.ondernemer;
    const nietGeexporteerd = Number(pending?.settings?.changesSinceExport) || 0;
    const nieuwStarten = () => { startEmpty(); setActiveTab("overzicht"); setWeergave("uitgebreid"); startNieuwDossierWizard(); };
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full space-y-4">
        <NoodmodusBalk nood={nood} />
        <div className="rounded-paneel border border-slate-200 bg-white p-6 shadow-lg">
          <h1 className="text-lg font-semibold mb-1">{heeftBewaard ? "Vorig dossier gevonden" : "BankafschriftenTool"}</h1>
          <p className="text-sm text-slate-500 mb-3">
            {heeftBewaard
              ? "Er staat op dit apparaat nog een eerder dossier klaar. Wil je daarmee verdergaan, of een nieuw dossier starten?"
              : "Start een nieuw dossier, of laad een dossierbestand dat je eerder hebt opgeslagen."}
          </p>
          {heeftBewaard && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 mb-5 text-sm">
              <p className="font-semibold text-slate-800">
                {ondernemer || "Dossier zonder naam"}
                <span className="font-normal text-slate-500"> · {fileCount === 0 ? "nog geen bankbestanden (alleen basisvragen)" : `${fileCount} bankbestand${fileCount === 1 ? "" : "en"}`}</span>
              </p>
              {pendingFileNames.length > 0 && (
                <ul className="mt-1 text-xs text-slate-500 space-y-0.5">
                  {pendingFileNames.slice(0, 4).map((n) => (
                    <li key={n} className="truncate">{n}</li>
                  ))}
                  {pendingFileNames.length > 4 && <li>+ {pendingFileNames.length - 4} meer</li>}
                </ul>
              )}
            </div>
          )}
          {heeftBewaard && nietGeexporteerd > 0 && (
            <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 mb-4 text-xs text-amber-900">
              Let op: dit dossier heeft <strong>{nietGeexporteerd} wijziging{nietGeexporteerd === 1 ? "" : "en"}</strong> die nog niet als dossierbestand zijn opgeslagen.
              Ze staan wel in de browseropslag van dit apparaat. Kies "Verder met dit dossier" en gebruik daarna "Dossier opslaan" om ze veilig te stellen.
            </p>
          )}
          <div className="space-y-2">
            {heeftBewaard && (
              <button
                onClick={resumeLastProject}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 text-white px-4 py-2.5 text-sm font-medium hover:bg-teal-800"
              >
                Verder met dit dossier
              </button>
            )}
            <button
              onClick={() => (heeftBewaard && nietGeexporteerd > 0 && !bevestigNieuwStart ? setBevestigNieuwStart(true) : nieuwStarten())}
              className={`w-full inline-flex items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium ${
                bevestigNieuwStart ? "border-red-400 text-red-700 bg-red-50 hover:bg-red-100"
                : heeftBewaard ? "border-slate-300 text-slate-600 hover:bg-slate-50"
                : "bg-teal-700 border-teal-700 text-white hover:bg-teal-800"}`}
            >
              {bevestigNieuwStart ? "Toch nieuw dossier — wijzigingen niet opgeslagen" : "Nieuw dossier"}
            </button>
            <label className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 text-slate-600 px-4 py-2.5 text-sm font-medium hover:bg-slate-50 cursor-pointer">
              Dossier laden
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (!f) return;
                  startEmpty();
                  setTimeout(() => requestLoadProject(f), 0);
                }}
              />
            </label>
          </div>
          {heeftBewaard && (
            <p className="text-xs text-slate-400 mt-4">
              "Nieuw dossier" verwijdert niets: het vorige dossier blijft op dit apparaat bewaard en dit keuzescherm
              verschijnt de volgende keer weer, totdat je zelf een nieuw bestand toevoegt — pas dán wordt het
              oude dossier op dit apparaat overschreven.
            </p>
          )}
          <p className="mt-5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950"><strong>Pas op voor oplichting.</strong> {VEILIG_KORT}</p>
          <p className="text-xs text-slate-400 mt-5 pt-3 border-t border-slate-100 text-center">
            © {new Date().getFullYear()} Paul Gerits — alle rechten voorbehouden · {APP_RELEASE}
            <br />
            <button type="button" className="underline" onClick={() => setShowFeedback(true)}>Vraag of opmerking? Stuur een bericht</button>
          </p>
          {showFeedback && nood.weg && <ConfirmDialog dialog={nietBeschikbaar("Hulpvraag of feedback")} onClose={() => setShowFeedback(false)} />}
          {showFeedback && !nood.weg && <FeedbackModal voorinvullen={typeof showFeedback === "object" ? showFeedback : null} onClose={() => setShowFeedback(false)} />}
        </div>
        </div>
      </div>
    );
  }

  if (!loaded) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="flex items-center gap-2 text-slate-400 text-sm">
          <Loader2 className="h-4 w-4 animate-spin" /> Opgeslagen gegevens laden…
        </div>
      </div>
    );
  }


  const uitkomstVoorJaar = (y) => {
    const ys = yearlySummaries?.[y];
    if (!ys) return null;
    const f = fiscaalVoorJaar(y);
    return { winst: Math.round(ys.winstWv ?? ys.winst ?? 0), belasting: f.ib != null ? Math.round((f.ib || 0) + (f.zvw || 0)) : null, btw: f.btw ? Math.round(f.btw.reduce((a, v) => a + v, 0)) : null };
  };
  // beide-V3R2 — eenrichting: eerst bevestigen, daarna eventueel `vervolg` (bijv. naar Instellingen of koppelen).
  const naarUitgebreidVanuitEenvoudig = (vervolg) => setOmzetVraag(() => () => {
    zetOmNaarUitgebreid();
    if (typeof vervolg === "function") vervolg();
  });
  const zetOmNaarUitgebreid = () => {
    const snap = {};
    for (const y of years) { const u = uitkomstVoorJaar(y); if (u) snap[y] = u; }
    setEenvoudigGezien(snap);
    setOvergeslagenMelding(true);
    setWeergave("uitgebreid");
  };
  // Vragen die de verkorte wizard (Eenvoudig) overslaat en die nog open staan.
  // nieuw-V6R9 — overige lease, voorraad, AOV en overig inkomen staan al op de kaart "Nog niet beantwoord";
  // hier alleen wat daar niet staat, zodat dezelfde vraag niet twee keer als open wordt gemeld.
  // beide-V1R3 — in een privédossier bestaan de zakelijke vragen niet; die tellen dan nooit als overgeslagen.
  const zakelijkeVragen = modus.onderdelen.omzet !== false;
  const overgeslagenInEenvoudig = [
    // nieuw-V10R9 — de vraag "spaarrekening gekoppeld?" bestaat niet meer; spaarrekeningen staan in de lijst eigen rekeningen.
    eigenRekeningenExtra === null && "andere eigen rekeningen",
    zakelijkeVragen && opdrachtgeversGevraagd === null && "klanten en leveranciers",
    // nieuw-V6R9 — de machinevraag geldt alleen als overgeslagen als de volledige wizard nooit is doorlopen
    // (dan is ook de klantenvraag nog open) en er geen bedrijfsmiddelen zijn. Oudere, in Uitgebreid gemaakte
    // dossiers hebben de vlag activaWizard niet; daar kwam de vraag na elke wissel ten onrechte terug.
    zakelijkeVragen && !bevestigdeControles?.activaWizard && opdrachtgeversGevraagd === null && activaSummary.length === 0 && Object.keys(autoActivaDetails || {}).length === 0 && "machines en apparatuur",
  ].filter(Boolean);
  // nieuw-V1R04 — zelfde keuzelijsten per jaar ook in het Basisvragen-venster van de eenvoudige weergave.
  const jaarKeuzelijsten = (card) => (
                <JaarKeuzelijsten
                card={card}
                year={activeYear} rechtsvorm={rechtsvorm}
                zelfstandigenaftrekStatus={zelfstandigenaftrekStatus} onSetZelfstandigenaftrekStatus={setZelfstandigenaftrekStatus} zaLegacyJaDefault={zaLegacyJaDefault}
                startersaftrekStatus={startersaftrekStatus} onSetStartersaftrekStatus={setStartersaftrekStatus}
                autoStatus={autoStatus} onSetAutoStatus={setAutoStatus}
                privegebruikAutos={lijstPrivegebruikAutos({ leaseSummary, leaseDetails, autoActivaDetails, autoWizardStatus })}
                privegebruikBron={{ leaseDetails, autoActivaDetails }}
                kmVergoeding={kmVergoedingDetails?.[activeYear]} onSetKmVergoedingField={setKmVergoedingField}
                onSetPrivegebruik={(autos, gekozenId, jaar) => {
                  const r = zetPrivegebruikKeuze(autos, gekozenId, jaar, { leaseDetails, autoActivaDetails });
                  for (const [key, d] of Object.entries(r.leaseDetails)) setLeaseDetailField(key, d);
                  if (r.autoActivaDetails) setAutoActivaDetailsField(r.autoActivaDetails);
                }}
                overigInkomen={overigInkomenBox1?.[activeYear] || null}
                onSetOverigInkomen={(jaar, tekst) => {
                  const next = { ...(overigInkomenBox1 || {}) };
                  const t = String(tekst).trim();
                  const v = parseFloat(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "") : t);
                  next[jaar] = Number.isFinite(v) && v > 0 ? v : 0; // 0 = beantwoord, geen ander inkomen
                  setOverigInkomenBox1Met(next);
                }}
                gedeeldeHuur={gedeeldeHuurForActiveYear} huurPct={huurZakelijkPercentageStatus?.[activeYear]} onSetHuurPct={setHuurZakelijkPercentageStatus}
                gedeeldeEnergie={gedeeldeEnergieForActiveYear} energiePct={energieZakelijkPercentageStatus?.[activeYear]} onSetEnergiePct={setEnergieZakelijkPercentageStatus}
                gedeeldeGemeentelijkeKosten={gedeeldeGemeentelijkeKostenForActiveYear} gemeentePct={gemeentelijkeKostenZakelijkPercentageStatus?.[activeYear]} onSetGemeentePct={setGemeentelijkeKostenZakelijkPercentageStatus}
              />
  );
  return (
    <div className="min-h-screen bg-stone-50 text-slate-900 font-sans flex">
      {/* Fase 1 van de dashboard-restyling: de donkere header-balk + StickyTopNav zijn vervangen
          door deze vaste linker zijbalk (AppSidebar.jsx) — zelfde handlers/refs als voorheen,
          alleen de plek van de knoppen is anders. Zie het bouwvoorstel-document. */}
      {!eenvoudigActief && <AppSidebar
        weergave={weergave}
        rekeninghouderNaam={eigenNamen?.ondernemer}
        // V3R7 — vóór de keuze van de soort geen "Zakelijk dossier" en geen "+ Rekeninghouder invullen" (mockup V3R7)
        soortGekozen={soortGekozen}
        dossierSoortNaam={soortGekozen && (dossierSoortKeuze.meerdereSoorten || modus.soort !== "zakelijk") ? `${modus.naam} dossier` : null}
        onEditRekeninghouder={() => setShowRekeninghouderModal(true)}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        tabsVisible={tabsVisible}
        controlerenBadge={controlerenBadge}
        instellingenBadge={instellingenBadge}
        onLoadFile={startBankbestandToevoegen}
        onSaveProject={startOpslaan}
        heeftWachtwoord={!!dossierWachtwoord}
        onWachtwoord={() => setWachtwoordModal({ modus: "instellen" })}
        onHerstelcode={dossierHerstelcode ? () => setHerstelcodeToon({ code: dossierHerstelcode, nieuw: false }) : null}
        onOpenLog={() => setShowLog(true)}
        onZoek={() => setShowZoek(true)}
        onBegrippen={() => setShowBegrippen(true)}
        onBeheer={isBeheerder ? () => setShowBeheer(true) : null} beheerTeller={openAanvragen} beheerMelding={isBeheerder ? tariefMelding : null}
        ingelogdAls={ingelogdAls} onUitloggen={uitloggen}
        onPasskey={inlogModus === "eigen" ? () => { window.location.href = "/inloggen/passkey"; } : null}
        onAbonnementen={ingelogdAls ? naarAbonnementen : null}
        abonnement={ingelogdAls || import.meta.env?.DEV ? abonnement : null}
        logAantal={auditLog.length}
        canSaveProject={parsedFiles.length > 0}
        onLoadProject={startLoadProject}
        onMaakPrive={soortDossier === "zakelijk" && parsedFiles.length > 0 ? () => setPriveMakenOpen(true) : null}
        onMaakHuishoudboekje={!huishoudboekje && parsedFiles.length > 0 ? () => setHbMakenOpen(true) : null}
        onMaakZakelijk={soortDossier === "prive" && parsedFiles.length > 0 ? () => setZakelijkMakenOpen(true) : null}
        onClearAll={clearAllData}
        canClearAll
        onToggleHelp={() => setShowHelp((v) => !v)}
        saveState={saveState}
        lastSavedAt={lastSavedAt}
        projectStatus={{ hasData: parsedFiles.length > 0, changes: changesSinceExport, lastExportAt, loadedName: loadedProjectFileName }}
        showActies={years.length > 0 && !!activeYear}
        onEditBasisvragen={() => setManualWizardOpen(true)}
        onKlantSamenvatting={activeYear && !huishoudboekje ? startKlantSamenvatting : null}
        onInkomenPerMaand={activeYear && !huishoudboekje ? () => setShowInkomenPerMaand(true) : null}
        onOpenAangifteberekening={huishoudboekje ? null : () => { setShowAangifteMeerdereJaren(false); setShowAangifteYearPicker(true); }}
        lastActionSnapshot={lastActionSnapshot && isBigUndoLabel(lastActionSnapshot.label) ? lastActionSnapshot : null}
        onUndoLastAction={undoLastAction}
        onDismissLastAction={() => setLastActionSnapshot(null)}
      />}
      <input
        ref={bankFileInputRef}
        type="file"
        multiple
        accept=".csv,.xlsx,.xls,.940,.sta,.mt940,.swi,.txt,.xml"
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <input
        ref={projectFileInputRef}
        type="file"
        accept=".json"
        className="hidden"
        onChange={(e) => {
          const gekozen = e.target.files && e.target.files[0];
          e.target.value = "";
          if (gekozen) requestLoadProject(gekozen);
        }}
      />

      <div className="flex-1 min-w-0" style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>

      {updateAvailable && <UpdateAvailableBanner />}

      {/* v268 — "Laatste actie / Ongedaan maken" stond hier als zwevend paneel rechts; is verplaatst
          naar de linker zijbalk (AppSidebar.jsx) zodat het niet meer over de inhoud heen hangt. */}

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

      {/* Tabblad-pijlen in de marge naast de inhoud (alleen waar die marge breed genoeg is): één tik naar het
          vorige/volgende hoofdtabblad. Blijft op halve schermhoogte staan terwijl je scrolt. */}
      {tabsVisible && !eenvoudigActief && <TabPijlen activeTab={activeTab} onSelect={setActiveTab} />}
      {/* huishoudboekje-V1R5 — smalle band in de kleur van de soort dossier, zodat je ziet waar je bent */}
      {parsedFiles.length > 0 && <div aria-hidden="true" className="h-1.5 w-full shrink-0 bg-teal-600" />}
      <main className="max-w-[96rem] mx-auto px-4 sm:px-6 lg:px-12 py-8 pb-24 space-y-6" style={{ flex: "1 0 auto", width: "100%" }}>
        <NoodmodusBalk nood={nood} />
        <SessieBalk sessie={sessie} onOpslaan={startOpslaan} kanOpslaan={parsedFiles.length > 0} opgeslagenOm={changesSinceExport === 0 ? lastExportAt : null} />
        <OpslaanHerinneringBalk herinnering={opslaanHerinnering} onOpslaan={startOpslaan} />
        {aflopend.length > 0 && !aflopendWeg && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
            <span className="min-w-0 flex-1">
              {aflopend.map((a) => <span key={a.soort} className="block">Abonnement <b>{a.tekst}</b> loopt af op {a.datum}{a.dagen === 0 ? " (vandaag)" : a.dagen === 1 ? " (morgen)" : ` (over ${a.dagen} dagen)`}.</span>)}
              <span className="block text-xs text-amber-800">Dossiers blijven bewaard als bestand. Verlengen kost één knop.</span>
            </span>
            <button type="button" onClick={() => naarServer(`/aanmelden?verlengen=${aflopend[0].soort}`, "Verlengen")} className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-800">Verlengen</button>
            <button type="button" onClick={() => setAflopendWeg(true)} className="rounded-lg px-2 py-1.5 text-xs text-amber-800 underline">Later</button>
          </div>
        )}
        {!eenvoudigActief && overgeslagenMelding && parsedFiles.length > 0 && overgeslagenInEenvoudig.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
            <span className="min-w-0 flex-1">In Eenvoudig zijn {overgeslagenInEenvoudig.length} vra{overgeslagenInEenvoudig.length === 1 ? "ag" : "gen"} overgeslagen: <b>{overgeslagenInEenvoudig.join(", ")}</b>. Wat hier wordt ingevuld, kan de uitkomst in Eenvoudig veranderen.</span>
            <button type="button" onClick={() => { setOvergeslagenMelding(false); setActiveTab("overzicht"); setManualWizardOpen(true); }} className="rounded-lg bg-sky-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-800">Nu beantwoorden</button>
            <button type="button" onClick={() => setOvergeslagenMelding(false)} className="rounded-lg px-2 py-1.5 text-xs text-sky-800 underline">Later</button>
          </div>
        )}
        {dossierSoortKeuze.keuzeVoor(startLoadProject)}
        {modusKeuzeOpen && <ModusKeuze soort={soortDossier} onKies={kiesModus} onClose={() => setModusKeuzeOpen(false)} />}
        {omzetVraag && <OmzettenUitgebreid soort={soortDossier === "prive" ? "prive" : "zakelijk"} onJa={() => { const f = omzetVraag; setOmzetVraag(null); f(); }} onNee={() => setOmzetVraag(null)}
          onOpslaan={() => { setOmzetVraag(null); startOpslaan(); }} />}
        {modusNaLaden && <ModusKeuze geladen soort={soortDossier} huidig={modusNaLaden} onKies={(m) => { setModusNaLaden(null); if (m === "uitgebreid") naarUitgebreidVanuitEenvoudig(); }} onClose={() => setModusNaLaden(null)} />}
        {eigenKandidatenOpen && !(showSetupWizard || manualWizardOpen || openVragenWizard) && !(eenvoudigActief && eenvoudigUitlegOpen) && (
          <MogelijkeEigenRekeningen kandidaten={eigenKandidaten} soort={particulier ? "prive" : "zakelijk"}
            onKies={kiesEigenKandidaat} onNee={neeEigenKandidaat} onClose={() => setEigenKandidatenOpen(false)} />
        )}
        {basisEenvoudigOpen && eenvoudigActief && (
          <BasisvragenEenvoudig
            jaar={activeYear} eigenNamen={eigenNamen} setEigenNamen={(v) => { snapshotBeforeAction("Eigen naam ingevuld"); setEigenNamen(v); }}
            rechtsvorm={rechtsvorm} setRechtsvorm={setRechtsvormWithUndo} korRegeling={korRegeling} setKorRegeling={setKorRegelingWithUndo} korPeriode={korPeriode} setKorPeriode={zetKorPeriodeWithUndo} jaren={years}
            jaarKeuzes={activeYear ? jaarKeuzelijsten({ title: `Persoonlijke keuzes ${activeYear}`, tone: "neutral" }) : null}
            onOpenVragen={() => { setBasisEenvoudigOpen(false); setManualWizardOpen(true); }}
            werkruimte={activeYear ? (() => {
              // beide-V9R8 — werkplek ook in Eenvoudig aan te passen (wens Boska 28-10); zelfde vertaling als de wizard (werkruimteUitWizard).
              const s = werkruimteSoorten(werkruimteStatus, String(activeYear));
              const waarde = s.zakelijk === "bedrijfsruimte" ? (s.prive === "zelfstandig" ? "pand_zelfstandig" : "pand") : s.zakelijk === "prive" ? "geen" : s.zakelijk || "";
              const open = years.map(String).filter((y) => { const x = werkruimteSoorten(werkruimteStatus, y); return !x.zakelijk && !x.prive; });
              // beide-V10R3 — percentage van de woning (wens Boska 28-10): per rekening op alle huisvestingscategorieën. Bij alleen
              // een zelfstandige werkruimte ook voor woonlasten vanaf de zakelijke rekening; naast een bedrijfspand alleen privé.
              const reks = waarde === "zelfstandig" ? ["prive", "zakelijk"] : waarde === "pand_zelfstandig" ? ["prive"] : [];
              const y0 = String(activeYear);
              const pctWaarde = WERKRUIMTE_CATEGORIEEN.map((c) => categoryZakelijkPercentage?.[c]?.[`${y0}:prive`] ?? categoryZakelijkPercentage?.[c]?.[y0]).find((v) => v != null) ?? null;
              const pct = reks.length === 0 ? null : {
                waarde: pctWaarde,
                onZet: (n) => requestPercentageScope({
                  category: "deel van de woning (huur, energie-water, gemeentelijke kosten)", percentage: n, activeYear,
                  apply: (jaren) => { snapshotBeforeAction("Deel van de woning zakelijk aangepast (Eenvoudig)"); zetRekeningPercentageVoorJaren(WERKRUIMTE_CATEGORIEEN, reks, jaren, n); },
                }),
              };
              return {
                pct, waarde, open: open.filter((y) => y !== String(activeYear)),
                onKies: (k) => {
                  const std = werkruimteUitWizard({ pand: k.startsWith("pand"), woning: k === "pand_zelfstandig" ? "zelfstandig" : k === "zelfstandig" || k === "niet_zelfstandig" ? k : null });
                  snapshotBeforeAction("Werkplek aangepast (Eenvoudig)");
                  setWerkruimteStatusState((prev) => { const next = { ...prev }; for (const y of new Set([String(activeYear), ...open])) next[y] = { ...std }; return next; });
                },
              };
            })() : null}
            lease={(() => {
              const jaren = autoJaren(leaseGroepenEenv, autoStatus);
              const ditJaar = activeYear && jaren.includes(String(activeYear));
              const open = jaren.filter((j) => eenvoudigLease?.prive500?.[j] == null);
              const p500 = autoExactIngevuld || (!ditJaar && !open.length) ? null : {
                jaren: ditJaar ? null : open,
                waarde: ditJaar ? eenvoudigLease?.prive500?.[String(activeYear)] ?? null : null,
                onKies: (v) => { for (const j of new Set([...(ditJaar ? [String(activeYear)] : []), ...open])) zetEenvoudigLease("prive500", j, v); },
              };
              if (p500) p500.auto = { catalogus: eenvoudigLease?.auto?.catalogus ?? "", sinds: eenvoudigLease?.auto?.sinds ?? "", onZet: (veld, v) => zetEenvoudigLease("auto", veld, v) };
              // beide-V10R5 — rente financiële lease voor dit jaar (Eenvoudig kent het contract niet).
              const y0 = String(activeYear);
              const rente = !autoExactIngevuld && activeYear && leaseGroepenEenv.some((g) => g.category === "Lease (financieel)" && g.jaren.includes(y0))
                ? { waarde: eenvoudigLease?.rente?.[y0] ?? "", onZet: (v) => zetEenvoudigLease("rente", y0, v) } : null;
              return { soorten: leaseGroepenEenv.map((g) => ({ key: g.key, name: g.name, soort: g.soort, herkend: g.herkend, onSoort: (v) => zetEenvoudigLease("soort", g.key, v) })), prive500: p500, rente };
            })()}
            mobiel={activeYear ? MOBIEL_CATS.map((cat) => {
              // beide-V9R5 — ook tonen als alleen ándere jaren nog open staan (anders opende "Nu beantwoorden" een scherm zonder de vraag).
              const ditJaar = classified.some((tx) => !tx.isMirror && tx.year === activeYear && tx.category === cat);
              const open = mobielOpenJarenVan(cat);
              if (!ditJaar && open.length === 0) return null;
              return {
                cat, label: ditJaar ? MOBIEL_LABEL[cat] : `${MOBIEL_LABEL[cat]} (${open.join(", ")})`,
                waarde: ditJaar ? categoryZakelijkPercentage?.[cat]?.[activeYear] ?? null : null,
                onKies: (v) => { for (const y of new Set([...(ditJaar ? [activeYear] : []), ...open])) setCategoryZakelijkPercentage(cat, y, v); },
              };
            }).filter(Boolean) : []}
            onUitgebreid={magUitgebreid ? () => naarUitgebreidVanuitEenvoudig(() => { setBasisEenvoudigOpen(false); setActiveTab("instellingen"); }) : null}
            onClose={() => setBasisEenvoudigOpen(false)}
          />
        )}
        {eenvoudigActief && (
          <EenvoudigeApp
            klantNaam={eigenNamen?.ondernemer} jaar={activeYear} jaren={years} onJaar={setActiveYear}
            bestanden={parsedFiles.map((f) => ({ naam: f.fileName, type: accountTypeByFile[f.fileName] }))}
            classified={classified} reviewedOverigKeys={reviewedOverigKeys} reviewedPersonKeys={reviewedPersonKeys}
            onAntwoord={(naam, bedrag, patch) => setCounterpartyOverride(naam, bedrag, patch)}
            onRekeningAntwoord={(tx, soort, patch) => setRekeningKeuzeOpSleutel(keuzeSleutel(tx), soort, patch, tx.counterparty || tx.description, tx.amount)}
            gesplitst={gesplitst} onSplitsVraag={(tx, aan = true) => splitsRekening({ voorbeeldTx: tx, name: tx.counterparty || tx.description, amount: tx.amount }, aan)}
            onBestandToevoegen={startBankbestandToevoegen} onBasisvragen={() => (modus.wizard ? setManualWizardOpen(true) : setBasisEenvoudigOpen(true))}
            onAangifte={magUitgebreid ? () => { setShowAangifteMeerdereJaren(false); setShowAangifteYearPicker(true); } : null} onSamenvatting={activeYear ? startKlantSamenvatting : null}
            onMaandoverzicht={magUitgebreid && activeYear && !priveOverzicht ? () => setShowInkomenPerMaand(true) : null}
            teksten={modus.berekening === "prive" ? PRIVE_EENVOUDIG : null}
            extraGegevens={modus.berekening === "prive" ? priveEigenRekeningen : null}
            uitkomst={priveOverzicht ? ({ bruikbaar, naarNakijken }) => <PriveUitkomstEenvoudig overzicht={priveOverzicht} jaar={activeYear} jaren={years} onSelectYear={setActiveYear} bruikbaar={bruikbaar} onNakijken={naarNakijken} onVragen={() => setManualWizardOpen(true)} onUitgebreid={magUitgebreid ? naarUitgebreidVanuitEenvoudig : null} /> : null}
            opgeslagen={changesSinceExport === 0 && !!lastExportAt}
            onDossierLaden={startLoadProject} onNieuwDossier={clearAllData}
            waarschuwingen={activeYear ? leaseWaarschuwingen(leaseGroepenEenv.filter((g) => !(leaseDetails?.[g.key] && !leaseDetails[g.key].onbekend) && !(autoExactIngevuld && g.soort === "auto")), autoExactIngevuld ? {} : autoStatus, activeYear, eenvoudigLease) : []}
            openVragen={[...(eigenKandidaten.length ? [{ key: "eigenKandidaten", label: `Mogelijke eigen rekeningen (${eigenKandidaten.length})` }] : []), ...(basisvragenNietGestart ? [] : openBasisvragen.filter((v) => !NIET_IN_EENVOUDIG.includes(v.key)))]}
            onOpenVragen={() => (eigenKandidaten.length ? setEigenKandidatenOpen(true) : modus.wizard ? setManualWizardOpen(true) : openBasisvragen.some((v) => !BASISVRAGEN_EENVOUDIG_KEYS.includes(v.key) && !NIET_IN_EENVOUDIG.includes(v.key)) ? setOpenVragenWizard(true) : setBasisEenvoudigOpen(true))}
            antwoordenLijst={eenvoudigAntwoordenLijst} onWijzigAntwoord={wijzigAntwoord} onWisAntwoord={wisAntwoord} onRijAntwoord={rijAntwoord}
            toegangInfo={{ email: ingelogdAls, status: rolStatus }} onUitloggen={uitloggen} abonnement={ingelogdAls || import.meta.env?.DEV ? abonnement : null} onAbonnementen={ingelogdAls ? naarAbonnementen : null} onUitlegZichtbaar={setEenvoudigUitlegOpen} uitlegVerzoek={uitlegVerzoek}
            onToegangAanvragen={startAanvraagUitgebreid}
            jaarKeuze={<YearDropdown yearPeriod={yearPeriod} years={years} activeYear={activeYear} onSelectYear={setActiveYear} yearlyProgress={yearlyProgress} zakelijkYears={zakelijkYearsCount} priveYears={priveYearsCount} showBreakdown={priveRekeningGeladen} />}
            onOpslaan={startOpslaan} onUitgebreid={magUitgebreid ? naarUitgebreidVanuitEenvoudig : null}
            gezien={activeYear ? eenvoudigGezien[activeYear] || null : null} onGezien={() => setEenvoudigGezien((p) => { const n = { ...p }; delete n[activeYear]; return n; })}
            overigeDelen={overigeDelen}
            fiscaal={activeYear ? fiscaalVoorJaar(activeYear) : null} jaarSummary={activeYear ? yearlySummaries[activeYear] : null} isBV={rechtsvorm === "bv"}
          />
        )}
        {/* V18 — de losse TabNavBar (Terug/Volgende) is vervallen: dubbel met de voortgangsbalk hieronder
            (Terug naar Overzicht) en de stap-kaart op Overzicht (Ga naar deze stap). */}
        {/* V90 — op Controleren/Instellingen blijft de eerstvolgende open stap zichtbaar, zodat je nooit vastloopt */}
        {activeTab !== "overzicht" && !eenvoudigActief && (() => {
          const volgende = volgendeStap;
          const totaal = (controlerenBadge || 0) + (instellingenBadge || 0);
          const pct = maxStappen > 0 ? Math.round((100 * stappenKlaar) / maxStappen) : 0;
          return alleStappen.length > 0 ? (
            <div data-stappenbalk className="sticky top-2 z-30 overflow-hidden rounded-2xl border-2 border-teal-600 bg-teal-700 text-white shadow-lg">
              {/* V3R8 — op één regel (was twee regels, ongeveer 75 pixels hoog op de iPad) */}
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-1.5">
                <div className="min-w-0 flex items-baseline gap-2">
                  <span className="shrink-0 text-[13px] font-semibold text-teal-100">
                    {volgende ? `Stap ${Math.min(stappenKlaar + 1, maxStappen)} van ${maxStappen}` : "Overgeslagen"}
                  </span>
                  <span className="truncate text-[15px] font-bold">
                    {volgende ? <>{volgende.label}{volgende.count != null ? ` · ${volgende.count} open${volgende.jaren?.length ? ` in ${korteJaren(volgende.jaren)}` : ""}` : ""}</> : `${openOvergeslagen.length} overgeslagen — nog niet afgerond`}
                  </span>
                  <span className="hidden xl:inline shrink-0 text-[13px] text-teal-100">· nog {totaal} open punt{totaal === 1 ? "" : "en"}</span>
                </div>
                <span className="shrink-0 flex items-center gap-3">
                  {overgeslagenStappen.length > 0 && <button type="button" onClick={() => setOvergeslagenStappen([])} className="text-xs text-teal-100 underline">Overgeslagen terugzetten</button>}
                  {!volgende && <button type="button" onClick={() => setActiveTab("overzicht")} className="rounded-full bg-white text-teal-800 font-bold px-5 py-1.5 text-sm hover:bg-teal-50">Naar Overzicht →</button>}
                  {volgende && <button type="button" onClick={() => setActiveTab("overzicht")} className="text-xs text-teal-100 underline">Terug naar Overzicht</button>}
                  {volgende && <button type="button" onClick={stapOverslaan} className="rounded-full border border-teal-200 text-white font-semibold px-3.5 py-1.5 text-sm hover:bg-teal-600">Overslaan</button>}
                  {volgende && <button type="button" onClick={volgende.onClick} className="rounded-full bg-white text-teal-800 font-bold px-5 py-1.5 text-sm hover:bg-teal-50">Ga →</button>}
                </span>
              </div>
              <div className="h-1 bg-teal-900/40"><div className="h-full bg-emerald-300 transition-all" style={{ width: `${pct}%` }} /></div>
              {jaarMelding && (
          <div role="status" data-testid="jaar-melding" className="flex flex-wrap items-center justify-between gap-3 border-sky-200 bg-sky-50 px-4 py-2 text-sm text-sky-900">
            <span>Je kijkt nu naar <strong>{jaarMelding.naar}</strong>: daar staat dit punt open.{jaarMelding.van ? <> Daarvoor keek je naar {jaarMelding.van}.</> : null}</span>
            <span className="flex items-center gap-2">
              {jaarMelding.van && <button type="button" onClick={() => setActiveYear(jaarMelding.van)} className="min-h-[40px] rounded-lg border border-sky-300 bg-white px-4 text-sm font-semibold text-sky-900 hover:bg-sky-100">Terug naar {jaarMelding.van}</button>}
              <button type="button" onClick={() => setJaarMelding(null)} className="min-h-[40px] rounded-lg border border-sky-300 bg-white px-4 text-sm font-semibold text-sky-900 hover:bg-sky-100">Sluiten</button>
            </span>
          </div>
              )}
            </div>
          ) : null; // V25 — alles afgehandeld: geen balk meer; hij komt vanzelf terug zodra er weer open punten zijn
        })()}
        {/* V3R7 — melding na een jaarwissel door "Ga naar deze stap"; op Controleren/Instellingen staat hij in de vaste stappenbalk */}
        {jaarMelding && !eenvoudigActief && !(activeTab !== "overzicht" && alleStappen.length > 0) && (
          <div className="overflow-hidden rounded-xl border border-sky-200">
          <div role="status" data-testid="jaar-melding" className="flex flex-wrap items-center justify-between gap-3 border-sky-200 bg-sky-50 px-4 py-2 text-sm text-sky-900">
            <span>Je kijkt nu naar <strong>{jaarMelding.naar}</strong>: daar staat dit punt open.{jaarMelding.van ? <> Daarvoor keek je naar {jaarMelding.van}.</> : null}</span>
            <span className="flex items-center gap-2">
              {jaarMelding.van && <button type="button" onClick={() => setActiveYear(jaarMelding.van)} className="min-h-[40px] rounded-lg border border-sky-300 bg-white px-4 text-sm font-semibold text-sky-900 hover:bg-sky-100">Terug naar {jaarMelding.van}</button>}
              <button type="button" onClick={() => setJaarMelding(null)} className="min-h-[40px] rounded-lg border border-sky-300 bg-white px-4 text-sm font-semibold text-sky-900 hover:bg-sky-100">Sluiten</button>
            </span>
          </div>
          </div>
        )}
        {/* Fase 1, dashboard-restyling (Stijl F, volledige mockup-indeling) — vervangt de eerdere
            platte kaartjes-lijst: DashboardHeader (titel + ringmeter + jaar-dropdown) bovenaan, dan
            de info-banner + Jaaroverzicht-kaart naast elkaar, dan de 4 rollup-categoriekaarten, dan
            het "Details en overzichten"-paneel met sub-tabs. Alle data hier is dezelfde die al
            bestond (dashboardCards/controlerenDashboardCards/instellingenDashboardCards/
            yearlySummaries) — alleen anders gegroepeerd, zie RollupCard.jsx/DetailsPanel.jsx. */}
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

        {/* v230 — Importcontrole stond eerst op Overzicht, hoort inhoudelijk beter bij de andere
            controlestappen op het Controleren-tabblad.
            Op verzoek (v281) staat dit alleen nog binnen de uitgeklapte kaart "Import & kwaliteit"
            (zie controlerenCardGroups hierboven) — niet meer standaard zichtbaar op de pagina. */}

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

        {/* v266 — de donkere "Aangifte {jaar}"-statusbalk (AangifteStatusBar) is hier weggehaald:
            overbodig geworden naast de DashboardHeader-statuskaart (Dossiercontrole/Indicatieve
            aangifte/Werkelijke aangifte) en de "Resultaten"-rollupkaart, die dezelfde informatie en
            de "Indicatieve aangifteberekening"-actie al tonen. checklistData/workflowSteps/
            ibStatus/zvwStatus blijven verder gewoon bestaan voor ander gebruik elders. */}

        {/* v276 — "Werk te doen"-paneel (TodoPanel) hier weggehaald: overbodig geworden naast de
            "Nog te controleren"/"Nog in te stellen"-rollupkaarten hierboven, die dezelfde
            openstaande signalen (dubbele transacties, overboekingen aan personen, "Overig",
            leningen/lease zonder gegevens, etc.) al tonen in het nieuwe dashboard. De todoItems-
            berekening hieronder is (nog) niet verwijderd — ongebruikt, maar onschadelijk — voor het
            geval dezelfde signalenlijst later toch weer ergens getoond moet worden. */}

        {/* v270 — Meerjarenoverzicht en BTW-aangifte per kwartaal stonden hier hardcoded uitgeklapt
            (sinds v245, toen ze vanuit het vervallen tabblad "Resultaten" hiernaartoe verhuisden).
            Op verzoek staan ze niet meer permanent onder de kaarten, maar alleen als pop-up — zie de
            twee modals verderop in de render, vlak na de Overzicht-tab-div. De kaarten/links die
            hiernaartoe verwezen (dashboardCards "yearStatus"/"btwQuarters", de "Resultaten"-
            rollupkaart) openen nu setShowMultiYearModal/setShowQuarterlyBtwModal in plaats van
            jumpToSection. HoldingBoekingenPanel/BvSignaleringPanel blijven wél gewoon inline staan
            (daar is niet om gevraagd). */}
                {rechtsvorm === "bv" && heeftHolding === true && (
                  <div className="mt-4" ref={holdingBoekingenSectionRef} style={sectionTabStyle("overzicht")}>
                    <HoldingBoekingenPanel
                      years={years}
                      holdingBoekingen={holdingBoekingen}
                      onSetField={setHoldingBoekingField}
                      evVerloop={evVerloop}
                      open={showHoldingBoekingen}
                      onToggleOpen={() => setShowHoldingBoekingen((v) => !v)}
                    />
                  </div>
                )}

                {rechtsvorm === "bv" && bvSignalering && (
                  <div className="mt-4" ref={bvSignaleringSectionRef} style={sectionTabStyle("overzicht")}>
                    <BvSignaleringPanel signalering={bvSignalering} activeYear={activeYear} heeftHolding={heeftHolding} />
                  </div>
                )}


        {/* v243 — de duplicaten-sectie stond hier (vóór Overboekingen/Overig); ze is verplaatst naar
            direct vóór "Factuurperiode" hieronder, zodat de volgorde van de secties op dit tabblad
            overeenkomt met de volgorde van de kaarten in het mini-dashboard erboven (Import controle →
            Classificatie → Personen → Overig → Duplicaten → Factuurperiode). Zie
            duplicatesSectionRef verderop. */}

        {duplicateDetailGroup && (
          <DuplicateGroupDetailModal
            group={duplicateDetailGroup}
            onClose={() => setDuplicateDetailGroup(null)}
            removed={isDuplicateGroupRemoved(duplicateDetailGroup)}
            onRemove={() => removeDuplicateGroup(duplicateDetailGroup)}
            onRestore={() => restoreDuplicateGroup(duplicateDetailGroup)}
          />
        )}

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

        {/* Op verzoek (v281) staat dit alleen nog binnen de uitgeklapte kaart "Tegenpartijen" (zie
            instellingenCardGroups hierboven) — niet meer standaard zichtbaar op de pagina. */}

        {/* Op verzoek (v281) staat "Herkomst van geld" (HerkomstVanGeldPanel.jsx) alleen nog binnen
            de uitgeklapte kaart (zie controlerenCardGroups hierboven) — niet meer standaard
            zichtbaar op de pagina. */}

        {/* release30V9 — stond ook op "pendingIncomeReview.length === 0": zodra een wijziging een nieuwe
            inkomstenbron opleverde (Herkomst van inkomsten: 1 open), verdwenen de categoriekaarten én de
            detailtabellen van Controleren. Die blijven nu altijd staan. */}
        {transactions.length > 0 && !eenvoudigActief && (
          <CategorieEnDetail
            activeYear={activeYear}
            btwVerlegd={btwVerlegd}
            categorySectionRef={categorySectionRef}
            confirmClassificationCorrect={confirmClassificationCorrect}
            detailsSectionRef={detailsSectionRef}
            effectiveCategoryBtwRates={effectiveCategoryBtwRates}
            eigenPriveIbans={eigenPriveIbans}
            expandedCardKeys={expandedCardKeys}
            expandedTable={expandedTable}
            fingerprintByTxId={fingerprintByTxId}
            modus={modus}
            priGroupShown={priGroupShown}
            priGroupWeergave={priGroupWeergave}
            priveOverzicht={priveOverzicht}
            priveRekeningGeladen={priveRekeningGeladen}
            rekeningenVoorGroep={rekeningenVoorGroep}
            requestCategoryChange={requestCategoryChange}
            sectionTabStyle={sectionTabStyle}
            setExpandedTable={setExpandedTable}
            setHelpPopupChapter={setHelpPopupChapter}
            setManualWizardOpen={setManualWizardOpen}
            setTransactionNote={setTransactionNote}
            soortDossier={soortDossier}
            toggleCardExpand={toggleCardExpand}
            transactionNotes={transactionNotes}
            years={years}
            zakGroupForYear={zakGroupForYear}
            zakGroupWeergave={zakGroupWeergave}
            zakelijkRekeningGeladen={zakelijkRekeningGeladen}
          />
        )}

        {/* Indicatieve aangifte — globale modal.
            Belangrijk: deze modal mag niet binnen de pendingIncomeReview/transactions-rendering
            zitten. De knop kan immers ook worden gebruikt terwijl er nog inkomsten ter controle
            staan. In dat geval werd de state wel op true gezet, maar werd de modal helemaal niet
            gerenderd, waardoor de knop voor de gebruiker leek niets te doen. */}
                {showAangifteYearPicker && (
                  <AangifteYearPickerModal
                    onClose={() => setShowAangifteYearPicker(false)}
                    activeYear={activeYear}
                    onSelectYear={setActiveYear}
                    years={years}
                    yearProgress={yearlyProgress[activeYear]}
                    aangifteOpenPunten={aangifteOpenPunten}
                    meerdereJaren={showAangifteMeerdereJaren}
                    setMeerdereJaren={setShowAangifteMeerdereJaren}
                    selectedYears={selectedAangifteYears}
                    setSelectedYears={setSelectedAangifteYears}
                    onExport={exportAangiftevoorstel}
                    toonBalansKeuze={rechtsvorm !== "bv" && !priveOverzicht}
                    rekeningenZonderSaldo={rekeningenZonderSaldo(classified, accountTypeByFile)}
                    beginsaldo={beginsaldoZakelijk}
                    voorlopigeAanslag={rechtsvorm !== "bv" ? voorlopigeAanslag : {}}
                    setVoorlopigeAanslag={rechtsvorm !== "bv" ? setVoorlopigeAanslag : null}
                    zonderZvw={!!priveOverzicht}
                    voorlopigBank={Object.fromEntries((years || []).map((j) => [j, -classified.filter((tx) => !tx.isMirror && tx.date && new Date(tx.date).getFullYear() === j && (tx.category === "Belastingen: IB" || tx.category === "Belastingen: ZVW")).reduce((a, tx) => a + tx.amount, 0)]))}
                    setBeginsaldo={setBeginsaldoZakelijk}
                  />
                )}

        {rapportVensters}
        {showInkomenPerMaand && years.length > 0 && (
          <InkomenPerMaandModal
            classified={classified}
            years={years}
            beginJaar={activeYear}
            categoryBtwRates={effectiveCategoryBtwRates}
            btwVerlegd={btwVerlegd}
            periodeZak={periodePerSoort.Zakelijk || null}
            periodePri={periodePerSoort.Prive || null}
            isBV={rechtsvorm === "bv"}
            percentages={categoryZakelijkPercentageEff}
            autoStatus={autoStatus}
            heeftLeaseAuto={heeftLeaseAutoDossierBreed}
            eigenPriveIbans={eigenPriveIbans}
            fiscaalVoorJaar={fiscaalVoorJaar}
            klantNaam={eigenNamen?.ondernemer}
            onPrint={(html) => printHtmlDocument(html)}
            onClose={() => setShowInkomenPerMaand(false)}
          />
        )}
      </main>

      {/* Vaste onderbalk (neemt zelf ruimte in): de knoppen "Hulpvraag of feedback" en "Categorieën" komen
          daardoor nooit over de tekst heen te hangen. */}
      <div
        className="onderbalk sticky bottom-0 z-[70] flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 bg-stone-50 px-3 sm:px-5 py-1"
        style={{ bottom: 0, paddingTop: 5, paddingBottom: "calc(0.3rem + env(safe-area-inset-bottom, 0px))" }}
      >
        {/* nieuw-V2R8 — in Eenvoudig (geen zijbalk) staan versie en copyright links in deze onderbalk */}
        {eenvoudigActief && (
          <span className="mr-auto text-xs text-slate-400" title={PRIVACY_TITEL}>{PRIVACY_LABEL} · © {new Date().getFullYear()} Paul Gerits — alle rechten voorbehouden · {APP_RELEASE}</span>
        )}
        <button
          onClick={() => setShowFeedback(true)}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <MessageSquare className="h-4 w-4 shrink-0" />
          <span>Hulpvraag of feedback</span>
        </button>
        {activeTab === "controleren" && (
          <button
            onClick={() => setShowCategoryOverview(true)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-teal-700 bg-teal-700 px-4 py-1.5 text-sm font-bold text-white hover:bg-teal-800"
            title="Snel opzoeken: alle categorieën en subtypes"
          >
            <ListTree className="h-4 w-4 shrink-0" />
            <span>Categorieën</span>
          </button>
        )}
      </div>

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
      </div>
    </div>
  );
}
