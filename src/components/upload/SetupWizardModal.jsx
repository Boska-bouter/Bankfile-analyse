import { BRANCHES } from "../../classification/branche.js";
import LeaseContractenVraag, { contractenVan, syncContracten } from "./LeaseContractenVraag.jsx";
import { periodesPerSoort, gezamenlijkePeriode, maandTekst } from "../../calc/periodeDekking.js";
import LeaseControleScherm from "./LeaseControleScherm.jsx";
import { useState, useEffect, useRef } from "react";
import { Building2, Home, FileSpreadsheet, ChevronRight, ChevronLeft, Check, AlertCircle, X } from "lucide-react";
import { eur } from "../../utils/amounts.js";
import DossierProfielLijst from "../shared/DossierProfielLijst.jsx";

import { KNOP_PRIMAIR_GROOT, KNOP_SECUNDAIR_KLEIN } from "../ui/stijl.js";
import { PRIVACY_KORT } from "../../content/privacy.jsx";
import { starterJaarMogelijk, STARTERS_MAX } from "../../tax/startersaftrekToets.js";
import { startersaftrekBedrag } from "../../tax/incomeTax.js";
import { normaliseerKorPeriode } from "../../tax/korPeriode.js";
import KorPeriodeVraag from "../btw/KorPeriodeVraag.jsx";
// V65 — de wizard is herindeeld van 17 losse vragen naar 7 schermen. Elk scherm bundelt vragen die bij
// elkaar horen; de antwoorden worden met één "Doorgaan" vastgelegd via exact dezelfde setters als voorheen.
//   20 Bankbestanden laden            (alleen bij een leeg dossier)
//   31 Rekeningen en rekeninghouder   (rekeningtype per bestand, eigen naam, rechtsvorm, holding)
//   32 Andere rekeningen              (niet geladen rekeningen + spaarrekeningen)
//   33 Klanten en leveranciers
//   34 Auto, lease en lening          (auto, leaseauto, overige lease, lening, voorraad)
//   35 Aangiftevragen                 (AOV, KOR, BTW-verlegd + tarief, urencriterium)
//   36 Fiscale jaren                  (startersaftrek, BTW-kwartalen)
//    4 Dossier opslaan
const STEP_LABELS = {
  20: "Bankbestanden laden",
  31: "Rekeningen en rekeninghouder",
  32: "Andere rekeningen",
  33: "Klanten en leveranciers",
  34: "Auto, lease en lening",
  35: "Verzekering en BTW",
  36: "Fiscale jaren",
  37: "Lease-controle",
  4: "Dossierprofiel en opslaan",
};

const KNOP = "rounded-lg px-3 py-1.5 text-xs font-medium border";
const KNOP_UIT = "border-slate-300 text-slate-600 hover:bg-slate-50";
const KNOP_AAN = "bg-teal-700 text-white border-teal-700";
const PRIMAIR = "rounded-lg px-4 py-2 text-sm font-medium bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-40 disabled:hover:bg-teal-700";

export default function SetupWizardModal({
  forceRechtsvormStep = false,
  alreadyEstablished = false,
  pendingFileNames, onAccountTypeChoose,
  loadFilesFirst = false, loadedFileNames = [], onPickFiles, onKoppelen = null,
  importBezig = false, importFout = null, importHerladen = false,
  korRegeling, setKorRegeling,
  korPeriode = null, setKorPeriode = null, // V3R5
  rechtsvorm, setRechtsvorm,
  heeftHolding, setHeeftHolding,
  btwVerlegd, setBtwVerlegd,
  onSetIncomeBtwRateChoice,
  quartersToAsk, kwartaalStatus, setKwartaalStatusField,
  fileContinuity = [],
  onSaveProject,
  verwachteLease, setVerwachteLease,
  verwachteLeaseOverig, setVerwachteLeaseOverig,
  verwachteLening, setVerwachteLening,
  verwachteAOV, setVerwachteAOV,
  autoWizardStatus, setAutoWizardStatus,
  years, onSeedAutoStatus,
  zelfstandigenaftrekStatus, onSeedZelfstandigenaftrekStatus, onSeedZelfstandigenaftrekMap,
  startersaftrekStatus, onSeedStartersaftrekStatus,
  werkruimteStatus, onSeedWerkruimteStatus,
  overigInkomenBox1, onSetOverigInkomenBox1,
  heeftVoorraad, setHeeftVoorraad,
  activaGevraagd, onActivaBeantwoord, activaAantalBank = 0,
  eigenNamen, setEigenNamen,
  eigenRekeningenExtra, setEigenRekeningenExtra,
  zakelijkeSpaarRekening, setZakelijkeSpaarRekening,
  opdrachtgeversGevraagd, onAddBusinessKeywords, onAddBusinessExpenseKeywords,
  suggesties = {},
  dossierProfiel = null,
  leaseControle = null,
  ownAccountByFile = {}, bestandInfo = {}, onRekeningWijzig = null,
  accountTypeByFile = {},
  alleenVragen = null,
  eenvoudig = false,
  onClose,
}) {
  // Concept-antwoorden per scherm (blijven bewaard bij "Terug").
  const [typedNow, setTypedNow] = useState({});
  const zet = (patch) => setTypedNow((p) => ({ ...p, ...patch }));

  // Alle bestanden waarvan in DEZE wizard het rekeningtype is (of wordt) gevraagd, ook nadat ze zijn
  // beantwoord — zodat "Terug" een gemaakte keuze nog laat corrigeren.
  const [sessionFiles, setSessionFiles] = useState(() => [...pendingFileNames]);
  useEffect(() => {
    setSessionFiles((prev) => {
      const add = pendingFileNames.filter((f) => !prev.includes(f));
      return add.length ? [...prev, ...add] : prev;
    });
  }, [pendingFileNames.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  // V3R5 — KOR zonder periode = KOR in alle jaren (geen btw-vragen). Met een periode gelden de btw-vragen voor de jaren buiten de KOR.
  const korAltijd = korRegeling === true && !normaliseerKorPeriode(korPeriode);
  // Bij het openen bevroren: welke vragen zijn nog onbeantwoord (null) en dus relevant. Een antwoord
  // mag dit later niet veranderen (de wizard verdween anders onder je handen). Alleen toekomstige
  // schermen worden live gefilterd (BV, KOR) — zie remainingSteps.
  const [needs] = useState(() => {
    const vol = !(alreadyEstablished && !forceRechtsvormStep);
    const n = {
      naam: vol && eigenNamen === null,
      // beide-V17R7 — soort bedrijf (helpt de herkenning, classification/branche.js).
      branche: vol && !eigenNamen?.branche,
      // huishoudboekje-V6R5 — zakelijke rekeningen ook vanaf privé betaald? (alleen gevraagd als er een privérekening is)
      vanPrive: vol && typeof eigenNamen?.zakelijkVanPrive !== "boolean",
      rechtsvorm: vol && (rechtsvorm === null || forceRechtsvormStep),
      holding: vol && heeftHolding === null,
      andere: vol && (eigenRekeningenExtra === null || forceRechtsvormStep),
      spaar: vol && zakelijkeSpaarRekening === null,
      // Privé-spaarrekening: ook voor een dossier waar alleen de zakelijke spaarvraag al beantwoord was.
      spaarPrive: vol && (zakelijkeSpaarRekening == null || zakelijkeSpaarRekening.priveStatus === undefined),
      klanten: vol && opdrachtgeversGevraagd === null,
      auto: vol && autoWizardStatus === null,
      lease: vol && verwachteLease === null,
      leaseOverig: vol && verwachteLeaseOverig === null,
      lening: vol && verwachteLening === null,
      voorraad: vol && heeftVoorraad === null,
      activa: vol && !activaGevraagd,
      aov: vol && verwachteAOV === null,
      uren: vol && Object.keys(zelfstandigenaftrekStatus || {}).length === 0,
      starters: vol && Object.keys(startersaftrekStatus || {}).length === 0,
      werkruimte: vol && Object.keys(werkruimteStatus || {}).length === 0,
      overig: vol && Object.keys(overigInkomenBox1 || {}).length === 0,
      kor: vol && (korRegeling === null || (korRegeling === true && !korPeriode && !!setKorPeriode)), // V3R5 — ook de KOR-periode
      verlegd: vol && btwVerlegd === null, // V3R5 — of de vraag getoond wordt, beslist korAltijd live (periode kan in de wizard worden ingevuld)
      // Niet op quartersToAsk.length bij het openen baseren: in een leeg dossier (bestanden laden in de
      // wizard zelf) zijn de jaren dan nog niet bekend. De lijst zelf wordt hieronder live opgebouwd.
      kwartalen: vol,
    };
    // nieuw-V1R4 — via "Basisvragen bewerken" (forceRechtsvormStep) alle vragen tonen, ook de al beantwoorde, met het
    // huidige antwoord ingevuld (Boska 9-11: partnernaam alsnog invullen kon niet, er kwamen maar 3 schermen).
    // Alleen de schermen 31 en 32: die tonen het huidige antwoord; de andere schermen vragen per jaar opnieuw en
    // staan bij Instellingen (Persoonlijke aannames) al te bewerken.
    if (forceRechtsvormStep && !Array.isArray(alleenVragen)) for (const k of ["naam", "branche", "vanPrive", "rechtsvorm", "holding", "andere", "spaar", "spaarPrive"]) n[k] = vol;
    // release30V3 — geopend via "Nu beantwoorden": alleen de vragen die op die kaart staan. Voorheen kwamen
    // er schermen bij voor vragen die niet op de kaart stonden (bijv. aangekochte machines, BTW-kwartalen).
    if (Array.isArray(alleenVragen)) for (const k of Object.keys(n)) n[k] = n[k] && alleenVragen.includes(k);
    // nieuw-V1R02 — verkorte wizard in de eenvoudige weergave: alleen wat nodig is voor winst, belasting en BTW.
    // Overgeslagen vragen blijven open (null) en komen in Uitgebreid terug als open punt bij Instellingen.
    // beide-V8R4 — eigen rekeningen (andere, spaar) worden ook in Eenvoudig gevraagd: zonder die vraag telden overboekingen naar
    // een eigen rekening elders als privé opname (vergelijking Eenvoudig ↔ Uitgebreid, wens Boska 27-10).
    if (eenvoudig) for (const k of ["klanten", "leaseOverig", "voorraad", "activa", "aov", "overig"]) n[k] = false;
    // nieuw-V10R9 — Boska 25-11: "Basisvragen bewerken" in een opgezet dossier toont altijd dezelfde vragen (schermen 31 en 32,
    // met het huidige antwoord). Voorheen kwamen er wisselend schermen bij voor vragen die toevallig nog openstonden (bijv. een
    // net verstreken btw-kwartaal); die staan als open punt bij Controleren en het btw-kwartaaloverzicht.
    if (forceRechtsvormStep && alreadyEstablished && !Array.isArray(alleenVragen)) for (const k of Object.keys(n)) if (!["naam", "branche", "vanPrive", "rechtsvorm", "holding", "andere"].includes(k)) n[k] = false;
    // nieuw-V10R9 — Boska 25-11: de vragen "spaarrekening gekoppeld?" (zakelijk en privé) vervallen. Een spaarrekening geef je op
    // met het rekeningnummer bij "Andere eigen rekeningen"; dat geeft meer zekerheid. Eerdere antwoorden blijven gewoon werken.
    n.spaar = false; n.spaarPrive = false;
    return n;
  });
  // De kwartalenlijst volgt `quartersToAsk` totdat scherm 36 voor het eerst getoond wordt, en wordt
  // dan vastgezet: een aangevinkt kwartaal verdwijnt anders direct uit `quartersToAsk` (het heeft dan
  // al een status) en de rij springt weg terwijl je nog aan het klikken bent.
  const [kwartalenLijst, setKwartalenLijst] = useState(() => [...quartersToAsk]);
  const kwartalenVast = useRef(false);
  const quartersKey = quartersToAsk.map((q) => `${q.year}-${q.kwartaal}`).join(",");
  useEffect(() => {
    if (!kwartalenVast.current) setKwartalenLijst([...quartersToAsk]);
  }, [quartersKey]); // eslint-disable-line react-hooks/exhaustive-deps

  const [initialSteps] = useState(() => {
    const list = [];
    const vol = !(alreadyEstablished && !forceRechtsvormStep);
    if (vol && loadFilesFirst && !Array.isArray(alleenVragen)) list.push(20);
    // Scherm 31: rekeningtype per bestand (alleen als er bestanden zijn), naam, rechtsvorm, holding.
    if (pendingFileNames.length > 0 || loadFilesFirst || needs.naam || needs.branche || needs.vanPrive || needs.rechtsvorm || needs.holding) list.push(31);
    if (needs.andere || needs.spaar || needs.spaarPrive) list.push(32);
    if (needs.klanten) list.push(33);
    if (needs.auto || needs.lease || needs.leaseOverig || needs.lening || needs.voorraad || needs.activa) list.push(34);
    if (needs.aov || needs.kor || needs.verlegd || needs.uren) list.push(35);
    if (needs.starters || needs.overig || needs.kwartalen || needs.werkruimte) list.push(36);
    // release21V6 — lease-controle na het laden van bankbestanden (zie LeaseControleScherm.jsx)
    if (!eenvoudig && !Array.isArray(alleenVragen) && (leaseControle?.nodig || loadFilesFirst || pendingFileNames.length > 0)) list.push(37);
    list.push(4); // altijd als laatste: herinnering om het dossier op te slaan
    return list;
  });
  const [doneIds, setDoneIds] = useState(() => new Set());
  const [showStepList, setShowStepList] = useState(false);
  const [history, setHistory] = useState([]);

  const isBV = rechtsvorm === "bv";
  const remainingSteps = initialSteps.filter((id) => {
    // Scherm 31 komt terug zolang er een ongetypeerd bestand is (bijv. na "Terug" naar 20 nog een bestand geladen).
    if (doneIds.has(id) && !(id === 31 && pendingFileNames.length > 0)) return false;
    // release21V2 — een scherm alleen tonen als er ook echt een vraag op staat. Voorheen kwam scherm 31
    // leeg in beeld bij een zzp'er (holdingvraag staat open maar hoort alleen bij een BV) en scherm 32 bij
    // een openstaande privé-spaarvraag zonder geladen privérekening — alleen een knop "Doorgaan".
    if (id === 31 && sessionFiles.length === 0 && !needs.naam && !needs.branche && !(needs.vanPrive && Object.values(accountTypeByFile).includes("Prive")) && !needs.rechtsvorm && !(needs.holding && isBV)) return false;
    if (id === 37 && !leaseControle?.nodig) return false;
    if (id === 32 && !needs.andere && !needs.spaar && !(needs.spaarPrive && sessionFiles.some((f) => typedNow[f] === "Prive"))) return false;
    // Scherm 35 heeft niets te vragen als alleen KOR/verlegd/uren openstaan en het een BV is.
    const heeftJaren = (years || []).length > 0;
    if (id === 35 && !(needs.aov || (!isBV && (needs.kor || (needs.verlegd && !korAltijd) || (needs.uren && heeftJaren))))) return false;
    // Scherm 36: startersaftrek niet bij een BV; kwartalen niet bij KOR.
    if (id === 36 && !((needs.werkruimte && heeftJaren) || ((needs.starters || needs.overig) && !isBV && heeftJaren) || (needs.kwartalen && !korAltijd && kwartalenLijst.length > 0))) return false;
    return true;
  });

  useEffect(() => {
    if (remainingSteps.length === 0) onClose();
  }, [remainingSteps.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (remainingSteps.length === 0) return null;
  const currentStepId = remainingSteps[0];
  if (currentStepId === 36) kwartalenVast.current = true;
  const isLastStep = remainingSteps.length === 1;
  // release22V3 — voortgang over de schermen die echt getoond worden (afgerond of nog te doen), zodat
  // "Scherm X van N" niet verspringt doordat schermen zonder vragen achteraf wegvallen.
  const zichtbareStappen = initialSteps.filter((id) => doneIds.has(id) || remainingSteps.includes(id));

  const goNext = () => {
    setHistory((prev) => [...prev, currentStepId]);
    setDoneIds((prev) => new Set([...prev, currentStepId]));
  };
  const goBack = () => {
    if (history.length === 0) return;
    const vorige = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setDoneIds((prev) => { const next = new Set(prev); next.delete(vorige); return next; });
  };

  const allTypedNow = sessionFiles.every((f) => typedNow[f]);
  const props = {
    typedNow, zet, needs, isBV, goNext, years: years || [],
    sessionFiles, fileContinuity, onAccountTypeChoose, allTypedNow, pendingFileNames, ownAccountByFile, bestandInfo, onRekeningWijzig, accountTypeByFile, onPickFiles, onKoppelen,
    rechtsvorm, setRechtsvorm, heeftHolding, setHeeftHolding, korRegeling, setKorRegeling, korPeriode, setKorPeriode, korAltijd, btwVerlegd, setBtwVerlegd,
    eigenNamen, setEigenNamen,
    eigenRekeningenExtra, setEigenRekeningenExtra, zakelijkeSpaarRekening, setZakelijkeSpaarRekening,
    onAddBusinessKeywords, onAddBusinessExpenseKeywords, suggesties,
    autoWizardStatus, setAutoWizardStatus, onSeedAutoStatus,
    setVerwachteLease, setVerwachteLeaseOverig, setVerwachteLening, setHeeftVoorraad, setVerwachteAOV, onActivaBeantwoord, activaAantalBank,
    onSetIncomeBtwRateChoice, onSeedZelfstandigenaftrekStatus, onSeedZelfstandigenaftrekMap, zelfstandigenaftrekStatus,
    onSeedStartersaftrekStatus, onSeedWerkruimteStatus, onSetOverigInkomenBox1, kwartalenLijst, kwartaalStatus, setKwartaalStatusField,
  };

  return (
    // Onderin blijft ruimte vrij voor de "Ongedaan maken"-melding (UndoToast), zodat die niet over de
    // knoppen van de wizard heen valt. Inline stijl, omdat dit niet van de Tailwind-build mag afhangen.
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-3" style={{ paddingBottom: "calc(7.5rem + env(safe-area-inset-bottom, 0px))" }}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg flex flex-col" style={{ maxHeight: "calc(100dvh - 10.5rem - env(safe-area-inset-bottom, 0px))" }}>
        <div className="relative px-5 py-3 border-b border-slate-200 bg-teal-700 text-white shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-teal-50 hover:bg-white/15"
            title="Afbreken — al gegeven antwoorden blijven bewaard"
          >
            <X className="h-4 w-4" /> Afbreken
          </button>
          <p className="text-xs text-slate-300">Stap {zichtbareStappen.indexOf(currentStepId) + 1} van {zichtbareStappen.length}</p>
          <h2 className="text-sm font-semibold mt-0.5">{STEP_LABELS[currentStepId]}</h2>
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {zichtbareStappen.map((id) => (
              <span key={id} title={STEP_LABELS[id]} className={`h-1.5 flex-1 rounded-full ${id === currentStepId ? "bg-white" : doneIds.has(id) ? "bg-white/70" : "bg-white/20"}`} />
            ))}
          </div>
          <button type="button" onClick={() => setShowStepList((v) => !v)} className="mt-1.5 text-xs text-teal-100 hover:text-white underline decoration-dotted">
            {showStepList ? "Overzicht verbergen" : `Alle stappen (${remainingSteps.length} nog open)`}
          </button>
          {showStepList && (
            <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">
              {zichtbareStappen.map((id) => (
                <li key={id} className={`flex items-center gap-1 truncate ${id === currentStepId ? "font-semibold text-white" : doneIds.has(id) ? "text-teal-100" : "text-teal-200/70"}`}>
                  {doneIds.has(id) ? <Check className="h-3 w-3 shrink-0" /> : <span className="inline-block h-3 w-3 shrink-0 text-center leading-3">{id === currentStepId ? "›" : "·"}</span>}
                  <span className="truncate">{STEP_LABELS[id]}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {currentStepId === 20 && (
            <div className="space-y-3">
              <p className="text-sm font-medium text-slate-800">Nu al bankbestand(en) toevoegen?</p>
              <p className="text-sm text-slate-600">
                Afschriften van een Nederlandse bank, zakelijk en privé, per jaar of over meerdere jaren. Later laden kan ook altijd nog.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {["CSV", "XLS / XLSX", "MT940 (.sta / .940)", "CAMT.053 (.xml)"].map((f) => (
                  <span key={f} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">{f}</span>
                ))}
              </div>
              {importBezig && (
                <p className="flex items-center gap-2 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm text-teal-900">
                  <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" />
                  Bestanden worden ingelezen…
                </p>
              )}
              {!importBezig && importFout && (
                <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 space-y-2">
                  <p className="text-sm font-semibold text-rose-900">Niet alles kon worden ingelezen</p>
                  <p className="text-xs text-rose-900 whitespace-pre-line break-words">{importFout}</p>
                  {importHerladen && (
                    <button type="button" onClick={() => window.location.reload()} className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800">
                      App opnieuw laden
                    </button>
                  )}
                </div>
              )}
              <button
                type="button"
                disabled={importBezig}
                onClick={() => onPickFiles && onPickFiles()}
                className="w-full disabled:opacity-50 inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800"
              >
                <FileSpreadsheet className="h-4 w-4" /> {loadedFileNames.length > 0 ? "Nog een bestand kiezen" : "Ja, bestanden kiezen"}
              </button>
              {onKoppelen && (
                <button
                  type="button"
                  disabled={importBezig}
                  onClick={onKoppelen}
                  className="w-full disabled:opacity-50 rounded-lg border border-teal-700 px-4 py-3 text-sm font-semibold text-teal-800 hover:bg-teal-50"
                >
                  Of rechtstreeks koppelen met de bank (in ontwikkeling)
                </button>
              )}
              {loadedFileNames.length === 0 && (
                <button
                  type="button"
                  onClick={goNext}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Nee, ik laad ze later — eerst de vragen doorlopen
                </button>
              )}
              {loadedFileNames.length === 0 && (
                <p className="text-xs text-slate-500">
                  Zonder bestanden slaat de wizard de vragen per jaar over (zoals startersaftrek en urencriterium). Die komen vanzelf aan bod zodra er later bestanden worden geladen.
                </p>
              )}
              {loadedFileNames.length > 0 && (
                <ul className="rounded-lg border border-slate-200 divide-y divide-slate-100">
                  {loadedFileNames.map((n) => (
                    <li key={n} className="flex items-center gap-2 px-3 py-2 text-xs text-slate-700">
                      <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" /> <span className="truncate">{n}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-xs text-slate-500">
                <strong>Privacy:</strong> {PRIVACY_KORT}
              </p>
              <p className="text-xs text-slate-400">
                Tip: laad zowel de zakelijke als de privérekening, anders kan de app overboekingen tussen de rekeningen niet controleren.
              </p>
            </div>
          )}
          {currentStepId === 31 && <Scherm31 {...props} />}
          {currentStepId === 32 && <Scherm32 {...props} />}
          {currentStepId === 33 && <Scherm33 {...props} />}
          {currentStepId === 34 && <Scherm34 {...props} />}
          {currentStepId === 35 && <Scherm35 {...props} />}
          {currentStepId === 36 && <Scherm36 {...props} />}
          {currentStepId === 37 && leaseControle && <LeaseControleScherm controle={leaseControle} goNext={goNext} />}
          {currentStepId === 4 && (
            <div className="space-y-3">
              {dossierProfiel && dossierProfiel.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <p className="text-sm font-semibold text-slate-800 mb-0.5">Dossierprofiel — klopt dit?</p>
                  <p className="text-xs text-slate-500 mb-2">Controleer kort of dit klopt. Aanpassen kan later altijd bij Instellingen.</p>
                  <DossierProfielLijst blokken={dossierProfiel} />
                </div>
              )}
              <p className="text-sm text-slate-700 font-medium">
                Niet vergeten: sla het dossier op, anders gaan de correcties en aanpassingen verloren.
              </p>
              <p className="text-sm text-slate-600">
                Instellingen en correcties worden automatisch bewaard op dit apparaat (in de browser). Ze gaan verloren als de browsergegevens of websitegegevens worden gewist (in veel browsers is dat dezelfde knop als de surfgeschiedenis).
              </p>
              <p className="text-sm text-slate-600">
                Een <strong>dossier opslaan</strong> maakt een apart bestand, los van de browser: veilig bij een cache-wis, een nieuw apparaat of delen met een boekhouder. Sla na elke sessie op.
              </p>
              {onSaveProject && (
                <button
                  onClick={onSaveProject}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
                >
                  Dossier nu opslaan
                </button>
              )}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 shrink-0 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            {history.length > 0 && (
              <button onClick={goBack} className="inline-flex items-center gap-0.5 text-xs text-slate-400 hover:text-slate-600">
                <ChevronLeft className="h-3.5 w-3.5" /> Terug
              </button>
            )}
            {currentStepId === 20 ? (
              <span />
            ) : currentStepId !== 4 ? (
              <button
                onClick={() => {
                  if (currentStepId === 33 && opdrachtgeversGevraagd === null) {
                    onAddBusinessKeywords ? onAddBusinessKeywords([]) : null;
                  }
                  goNext();
                }}
                className="text-xs text-slate-400 hover:text-slate-600"
              >
                Later invullen
              </button>
            ) : (
              <span />
            )}
          </div>
          {/* Schermen 31 t/m 36 hebben een eigen "Doorgaan"-knop die de antwoorden eerst vastlegt;
              een tweede, niets-opslaande knop hier zou dat stilletjes negeren. */}
          {(currentStepId === 4 || (currentStepId === 20 && loadedFileNames.length > 0)) && (
            <button
              onClick={goNext}
              className={KNOP_PRIMAIR_GROOT}
            >
              {isLastStep ? "Klaar" : "Doorgaan"} <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Hulpcomponenten
// ---------------------------------------------------------------------------------------------

function Sectie({ titel, children, uitleg, vraag }) {
  return (
    <div data-vraag={vraag} className="rounded-lg border border-slate-200 p-3 space-y-2">
      <p className="text-sm font-medium text-slate-700">{titel}</p>
      {uitleg && <p className="text-xs text-slate-400">{uitleg}</p>}
      {children}
    </div>
  );
}

// V3R7 — bij een grijze "Doorgaan": welke vraag is nog open? Een tik op de knop scrolt erheen en geeft de vraag een oranje rand.
function naarOpenVraag(open) {
  const el = open?.[0] && document.querySelector(`[data-vraag="${open[0].id}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("ring-2", "ring-orange-400", "ring-offset-2");
  setTimeout(() => el.classList.remove("ring-2", "ring-orange-400", "ring-offset-2"), 4000);
}
function NogOpen({ open }) {
  if (!open?.length) return null;
  return (
    <span data-testid="nog-open" className="ml-3 text-sm text-amber-800">
      Nog {open.length} {open.length === 1 ? "vraag" : "vragen"} open: <strong>{open.map((o) => o.label).join(", ")}</strong>. Tik op Doorgaan om ernaartoe te gaan.
    </span>
  );
}

// Ja/Nee-keuze (+ optioneel extra opties) met uitklapbare inhoud bij "Ja".
function JaNee({ value, onChange, opties, children }) {
  const lijst = opties || [{ k: true, l: "Ja" }, { k: false, l: "Nee" }];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {lijst.map((o) => (
          <button key={String(o.k)} type="button" onClick={() => onChange(o.k)} className={`${KNOP} ${value === o.k ? KNOP_AAN : KNOP_UIT}`}>
            {o.l}
          </button>
        ))}
      </div>
      {value === true && children}
    </div>
  );
}

// Lijst met namen (typen of uit suggesties kiezen).
function NaamLijst({ lijst, onChange, placeholder, max, suggesties = [], dubbelToegestaan = false }) {
  const [huidig, setHuidig] = useState("");
  const vol = max != null && lijst.length >= max;
  const voeg = (naam) => {
    const n = (naam || "").trim();
    if (!n || vol || (!dubbelToegestaan && lijst.some((x) => x.toLowerCase() === n.toLowerCase()))) return;
    onChange([...lijst, n]);
  };
  const open = suggesties.filter((s) => !lijst.some((x) => x.toLowerCase() === s.naam.toLowerCase()));
  return (
    <div className="space-y-2">
      {lijst.length > 0 && (
        <ul className={`space-y-1 ${lijst.length > 4 ? "max-h-44 overflow-y-auto pr-1" : ""}`}>
          {lijst.map((naam, i) => (
            <li key={i} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-sm">
              <span className="truncate">{naam}</span>
              <button type="button" onClick={() => onChange(lijst.filter((_, j) => j !== i))} className="shrink-0 text-xs text-slate-400 hover:text-slate-700">Verwijderen</button>
            </li>
          ))}
        </ul>
      )}
      {!vol && (
        <div className="flex gap-2">
          <input
            type="text"
            value={huidig}
            onChange={(e) => setHuidig(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); voeg(huidig); setHuidig(""); } }}
            onBlur={() => { if (huidig.trim()) { voeg(huidig); setHuidig(""); } }}
            placeholder={placeholder}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <button type="button" onClick={() => { voeg(huidig); setHuidig(""); }} className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap">
            + Toevoegen
          </button>
        </div>
      )}
      {open.length > 0 && !vol && (
        <div className="space-y-1">
          <p className="text-xs text-slate-400">Gevonden in de bankdata — klik om toe te voegen:</p>
          <div className="flex flex-wrap gap-1.5">
            {open.map((s) => (
              <button key={s.naam} type="button" onClick={() => voeg(s.naam)} className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs text-teal-800 hover:bg-teal-100">
                + {s.naam} <span className="text-teal-600">({s.count}×)</span>
              </button>
            ))}
            {open.length > 1 && (
              <button type="button" onClick={() => onChange([...lijst, ...open.map((s) => s.naam)].slice(0, max ?? 99))} className="rounded-full border border-slate-300 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-50">
                Alles overnemen
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Zet bij "Ja" automatisch de gevonden suggesties in een nog lege lijst.
function jaMetSuggesties(huidigeLijst, suggestieLijst, max) {
  if (huidigeLijst && huidigeLijst.length > 0) return huidigeLijst;
  return (suggestieLijst || []).slice(0, max ?? 3).map((s) => s.naam);
}

// release30V2 — bestanden van dezelfde rekening samen: één keer zakelijk/privé kiezen per rekening,
// met het gevonden rekeningnummer ter bevestiging (en invullen/wijzigen als het niet gevonden is of niet klopt).
const IBAN_RE = /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/;
const ibanOpmaak = (x) => String(x || "").replace(/\s/g, "").toUpperCase().replace(/(.{4})(?=.)/g, "$1 ");
function groepeerPerRekening(files, ownAccountByFile) {
  const groepen = new Map();
  for (const f of files) {
    const iban = ownAccountByFile[f] || null;
    const key = iban ? `iban:${iban}` : `bestand:${f}`;
    if (!groepen.has(key)) groepen.set(key, { key, iban, files: [] });
    groepen.get(key).files.push(f);
  }
  return [...groepen.values()];
}
const jaarVan = (d) => (d ? new Date(d).getFullYear() : null);
function RekeningGroep({ g, typedNow, zet, onAccountTypeChoose, fileContinuity, bestandInfo, onRekeningWijzig }) {
  const [bewerk, setBewerk] = useState(!g.iban);
  const [invoer, setInvoer] = useState(g.iban || "");
  const typen = [...new Set(g.files.map((f) => typedNow[f]).filter(Boolean))];
  const gekozen = typen.length === 1 && g.files.every((f) => typedNow[f]) ? typen[0] : null;
  const kies = (type) => { for (const f of g.files) onAccountTypeChoose(f, type); zet(Object.fromEntries(g.files.map((f) => [f, type]))); };
  const vans = g.files.map((f) => jaarVan(bestandInfo[f]?.van)).filter(Boolean);
  const tots = g.files.map((f) => jaarVan(bestandInfo[f]?.tot)).filter(Boolean);
  const periode = vans.length ? (Math.min(...vans) === Math.max(...tots) ? `${Math.min(...vans)}` : `${Math.min(...vans)}–${Math.max(...tots)}`) : "";
  const bank = g.iban && g.iban.length >= 8 ? g.iban.slice(4, 8) : "";
  const schoon = invoer.replace(/\s/g, "").toUpperCase();
  const geldig = IBAN_RE.test(schoon);
  const waarschuwingen = fileContinuity.filter((c) => !c.ok && (g.files.includes(c.fileA) || g.files.includes(c.fileB)));
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 p-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <FileSpreadsheet className="h-4 w-4 text-slate-400 shrink-0" />
        <div className="flex-1 min-w-[10rem]">
          {g.iban && !bewerk ? (
            <p className="text-sm font-semibold font-mono text-slate-800">{ibanOpmaak(g.iban)}</p>
          ) : (
            <p className="text-sm font-medium text-amber-800">{g.iban ? "Rekeningnummer wijzigen" : "Rekeningnummer niet gevonden"}</p>
          )}
          <p className="text-xs text-slate-500">
            {bank ? `${bank} · ` : ""}{g.files.length === 1 ? <span className="break-all">{g.files[0]}</span> : `${g.files.length} bestanden`}{periode ? ` · ${periode}` : ""}
            {g.iban && !bewerk && onRekeningWijzig && <> · <button type="button" onClick={() => setBewerk(true)} className="underline decoration-dotted">wijzigen</button></>}
          </p>
        </div>
        <button type="button" onClick={() => kies("Zakelijk")}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${gekozen === "Zakelijk" ? "border-emerald-500 bg-emerald-600 text-white" : "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"}`}>
          <Building2 className="h-3.5 w-3.5" /> Zakelijk
        </button>
        <button type="button" onClick={() => kies("Prive")}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${gekozen === "Prive" ? "border-slate-600 bg-slate-700 text-white" : "border-slate-300 bg-slate-50 text-slate-600 hover:bg-slate-100"}`}>
          <Home className="h-3.5 w-3.5" /> Privé
        </button>
      </div>
      {bewerk && onRekeningWijzig && (
        <div className="flex flex-wrap items-center gap-2 pl-6">
          <input value={invoer} onChange={(e) => setInvoer(e.target.value)} placeholder="IBAN, bijv. NL12 ABNA 0123 4567 89"
            className="flex-1 min-w-[12rem] rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-mono" />
          <button type="button" disabled={!geldig} onClick={() => { onRekeningWijzig(g.files, schoon); setBewerk(false); }}
            className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-40">Opslaan</button>
          {g.iban && <button type="button" onClick={() => { setInvoer(g.iban); setBewerk(false); }} className="text-xs text-slate-500 underline">Annuleren</button>}
          {!g.iban && <p className="w-full text-xs text-slate-500">Niet verplicht. Zonder rekeningnummer herkent de app overboekingen tussen eigen rekeningen minder goed.</p>}
        </div>
      )}
      {gekozen && waarschuwingen.map((c) => (
        <div key={`${c.fileA}|${c.fileB}`} className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-xs text-amber-800">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>Saldo sluit niet aan tussen <strong>{c.fileA}</strong> en <strong>{c.fileB}</strong>: verschil {eur(c.diff)}{Math.abs(c.diff) < 100 ? " (meestal afronding)" : " — mogelijk ontbreekt een periode"}.</span>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Scherm 31 — rekeningen en rekeninghouder
// ---------------------------------------------------------------------------------------------
function Scherm31({
  typedNow, zet, needs, goNext, sessionFiles, fileContinuity, onAccountTypeChoose, allTypedNow, ownAccountByFile = {}, bestandInfo = {}, onRekeningWijzig,
  rechtsvorm, setRechtsvorm, heeftHolding, setHeeftHolding, setKorRegeling, setBtwVerlegd, eigenNamen, setEigenNamen,
  accountTypeByFile = {}, onPickFiles, onKoppelen, suggesties = {},
}) {
  // release31V4 — dekken de zakelijke en de privébestanden dezelfde periode? Zo niet: melden welke maanden
  // maar één kant hebben (daar kan de controle zakelijk ↔ privé niets koppelen).
  const types = { ...accountTypeByFile };
  for (const f of sessionFiles) if (typedNow[f] === "Zakelijk" || typedNow[f] === "Prive") types[f] = typedNow[f];
  const pps = periodesPerSoort(bestandInfo, types);
  const periode = gezamenlijkePeriode(pps.Zakelijk, pps.Prive);
  const toonRechtsvorm = needs.rechtsvorm;
  const toonHolding = needs.holding && rechtsvorm === "bv";
  const open = [
    ...(sessionFiles.length === 0 || allTypedNow ? [] : [{ id: "rekeningen", label: "zakelijk of privé per rekening" }]),
    ...(!toonRechtsvorm || rechtsvorm != null ? [] : [{ id: "rechtsvorm", label: "eenmanszaak of BV" }]),
    ...(!toonHolding || heeftHolding != null ? [] : [{ id: "holding", label: "holding" }]),
  ];
  const klaar = open.length === 0;
  const naamO = typedNow.eigenNaamOndernemer ?? eigenNamen?.ondernemer ?? "";
  const naamP = typedNow.eigenNaamPartner ?? eigenNamen?.partner ?? "";
  const naamB = typedNow.eigenNaamBedrijf ?? eigenNamen?.bedrijf ?? "";
  const branche = typedNow.branche ?? eigenNamen?.branche ?? null;
  const vanPrive = typedNow.zakelijkVanPrive ?? eigenNamen?.zakelijkVanPrive ?? null;
  const toonVanPrive = needs.vanPrive && Object.values(types).includes("Prive");
  return (
    <div className="space-y-4">
      {sessionFiles.length > 0 && (
        <Sectie vraag="rekeningen" titel="Is dit een zakelijke rekening of een privérekening?" uitleg="Per rekening één keer kiezen. Het rekeningnummer is uit het bestand gehaald; klopt het niet, pas het dan aan.">
          {groepeerPerRekening(sessionFiles, ownAccountByFile).map((g) => (
            <RekeningGroep key={g.key} g={g} typedNow={typedNow} zet={zet} onAccountTypeChoose={onAccountTypeChoose}
              fileContinuity={fileContinuity} bestandInfo={bestandInfo} onRekeningWijzig={onRekeningWijzig} />
          ))}
          {periode && periode.eenzijdig.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 space-y-1.5">
              <p>
                <strong>Zakelijk:</strong> {maandTekst(pps.Zakelijk.van)} – {maandTekst(pps.Zakelijk.tot)} · <strong>Privé:</strong> {maandTekst(pps.Prive.van)} – {maandTekst(pps.Prive.tot)}.
              </p>
              <p>
                {periode.eenzijdig.map((e) => `${e.tekst} alleen ${e.alleen}`).join("; ")}: in die maanden kan de app overboekingen tussen beide rekeningen niet controleren. De indeling in categorieën werkt gewoon. Zijn de afschriften van die maanden er? Laad ze dan ook.
              </p>
              {onPickFiles && (
                <button type="button" onClick={onPickFiles} className="rounded-lg border border-amber-400 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100">Bestand toevoegen</button>
              )}
              {onKoppelen && (
                <button type="button" onClick={onKoppelen} className="ml-2 rounded-lg border border-amber-400 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100">Rechtstreeks koppelen</button>
              )}
            </div>
          )}
        </Sectie>
      )}

      {needs.naam && (
        <Sectie titel="Naam ondernemer, fiscale partner en bedrijf" uitleg="Zo herkent de app overboekingen naar/van de ondernemer zelf en tussen eigen rekeningen. Optioneel.">
          <input
            type="text"
            value={naamO}
            onChange={(e) => zet({ eigenNaamOndernemer: e.target.value })}
            placeholder="Naam rekeninghouder"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            value={naamP}
            onChange={(e) => zet({ eigenNaamPartner: e.target.value })}
            placeholder="Naam fiscaal partner (optioneel)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {/* huishoudboekje-V7R2 — personen aan wie vaak geld gaat: is één van hen de fiscale partner? */}
          {!naamP.trim() && (() => {
            const eigen = naamO.toLowerCase().replace(/[^a-zà-ÿ ]/g, " ").trim();
            const lijst = (suggesties.partner || []).filter((s) => s.naam.toLowerCase().replace(/[^a-zà-ÿ ]/g, " ").trim() !== eigen);
            if (!lijst.length) return null;
            return (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600" data-testid="partner-suggestie">
                <span>Vaak geld naar of van: is één van hen je fiscale partner?</span>
                {lijst.map((s) => (
                  <button key={s.naam} type="button" onClick={() => zet({ eigenNaamPartner: s.naam })}
                    className="rounded-full border border-teal-300 bg-teal-50 px-2.5 py-0.5 font-medium text-teal-800 hover:bg-teal-100">
                    {s.naam} · {s.count}x
                  </button>
                ))}
              </div>
            );
          })()}
          {/* beide-V8R7 — bedrijfsnaam: extra herkenningspunt voor eigen rekeningen (wens Boska 27-10). */}
          <input
            type="text"
            value={naamB}
            onChange={(e) => zet({ eigenNaamBedrijf: e.target.value })}
            placeholder="Bedrijfsnaam / handelsnaam (optioneel)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </Sectie>
      )}

      {needs.branche && (
        <Sectie titel="Wat voor bedrijf is het?" uitleg="Zo herkent de app beter wat zakelijk is. Bijvoorbeeld: bij horeca zijn inkopen bij de groothandel en grotere bedragen bij slager, toko of markt zakelijke inkoop. Later aanpasbaar bij Rekeninghouder.">
          <div className="flex flex-wrap gap-2">
            {BRANCHES.map((b) => (
              <button key={b.key} type="button" onClick={() => zet({ branche: b.key })} className={`${KNOP} ${branche === b.key ? KNOP_AAN : KNOP_UIT}`}>
                {b.label}
              </button>
            ))}
          </div>
        </Sectie>
      )}

      {toonVanPrive && (
        <Sectie titel="Betaal je ook zakelijke rekeningen vanaf je privérekening?" uitleg="Bijvoorbeeld facturen van leveranciers, verhuur of materiaal. Bij ja worden onbekende betalingen met een factuurnummer of aan een bedrijf vanaf de privérekening een voorstel &quot;Zakelijke inkoop&quot; om na te kijken. Later aanpasbaar bij Rekeninghouder.">
          <div className="flex gap-2">
            <button type="button" onClick={() => zet({ zakelijkVanPrive: true })} className={`${KNOP} ${vanPrive === true ? KNOP_AAN : KNOP_UIT}`}>Ja, regelmatig</button>
            <button type="button" onClick={() => zet({ zakelijkVanPrive: false })} className={`${KNOP} ${vanPrive === false ? KNOP_AAN : KNOP_UIT}`}>Nee, (bijna) nooit</button>
          </div>
        </Sectie>
      )}

      {toonRechtsvorm && (
        <Sectie vraag="rechtsvorm" titel="Eenmanszaak/zzp of BV?" uitleg="Bepaalt de berekening: IB en Zvw (eenmanszaak) of Vpb (BV). Later aanpasbaar.">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                // Terug van BV naar zzp: KOR/BTW-verlegd stonden bij BV stilzwijgend op "nee" — dat is geen
                // echt antwoord voor de zzp-situatie, dus die gelden weer als onbeantwoord.
                if (rechtsvorm === "bv") { setKorRegeling(null); setBtwVerlegd(null); }
                setRechtsvorm("zzp");
              }}
              className={`${KNOP} ${rechtsvorm === "zzp" ? KNOP_AAN : KNOP_UIT}`}
            >
              Eenmanszaak/zzp
            </button>
            <button
              type="button"
              onClick={() => {
                setRechtsvorm("bv");
                // Een BV kent geen KOR en geen BTW-verlegd-regeling: ook de waarden zelf op "false".
                setKorRegeling(false);
                setBtwVerlegd(false);
              }}
              className={`${KNOP} ${rechtsvorm === "bv" ? KNOP_AAN : KNOP_UIT}`}
            >
              BV
            </button>
          </div>
          {toonHolding && (
            <div data-vraag="holding" className="pt-2 space-y-1.5 rounded-lg">
              <p className="text-xs text-slate-600">Staat er een holding boven deze BV?</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setHeeftHolding(true)} className={`${KNOP} ${heeftHolding === true ? KNOP_AAN : KNOP_UIT}`}>Ja, holding + werkmaatschappij</button>
                <button type="button" onClick={() => setHeeftHolding(false)} className={`${KNOP} ${heeftHolding === false ? KNOP_AAN : KNOP_UIT}`}>Nee, alleen deze BV</button>
              </div>
            </div>
          )}
        </Sectie>
      )}

      <button
        type="button"
        aria-disabled={!klaar}
        onClick={() => {
          if (!klaar) { naarOpenVraag(open); return; }
          if (needs.naam || (needs.branche && branche) || (toonVanPrive && typeof vanPrive === "boolean")) {
            const basis = needs.naam ? { ...(eigenNamen || {}), ondernemer: naamO.trim() || null, partner: naamP.trim() || null, bedrijf: naamB.trim() || null } : { ...(eigenNamen || {}) };
            const metBranche = branche ? { ...basis, branche } : basis;
            setEigenNamen(typeof vanPrive === "boolean" ? { ...metBranche, zakelijkVanPrive: vanPrive } : metBranche);
          }
          goNext();
        }}
        className={klaar ? PRIMAIR : `${PRIMAIR.replace("hover:bg-teal-800", "")} opacity-40`}
      >
        Doorgaan
      </button>
      <NogOpen open={open} />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Scherm 32 — andere rekeningen (niet geladen) + spaarrekeningen
// ---------------------------------------------------------------------------------------------
const REKENING_SOORTEN = [
  { k: "Zakelijk", spaar: false, l: "Zakelijke rekening" },
  { k: "Prive", spaar: false, l: "Privérekening" },
  { k: "Zakelijk", spaar: true, l: "Zakelijke spaarrekening" },
  { k: "Prive", spaar: true, l: "Privé-spaarrekening" },
];
const soortLabel = (r) => REKENING_SOORTEN.find((s) => s.k === r.accountType && !!s.spaar === !!r.soort)?.l || (r.accountType === "Zakelijk" ? "Zakelijk" : "Privé");

function Scherm32({ typedNow, zet, needs, goNext, sessionFiles, eigenRekeningenExtra, setEigenRekeningenExtra, zakelijkeSpaarRekening, setZakelijkeSpaarRekening }) {
  // De privé-spaarvraag is alleen zinvol als er een privérekening is geladen.
  const priveGeladen = sessionFiles.some((f) => typedNow[f] === "Prive");
  const toonPriveSpaar = needs.spaarPrive && priveGeladen;
  const priveGekoppeld = typedNow.priveSpaarGekoppeld ?? (zakelijkeSpaarRekening?.priveStatus === "ja" ? true : zakelijkeSpaarRekening?.priveStatus === "nee" ? false : null);
  const priveSpaarNaam = typedNow.priveSpaarNaam ?? zakelijkeSpaarRekening?.priveNaam ?? "";
  const lijst = typedNow.eigenRekeningenLijst ?? eigenRekeningenExtra ?? [];
  const spaarGekoppeld = typedNow.spaarGekoppeld ?? (zakelijkeSpaarRekening?.status === "ja" ? true : zakelijkeSpaarRekening?.status === "nee" ? false : null);
  const spaarNaam = typedNow.zakelijkeSpaarNaam ?? zakelijkeSpaarRekening?.naam ?? "";
  const maakEntry = () => {
    if (!typedNow.eigenRekeningIban?.trim() && typedNow.eigenRekeningSoort == null) return null;
    const s = REKENING_SOORTEN[typedNow.eigenRekeningSoort ?? 1];
    return { iban: typedNow.eigenRekeningIban?.trim() || null, accountType: s.k, ...(s.spaar ? { soort: "spaar" } : {}) };
  };
  return (
    <div className="space-y-4">
      {needs.andere && (
        <Sectie
          titel="Andere eigen rekeningen die niet worden geladen?"
          uitleg="Met het rekeningnummer herkent de app overboekingen daarheen als eigen geld (privé-opname of interne overboeking). Geef ook spaarrekeningen die niet worden geladen hier op, met het nummer of de naam zoals die in de omschrijving van de bank staat (bijv. L12345678 of Zakelijke Oranje Spaarrekening). Het nummer is het zekerst."
        >
          {lijst.length > 0 && (
            <ul className="space-y-1">
              {lijst.map((r, i) => (
                <li key={i} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-1.5 text-sm">
                  <span className="truncate">{r.iban || "(geen rekeningnummer)"} — {soortLabel(r)}</span>
                  <button type="button" onClick={() => zet({ eigenRekeningenLijst: lijst.filter((_, j) => j !== i) })} className="shrink-0 text-xs text-slate-400 hover:text-slate-700">Verwijderen</button>
                </li>
              ))}
            </ul>
          )}
          <input
            type="text"
            value={typedNow.eigenRekeningIban ?? ""}
            onChange={(e) => zet({ eigenRekeningIban: e.target.value })}
            placeholder="Rekeningnummer, of de naam zoals in de omschrijving"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2">
            {REKENING_SOORTEN.map((s, idx) => (
              <button key={s.l} type="button" onClick={() => zet({ eigenRekeningSoort: idx })} className={`${KNOP} ${typedNow.eigenRekeningSoort === idx ? KNOP_AAN : KNOP_UIT}`}>{s.l}</button>
            ))}
            <button
              type="button"
              onClick={() => {
                const e = maakEntry();
                if (!e) return;
                zet({ eigenRekeningenLijst: [...lijst, e], eigenRekeningIban: "", eigenRekeningSoort: null });
              }}
              className={KNOP_SECUNDAIR_KLEIN}
            >
              + Toevoegen
            </button>
          </div>
          <p className="text-xs text-slate-400">Meerdere rekeningen? Klik na elke rekening op <strong>"+ Toevoegen"</strong>.</p>
        </Sectie>
      )}

      {needs.spaar && (
        <Sectie
          titel="Zakelijke spaarrekening gekoppeld aan de zakelijke rekening?"
          uitleg="Meestal een pakketkeuze bij dezelfde bank: die overboekingen staan dan gewoon tussen de transacties van de zakelijke rekening."
        >
          <JaNee value={spaarGekoppeld === null ? null : spaarGekoppeld} onChange={(v) => zet({ spaarGekoppeld: v })}>
            <input
              type="text"
              value={spaarNaam}
              onChange={(e) => zet({ zakelijkeSpaarNaam: e.target.value })}
              placeholder="Naam zoals in de bankexport (bijv. Zakelijke Oranje Spaarrekening) — optioneel"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </JaNee>
        </Sectie>
      )}

      {toonPriveSpaar && (
        <Sectie
          titel="Privé-spaarrekening gekoppeld aan de privérekening?"
          uitleg="Een spaarrekening die bij de privérekening hoort (bijv. een Oranje Spaarrekening): overboekingen daarheen zijn geen uitgave maar interne overboekingen."
        >
          <JaNee value={priveGekoppeld === null ? null : priveGekoppeld} onChange={(v) => zet({ priveSpaarGekoppeld: v })}>
            <input
              type="text"
              value={priveSpaarNaam}
              onChange={(e) => zet({ priveSpaarNaam: e.target.value })}
              placeholder="Naam zoals in de bankexport (bijv. Oranje Spaarrekening) — optioneel"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </JaNee>
        </Sectie>
      )}

      <p className="text-xs text-slate-400">Niet verplicht — later invullen of aanvullen kan ook.</p>
      <button
        type="button"
        onClick={() => {
          if (needs.andere) {
            let l = lijst;
            const e = maakEntry();
            if (e) l = [...lijst, e];
            setEigenRekeningenExtra(l);
          }
          if (needs.spaar || toonPriveSpaar) {
            const vorig = zakelijkeSpaarRekening || {};
            const zak = needs.spaar
              ? (spaarGekoppeld === true ? { status: "ja", naam: spaarNaam.trim() || null } : { status: "nee", naam: null })
              : { status: vorig.status ?? "nee", naam: vorig.naam ?? null };
            const prive = toonPriveSpaar
              ? (priveGekoppeld === true ? { priveStatus: "ja", priveNaam: priveSpaarNaam.trim() || null } : { priveStatus: "nee", priveNaam: null })
              : { priveStatus: vorig.priveStatus, priveNaam: vorig.priveNaam };
            setZakelijkeSpaarRekening({ ...zak, ...prive });
          }
          goNext();
        }}
        className={PRIMAIR}
      >
        Doorgaan
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Scherm 33 — klanten en leveranciers
// ---------------------------------------------------------------------------------------------
function Scherm33({ typedNow, zet, goNext, onAddBusinessKeywords, onAddBusinessExpenseKeywords, suggesties }) {
  const klanten = typedNow.opdrachtgeversLijst || [];
  const lev = typedNow.leveranciersLijst || [];
  return (
    <div className="space-y-4">
      <Sectie
        titel="Grootste of vaste opdrachtgevers (max. 10)"
        uitleg="Zo herkent de app binnenkomende betalingen van deze klanten meteen als omzet, in plaats van dat dat achteraf per klant bevestigd moet worden."
      >
        <NaamLijst lijst={klanten} onChange={(l) => zet({ opdrachtgeversLijst: l })} placeholder="Naam opdrachtgever" max={10} suggesties={suggesties.opdrachtgevers || []} />
      </Sectie>
      <Sectie titel="Grootste of vaste leveranciers (max. 10, optioneel)" uitleg="Zelfde idee, maar dan voor vaste zakelijke uitgaven.">
        <NaamLijst lijst={lev} onChange={(l) => zet({ leveranciersLijst: l })} placeholder="Naam leverancier" max={10} suggesties={suggesties.leveranciers || []} />
      </Sectie>
      <p className="text-xs text-slate-400">Niet verplicht — later aanvullen kan ook.</p>
      <button
        type="button"
        onClick={() => {
          onAddBusinessKeywords(klanten);
          onAddBusinessExpenseKeywords(lev);
          goNext();
        }}
        className={PRIMAIR}
      >
        Doorgaan
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Scherm 34 — auto, lease en lening
// ---------------------------------------------------------------------------------------------
function Scherm34({
  typedNow, zet, needs, goNext, years,
  autoWizardStatus, setAutoWizardStatus, onSeedAutoStatus,
  setVerwachteLease, setVerwachteLeaseOverig, setVerwachteLening, setHeeftVoorraad, suggesties, onActivaBeantwoord, activaAantalBank = 0,
}) {
  const t = typedNow;
  const autoKeuze = t.autoKeuze ?? null;
  // Is er per definitie geen auto van de zaak (nee / privéauto)? Dan vervalt de leaseauto-vraag.
  const autoNu = autoKeuze ?? autoWizardStatus?.status ?? null;
  const geenZaakAuto = autoNu === "geen" || autoNu === "prive";
  const toonLeaseAuto = needs.lease && !geenZaakAuto;
  const toonAuto = needs.auto;
  const leaseAutoJa = t.leaseAutoJa ?? null;
  const open = [
    ...(!toonAuto || (autoKeuze != null && (autoKeuze !== "zaak" || t.autoSoort)) ? [] : [{ id: "auto", label: "auto" }]),
    ...((!toonLeaseAuto || leaseAutoJa != null) && (!toonLeaseAuto || !leaseAutoJa || contractenVan(t.leaseLijst || [], t.leaseContracten ?? null) !== null) ? [] : [{ id: "leaseauto", label: "leaseauto" }]),
    ...((!needs.leaseOverig || t.leaseOverigJa != null) && (!needs.leaseOverig || !t.leaseOverigJa || contractenVan(t.leaseOverigLijst || [], t.leaseOverigContracten ?? null) !== null) ? [] : [{ id: "leaseoverig", label: "andere lease" }]),
    ...(!needs.lening || t.leningJa != null ? [] : [{ id: "lening", label: "lening" }]),
    ...(!needs.voorraad || t.voorraadJa != null ? [] : [{ id: "voorraad", label: "voorraad" }]),
    ...(!needs.activa || t.activaJa != null ? [] : [{ id: "activa", label: "bedrijfsmiddelen" }]),
  ];
  const klaar = open.length === 0;
  const alleNee = () => {
    const patch = {};
    if (toonLeaseAuto) { patch.leaseAutoJa = false; patch.leaseLijst = []; patch.leaseContracten = null; }
    if (needs.leaseOverig) { patch.leaseOverigJa = false; patch.leaseOverigSoort = "geen"; patch.leaseOverigLijst = []; patch.leaseOverigContracten = null; }
    if (needs.lening) { patch.leningJa = false; patch.leningLijst = []; }
    if (needs.voorraad) patch.voorraadJa = false;
    if (needs.activa) { patch.activaJa = false; patch.activaLijst = []; }
    if (toonAuto) { patch.autoKeuze = "geen"; patch.autoSoort = null; }
    zet(patch);
  };
  return (
    <div className="space-y-4">
      {toonAuto && (
        <Sectie vraag="auto" titel="Heeft de zaak een auto?" uitleg="Bepaalt welk fiscaal model voor autokosten geldt: bijtelling bij een auto op de zaak, kilometervergoeding bij een privéauto. Per jaar nog te corrigeren in Persoonlijke aannames.">
          <div className="flex flex-wrap gap-2">
            {[
              { key: "geen", label: "Nee" },
              { key: "zaak", label: "Auto op de zaak" },
              { key: "prive", label: "Privéauto zakelijk gebruikt" },
            ].map((o) => (
              <button
                key={o.key}
                type="button"
                onClick={() => zet({ autoKeuze: o.key, autoSoort: o.key === "zaak" ? t.autoSoort : null })}
                className={`${KNOP} ${autoKeuze === o.key ? KNOP_AAN : KNOP_UIT}`}
              >
                {o.label}
              </button>
            ))}
          </div>
          {autoKeuze === "zaak" && (
            <div className="pt-1 space-y-1.5">
              <p className="text-xs text-slate-600">Gekocht, operationele lease of financiële lease?</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: "koop", label: "Gekocht (eigendom)" },
                  { key: "operational", label: "Operationele lease" },
                  { key: "financial", label: "Financiële lease" },
                ].map((o) => (
                  <button
                    key={o.key}
                    type="button"
                    onClick={() => {
                      const patch = { autoSoort: o.key };
                      // Financiële lease → de leaseauto-vraag hieronder staat meteen op "Ja".
                      if (o.key === "financial" && t.leaseAutoJa == null) {
                        patch.leaseAutoJa = true;
                        patch.leaseLijst = jaMetSuggesties(t.leaseLijst, suggesties.leaseAuto); patch.leaseContracten = null;
                      }
                      zet(patch);
                    }}
                    className={`${KNOP} ${t.autoSoort === o.key ? KNOP_AAN : KNOP_UIT}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              {t.autoSoort === "koop" && (
                <p className="text-xs text-slate-400">Een gekochte auto is een bedrijfsmiddel — geef 'm zo op in het Activa-paneel verderop (voor afschrijving en mogelijke KIA).</p>
              )}
            </div>
          )}
        </Sectie>
      )}

      {toonLeaseAuto && (
        <Sectie vraag="leaseauto"
          titel="Is er een leaseauto (financieel) in dit bedrijf?"
          uitleg={t.autoSoort === "financial" ? "De auto is financiële lease — vul de leasemaatschappij in. Meerdere auto's of contracten? Voeg de namen toe zoals ze in de bank staan; daarna volgt welke bij hetzelfde contract horen." : "Meerdere auto's of contracten (ook bij dezelfde maatschappij)? Voeg de naam voor elk contract toe."}
        >
          <JaNee
            value={leaseAutoJa}
            onChange={(v) => zet({ leaseAutoJa: v, leaseLijst: v ? jaMetSuggesties(t.leaseLijst, suggesties.leaseAuto) : [], leaseContracten: null })}
          >
            <NaamLijst lijst={t.leaseLijst || []} onChange={(l) => zet({ leaseLijst: l, leaseContracten: syncContracten(t.leaseContracten, l) })} placeholder="Naam leasemaatschappij (bijv. Hiltermann Lease)" suggesties={suggesties.leaseAuto || []} />
            <LeaseContractenVraag namen={t.leaseLijst || []} contracten={t.leaseContracten ?? null} onChange={(c) => zet({ leaseContracten: c })} soortTekst="auto" />
          </JaNee>
        </Sectie>
      )}

      {needs.leaseOverig && (
        <Sectie vraag="leaseoverig" titel="Zijn er machines of andere bedrijfsmiddelen (geen auto) in lease?" uitleg="Zelfde vraag als bij de auto: operationele lease (hele termijn aftrekbaar, verder niets nodig) of financiële lease (rente aftrekbaar, object wordt afgeschreven)?">
          <div className="flex flex-wrap gap-2">
            {[
              { key: "geen", label: "Nee" },
              { key: "operational", label: "Operationele lease" },
              { key: "financial", label: "Financiële lease" },
            ].map((o) => (
              <button
                key={o.key}
                type="button"
                onClick={() => zet({
                  leaseOverigSoort: o.key,
                  leaseOverigJa: o.key === "financial",
                  leaseOverigLijst: o.key === "financial" ? t.leaseOverigLijst || [] : [],
                  leaseOverigContracten: o.key === "financial" ? t.leaseOverigContracten ?? null : null,
                })}
                className={`${KNOP} ${(t.leaseOverigSoort ?? (t.leaseOverigJa === false ? "geen" : t.leaseOverigJa ? "financial" : null)) === o.key ? KNOP_AAN : KNOP_UIT}`}
              >
                {o.label}
              </button>
            ))}
          </div>
          {t.leaseOverigJa && (
            <div className="pt-2 space-y-2">
              <p className="text-xs text-slate-600">Het is financiële lease — vul de leasemaatschappij in. Meerdere machines of contracten? Voeg de namen toe zoals ze in de bank staan; daarna volgt welke bij hetzelfde contract horen.</p>
              <NaamLijst lijst={t.leaseOverigLijst || []} onChange={(l) => zet({ leaseOverigLijst: l, leaseOverigContracten: syncContracten(t.leaseOverigContracten, l) })} placeholder="Naam leasemaatschappij (bijv. DLL, Alfam)" suggesties={(suggesties.leaseAuto || []).filter((s) => !(t.leaseLijst || []).some((x) => x.toLowerCase() === s.naam.toLowerCase()))} />
              <LeaseContractenVraag namen={t.leaseOverigLijst || []} contracten={t.leaseOverigContracten ?? null} onChange={(c) => zet({ leaseOverigContracten: c })} soortTekst="machine" />
            </div>
          )}
        </Sectie>
      )}

      {needs.lening && (
        <Sectie vraag="lening" titel="Is er een zakelijke lening (bank, Qredits, familie, etc.)?" uitleg="Meerdere? Voeg ze allemaal toe.">
          <JaNee value={t.leningJa ?? null} onChange={(v) => zet({ leningJa: v, leningLijst: v ? jaMetSuggesties(t.leningLijst, suggesties.lening) : [] })}>
            <NaamLijst lijst={t.leningLijst || []} onChange={(l) => zet({ leningLijst: l })} placeholder="Bij wie is de lening (bijv. Qredits)" suggesties={suggesties.lening || []} />
          </JaNee>
        </Sectie>
      )}

      {needs.voorraad && (
        <Sectie vraag="voorraad" titel="Is er voorraad (goederen ingekocht om door te verkopen)?" uitleg="Alleen een signaal; er wordt nog niets automatisch berekend.">
          <JaNee value={t.voorraadJa ?? null} onChange={(v) => zet({ voorraadJa: v })} />
        </Sectie>
      )}

      {needs.activa && (
        <Sectie vraag="activa" titel="Zijn er machines, gereedschap of inventaris gekocht voor de zaak?" uitleg={`Dat zijn bedrijfsmiddelen die over meerdere jaren worden afgeschreven.${activaAantalBank > 0 ? ` In de bankbestanden staan al ${activaAantalBank} aankoop${activaAantalBank === 1 ? "" : "en"} als apparatuur/machines — die hoeven hier niet nogmaals.` : ""} Noem hier alleen wat niet (of nog niet) via de bank is gelopen; bedragen volgen later bij Bedrijfsmiddelen.`}>
          <JaNee value={t.activaJa ?? null} onChange={(v) => zet({ activaJa: v, activaLijst: v ? t.activaLijst || [] : [] })}>
            <NaamLijst lijst={t.activaLijst || []} onChange={(l) => zet({ activaLijst: l })} placeholder="Bijv. CNC-machine, laptop, bedrijfsbus" dubbelToegestaan />
          </JaNee>
        </Sectie>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-disabled={!klaar}
          onClick={() => {
            if (!klaar) { naarOpenVraag(open); return; }
            if (toonAuto) {
              const status = autoKeuze === "geen" ? null : autoKeuze;
              const soort = autoKeuze === "zaak" ? t.autoSoort || null : null;
              setAutoWizardStatus({ status: autoKeuze, soort });
              onSeedAutoStatus(years, status);
            }
            if (needs.lease) {
              const groepen = toonLeaseAuto && leaseAutoJa ? contractenVan(t.leaseLijst || [], t.leaseContracten ?? null) || [] : [];
              // release21V6 — "Ja" zonder naam telde als "geen leaseauto" (lege lijst); nu een opgave zonder naam.
              setVerwachteLease(groepen.length === 0 && toonLeaseAuto && leaseAutoJa ? [{ naam: null, aliassen: [], gevonden: false }] : groepen.map((g) => ({ naam: g[0], aliassen: g.slice(1), gevonden: false })));
            }
            if (needs.leaseOverig) {
              const groepen = t.leaseOverigJa ? contractenVan(t.leaseOverigLijst || [], t.leaseOverigContracten ?? null) || [] : [];
              setVerwachteLeaseOverig(groepen.length === 0 && t.leaseOverigJa ? [{ naam: null, aliassen: [], gevonden: false }] : groepen.map((g) => ({ naam: g[0], aliassen: g.slice(1), gevonden: false })));
            }
            if (needs.lening) {
              const l = t.leningJa ? t.leningLijst || [] : [];
              setVerwachteLening(l.map((naam) => ({ naam, gevonden: false })));
            }
            if (needs.voorraad) setHeeftVoorraad(!!t.voorraadJa);
            if (needs.activa) onActivaBeantwoord?.(t.activaJa ? t.activaLijst || [] : []);
            goNext();
          }}
          className={klaar ? PRIMAIR : `${PRIMAIR.replace("hover:bg-teal-800", "")} opacity-40`}
        >
          Doorgaan
        </button>
        <NogOpen open={open} />
        <button type="button" onClick={alleNee} className="text-xs text-slate-500 underline hover:text-slate-700">Alles nee</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Scherm 35 — AOV, KOR, BTW-verlegd (+ tarief), urencriterium
// ---------------------------------------------------------------------------------------------
const TARIEF_OPTIES = [
  { waarde: "21", label: "Hoog tarief (21%)" },
  { waarde: "9", label: "Laag tarief (9%)" },
  { waarde: "0", label: "Vrijgesteld (0%) — bijv. bepaalde zorg-, onderwijs- of financiële diensten" },
];
const UREN_OPTIES = [
  { k: "ja", l: "Ja" },
  { k: "nee", l: "Nee" },
  { k: "onbekend", l: "Onbekend" },
];

function Scherm35({
  typedNow, zet, needs, isBV, goNext, years,
  korRegeling, setKorRegeling, korPeriode, setKorPeriode, korAltijd, btwVerlegd, setBtwVerlegd, setVerwachteAOV,
  onSetIncomeBtwRateChoice, onSeedZelfstandigenaftrekStatus, onSeedZelfstandigenaftrekMap, suggesties,
}) {
  const t = typedNow;
  const toonKor = needs.kor && !isBV;
  const kor = korRegeling; // direct vastgelegd bij een klik (zoals voorheen)
  const toonVerlegd = needs.verlegd && !isBV && !korAltijd; // V3R5 — met een KOR-periode is btw-verlegd nodig voor de jaren buiten de KOR
  const toonUren = needs.uren && !isBV && years.length > 0;
  const tarieven = t.btwTarieven || [];
  const urenModus = t.urenModus ?? null; // "ja" | "nee" | "onbekend" | "perjaar"
  const urenPerJaar = t.urenPerJaar || {};
  const verlegd = btwVerlegd; // true/false/null
  const tariefKlaar = verlegd !== false || (tarieven.length > 0 && (tarieven.length === 1 || t.btwStandaard));
  const open = [
    ...(!needs.aov || t.aovJa != null ? [] : [{ id: "aov", label: "AOV" }]),
    ...(!toonKor || (kor !== null && kor !== undefined) ? [] : [{ id: "kor", label: "KOR" }]),
    ...(!toonVerlegd || (verlegd !== null && verlegd !== undefined && tariefKlaar) ? [] : [{ id: "verlegd", label: "btw-verlegd en tarief" }]),
    ...(!toonUren || (urenModus != null && (urenModus !== "perjaar" || years.every((y) => urenPerJaar[y]))) ? [] : [{ id: "uren", label: "urencriterium" }]),
  ];
  const klaar = open.length === 0;
  const alleNee = () => {
    if (needs.aov) zet({ aovJa: false, aovNaam: "" });
    if (toonKor) setKorRegeling(false);
    if (toonVerlegd) setBtwVerlegd(false);
  };
  const toggleTarief = (w) => {
    const next = tarieven.includes(w) ? tarieven.filter((x) => x !== w) : [...tarieven, w];
    zet({ btwTarieven: next, btwStandaard: next.length === 1 ? next[0] : next.includes(t.btwStandaard) ? t.btwStandaard : null });
  };
  const aovSug = suggesties.aov || [];
  return (
    <div className="space-y-4">
      {needs.aov && (
        <Sectie vraag="aov" titel="Is er een AOV (arbeidsongeschiktheidsverzekering)?">
          <JaNee
            value={t.aovJa ?? null}
            onChange={(v) => zet({ aovJa: v, aovNaam: v ? t.aovNaam || aovSug[0]?.naam || "" : "" })}
          >
            <input
              type="text"
              value={t.aovNaam ?? ""}
              onChange={(e) => zet({ aovNaam: e.target.value })}
              placeholder="Naam verzekeraar (bijv. Movir, Achmea) — optioneel"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            {aovSug.length > 0 && !t.aovNaam && (
              <p className="text-xs text-slate-400">Gevonden in de bankdata: {aovSug.map((s) => `${s.naam} (${s.count}×)`).join(", ")}</p>
            )}
          </JaNee>
        </Sectie>
      )}

      {toonKor && (
        <Sectie vraag="kor" titel="Kleineondernemersregeling (KOR)?" uitleg="Bij KOR wordt geen BTW berekend en is er geen BTW-aangifteplicht.">
          <JaNee value={kor ?? null} onChange={(v) => setKorRegeling(v)} opties={[{ k: true, l: "Ja, KOR" }, { k: false, l: "Nee" }]} />
          {kor === true && setKorPeriode && <KorPeriodeVraag korPeriode={korPeriode} setKorPeriode={setKorPeriode} jaren={years} />}
        </Sectie>
      )}

      {toonVerlegd && (
        <Sectie vraag="verlegd" titel="BTW-verlegd (bijv. onderaannemer in de bouw)?" uitleg="Standaardinstelling. Kies de situatie die het vaakst voorkomt; per klant later aan te passen bij &quot;Zakelijke tegenpartijen (inkomsten)&quot;.">
          <JaNee value={verlegd ?? null} onChange={(v) => setBtwVerlegd(v)} />
          {verlegd === false && (
            <div className="pt-1 space-y-1.5">
              <p className="text-xs text-slate-600">Onder welk(e) BTW-tarief(ven) vallen de gefactureerde diensten? (meer dan één mag)</p>
              <div className="flex flex-col gap-1.5">
                {TARIEF_OPTIES.map((o) => (
                  <label key={o.waarde} className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <input type="checkbox" checked={tarieven.includes(o.waarde)} onChange={() => toggleTarief(o.waarde)} />
                    {o.label}
                  </label>
                ))}
              </div>
              {tarieven.length > 1 && (
                <div className="space-y-1">
                  <p className="text-xs text-slate-600">Welk tarief komt het meeste voor? Dat wordt het standaardtarief; de andere zijn per klant of transactie te kiezen.</p>
                  <div className="flex flex-wrap gap-2">
                    {TARIEF_OPTIES.filter((o) => tarieven.includes(o.waarde)).map((o) => (
                      <button key={o.waarde} type="button" onClick={() => zet({ btwStandaard: o.waarde })} className={`${KNOP} ${t.btwStandaard === o.waarde ? KNOP_AAN : KNOP_UIT}`}>
                        {o.waarde}%
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </Sectie>
      )}

      {toonUren && (
        <Sectie vraag="uren"
          titel="Is voldaan aan het urencriterium voor de zelfstandigenaftrek?"
          uitleg="Minimaal 1.225 uur per jaar (en meer dan de helft van de werktijd, behalve bij starters). Niet zeker? Kies Onbekend: dan toont de app beide scenario's naast elkaar."
        >
          <div className="space-y-1.5">
            <p className="text-xs text-slate-600">In alle jaren ({years[0]}{years.length > 1 ? `–${years[years.length - 1]}` : ""}):</p>
            <div className="flex flex-wrap gap-2">
              {[...UREN_OPTIES, { k: "perjaar", l: "Per jaar verschillend" }].map((o) => (
                <button key={o.k} type="button" onClick={() => zet({ urenModus: o.k })} className={`${KNOP} ${urenModus === o.k ? KNOP_AAN : KNOP_UIT}`}>{o.l}</button>
              ))}
            </div>
          </div>
          {urenModus === "perjaar" && (
            <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg">
              {years.map((y) => (
                <div key={y} className="flex items-center gap-3 p-2 text-sm">
                  <span className="w-12 font-medium">{y}</span>
                  <div className="flex gap-1.5">
                    {UREN_OPTIES.map((o) => (
                      <button key={o.k} type="button" onClick={() => zet({ urenPerJaar: { ...urenPerJaar, [y]: o.k } })} className={`${KNOP} ${urenPerJaar[y] === o.k ? KNOP_AAN : KNOP_UIT}`}>{o.l}</button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Sectie>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-disabled={!klaar}
          onClick={() => {
            if (!klaar) { naarOpenVraag(open); return; }
            if (needs.aov) setVerwachteAOV(t.aovJa ? { status: "ja", naam: (t.aovNaam || "").trim() || null } : { status: "nee" });
            if (toonVerlegd && kor !== true && verlegd === false && onSetIncomeBtwRateChoice) {
              onSetIncomeBtwRateChoice(tarieven, tarieven.length === 1 ? tarieven[0] : t.btwStandaard);
            }
            if (toonUren) {
              if (urenModus === "perjaar") {
                if (onSeedZelfstandigenaftrekMap) onSeedZelfstandigenaftrekMap(urenPerJaar);
                else for (const y of years) onSeedZelfstandigenaftrekStatus([y], urenPerJaar[y]);
              } else onSeedZelfstandigenaftrekStatus(years, urenModus);
            }
            goNext();
          }}
          className={klaar ? PRIMAIR : `${PRIMAIR.replace("hover:bg-teal-800", "")} opacity-40`}
        >
          Doorgaan
        </button>
        <NogOpen open={open} />
        <button type="button" onClick={alleNee} className="text-xs text-slate-500 underline hover:text-slate-700">Alles nee (AOV, KOR, BTW-verlegd)</button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Scherm 36 — fiscale jaren: startersaftrek, ander inkomen box 1 en BTW-kwartalen
// ---------------------------------------------------------------------------------------------
function Scherm36({
  typedNow, zet, needs, isBV, goNext, years, korRegeling, korAltijd,
  onSeedStartersaftrekStatus, onSeedWerkruimteStatus, onSetOverigInkomenBox1, kwartalenLijst, kwartaalStatus, setKwartaalStatusField,
}) {
  const toonOverig = needs.overig && !isBV && years.length > 0;
  const overigJa = typedNow.overigJa === true;
  const overigNee = typedNow.overigJa === false;
  const overigBedragen = typedNow.overigBedragen || {};
  const toonStarters = needs.starters && !isBV && years.length > 0;
  const toonKwartalen = needs.kwartalen && !korAltijd && kwartalenLijst.length > 0;
  const starterJaren = typedNow.starterJaren || [];
  const starterNee = typedNow.starterNee === true && starterJaren.length === 0;
  // beide-V8R1 — eerst: al eerder gebruikt (vóór het eerste dossierjaar)? Dan pas: voor welke dossierjaren nog.
  const eersteJaar = years.length ? Math.min(...years.map(Number)) : null;
  const eerdereKeuze = eersteJaar ? [1, 2, 3, 4].map((n) => eersteJaar - n).reverse() : [];
  const starterEerder = typedNow.starterEerder ?? null; // null = nog niet beantwoord, false = nee, true = ja
  const starterEerdereJaren = starterEerder ? (typedNow.starterEerdereJaren || []) : [];
  const starterDossierJaren = years.filter((y) => startersaftrekBedrag(Number(y)) > 0);
  const starterGeenRuimte = starterDossierJaren.every((y) => !starterJaarMogelijk(y, starterEerdereJaren, []).mag);
  const toonWerkruimte = needs.werkruimte && years.length > 0;
  const werkPand = typedNow.werkPand === true;
  const werkPandNee = typedNow.werkPand === false;
  const werkWoning = typedNow.werkWoning || null; // "nee" | "zelfstandig" | "niet_zelfstandig"
  // "Doorgaan" werkt pas als alle vragen op dit scherm beantwoord zijn (de BTW-kwartalen tellen niet mee: die zijn niet nodig voor de berekening).
  const overigBeantwoord = overigNee || (overigJa && Object.values(overigBedragen).some((v) => Number(v) > 0));
  const open = [
    ...(!toonWerkruimte || werkPand || werkPandNee ? [] : [{ id: "pand", label: "zakelijk pand" }]),
    ...(!toonWerkruimte || werkWoning !== null ? [] : [{ id: "woning", label: "werkruimte thuis" }]),
    ...(!toonStarters || starterEerder === false || (starterEerder && starterEerdereJaren.length > 0) ? [] : [{ id: "startersEerder", label: "startersaftrek eerder gebruikt" }]),
    ...(!toonStarters || !(starterEerder === false || (starterEerder && starterEerdereJaren.length > 0)) || starterNee || starterJaren.length > 0 || starterGeenRuimte ? [] : [{ id: "starters", label: "startersaftrek" }]),
    ...(!toonOverig || overigBeantwoord ? [] : [{ id: "overig", label: "ander inkomen" }]),
  ];
  const klaar = open.length === 0;
  return (
    <div className="space-y-4">
      {toonWerkruimte && (
        <Sectie vraag="pand"
          titel="Wordt er een zakelijk pand of bedrijfsruimte gehuurd?"
          uitleg="Bijvoorbeeld een kantoor, winkel, loods of schuur. Huur, energie en gemeentelijke kosten daarvan zijn zakelijke kosten, ook als ze (deels) vanaf de privérekening zijn betaald."
        >
          <div className="flex gap-2">
            <button type="button" onClick={() => zet({ werkPand: false })} className={`${KNOP} ${werkPandNee ? KNOP_AAN : KNOP_UIT}`}>Nee</button>
            <button type="button" onClick={() => zet({ werkPand: true })} className={`${KNOP} ${werkPand ? KNOP_AAN : KNOP_UIT}`}>Ja</button>
          </div>
        </Sectie>
      )}

      {toonWerkruimte && (
        <Sectie vraag="woning"
          titel="Is er een werkruimte in de eigen woning (thuiskantoor)?"
          uitleg="Alleen een zelfstandige werkruimte (eigen ingang en voorzieningen, niet via de woonruimte bereikbaar, en aan de extra voorwaarden voldaan) maakt het zakelijke deel van huur, energie en gemeentelijke kosten aftrekbaar. Voor een kamer of hoek in de woning is dat niet zo. Controleer de voorwaarden zelf; later per jaar en per rekening aan te passen."
        >
          <div className="flex flex-col gap-2">
            <button type="button" onClick={() => zet({ werkWoning: "nee" })} className={`${KNOP} ${werkWoning === "nee" ? KNOP_AAN : KNOP_UIT}`}>Nee</button>
            <button type="button" onClick={() => zet({ werkWoning: "zelfstandig" })} className={`${KNOP} ${werkWoning === "zelfstandig" ? KNOP_AAN : KNOP_UIT}`}>Ja, een zelfstandige werkruimte</button>
            <button type="button" onClick={() => zet({ werkWoning: "niet_zelfstandig" })} className={`${KNOP} ${werkWoning === "niet_zelfstandig" ? KNOP_AAN : KNOP_UIT}`}>Ja, een kamer of hoek (niet zelfstandig)</button>
          </div>
        </Sectie>
      )}

      {toonStarters && (
        <Sectie vraag="startersEerder"
          titel={`Is de startersaftrek al eerder gebruikt, vóór ${eersteJaar}?`}
          uitleg="De startersaftrek mag maximaal 3 keer, in de eerste 5 jaar van de onderneming, en alleen als aan het urencriterium is voldaan. Of en wanneer hij al is gebruikt, staat in de eerdere aangiftes inkomstenbelasting."
        >
          <div className="flex gap-2">
            <button type="button" onClick={() => zet({ starterEerder: false, starterEerdereJaren: [] })} className={`${KNOP} ${starterEerder === false ? KNOP_AAN : KNOP_UIT}`}>Nee</button>
            <button type="button" onClick={() => zet({ starterEerder: true })} className={`${KNOP} ${starterEerder === true ? KNOP_AAN : KNOP_UIT}`}>Ja</button>
          </div>
          {starterEerder === true && (
            <div className="space-y-1.5">
              <p className="text-xs text-slate-500">In welke jaren? (maximaal 3)</p>
              <div className="flex flex-wrap gap-2">
                {eerdereKeuze.map((y) => {
                  const aan = starterEerdereJaren.includes(y);
                  const kan = aan || starterEerdereJaren.length < STARTERS_MAX;
                  return (
                    <button key={y} type="button" disabled={!kan}
                      onClick={() => zet({ starterEerdereJaren: aan ? starterEerdereJaren.filter((j) => j !== y) : [...starterEerdereJaren, y], starterJaren: [], starterNee: false })}
                      className={`rounded-lg px-3 py-1.5 text-sm font-medium border ${aan ? KNOP_AAN : KNOP_UIT} ${kan ? "" : "opacity-40"}`}>
                      {y}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Sectie>
      )}

      {toonStarters && (starterEerder === false || starterEerdereJaren.length > 0) && (
        <Sectie vraag="starters"
          titel={years.length === 1 ? `Wordt de startersaftrek over ${years[0]} gebruikt?` : "Voor welke jaren in dit dossier wordt de startersaftrek gebruikt?"}
          uitleg={starterEerdereJaren.length
            ? `Al gebruikt in ${[...starterEerdereJaren].sort().join(", ")}; nog ${Math.max(0, STARTERS_MAX - starterEerdereJaren.length)} keer mogelijk, uiterlijk tot en met ${Math.min(...starterEerdereJaren) + 4}.`
            : "Nog niet eerder gebruikt: maximaal 3 jaren binnen 5 opeenvolgende jaren."}
        >
          {starterGeenRuimte ? (
            <p className="text-sm text-slate-600">Voor de jaren in dit dossier is geen startersaftrek meer mogelijk. De berekening rekent zonder.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => zet({ starterJaren: [], starterNee: true })}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium border ${starterNee ? KNOP_AAN : KNOP_UIT}`}
              >
                {years.length === 1 ? "Nee" : "Geen enkel jaar"}
              </button>
              {starterDossierJaren.map((y) => {
                const aan = starterJaren.includes(y);
                const { mag, reden } = starterJaarMogelijk(y, starterEerdereJaren, starterJaren);
                return (
                  <button
                    key={y}
                    type="button"
                    disabled={!mag}
                    title={mag ? undefined : `Niet mogelijk: ${reden}`}
                    onClick={() => zet({ starterNee: false, starterJaren: aan ? starterJaren.filter((j) => j !== y) : [...starterJaren, y] })}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium border ${aan ? KNOP_AAN : KNOP_UIT} ${mag ? "" : "opacity-40"}`}
                  >
                    {years.length === 1 ? "Ja" : y}
                  </button>
                );
              })}
            </div>
          )}
        </Sectie>
      )}

      {toonOverig && (
        <Sectie vraag="overig"
          titel="Was er naast het bedrijf nog een andere bron van inkomsten, en in welke jaren?"
          uitleg="Bijvoorbeeld loon uit een baan of een uitkering. Dit bepaalt in welke belastingschijf de winst valt en hoeveel heffingskorting daarover geldt. Vul per jaar het bruto jaarbedrag ongeveer in; leeg = geen ander inkomen."
        >
          <div className="flex gap-2">
            <button type="button" onClick={() => zet({ overigJa: false })} className={`${KNOP} ${overigNee ? KNOP_AAN : KNOP_UIT}`}>Nee</button>
            <button type="button" onClick={() => zet({ overigJa: true })} className={`${KNOP} ${overigJa ? KNOP_AAN : KNOP_UIT}`}>Ja</button>
          </div>
          {overigJa && (
            <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg">
              {years.map((y) => (
                <label key={y} className="flex items-center gap-3 p-2.5 text-sm">
                  <span className="w-16 font-medium">{y}</span>
                  <input
                    type="number" min="0" step="100" inputMode="decimal" placeholder="€ per jaar"
                    value={overigBedragen[y] ?? ""}
                    onChange={(e) => zet({ overigBedragen: { ...overigBedragen, [y]: e.target.value } })}
                    className="w-40 rounded border border-slate-300 px-2 py-1 text-sm"
                  />
                </label>
              ))}
            </div>
          )}
        </Sectie>
      )}

      {toonKwartalen && (
        <Sectie titel="Welke BTW-kwartalen zijn al aangegeven en/of betaald?">
          <div className="flex items-center gap-4 text-xs">
            <span className="w-24" />
            <button type="button" onClick={() => kwartalenLijst.forEach((q) => setKwartaalStatusField(`${q.year}-Q${q.kwartaal}`, "aangegeven", true))} className="text-slate-500 underline hover:text-slate-700">Alles aangegeven</button>
            <button type="button" onClick={() => kwartalenLijst.forEach((q) => setKwartaalStatusField(`${q.year}-Q${q.kwartaal}`, "betaald", true))} className="text-slate-500 underline hover:text-slate-700">Alles betaald</button>
          </div>
          <div className="divide-y divide-slate-100 border border-slate-100 rounded-lg max-h-64 overflow-y-auto">
            {kwartalenLijst.map((q) => {
              const key = `${q.year}-Q${q.kwartaal}`;
              const status = kwartaalStatus[key] || {};
              return (
                <div key={key} className="flex items-center gap-4 p-2.5 text-sm">
                  <span className="w-24 font-medium">{q.year} — Q{q.kwartaal}</span>
                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    <input type="checkbox" checked={!!status.aangegeven} onChange={(e) => setKwartaalStatusField(key, "aangegeven", e.target.checked)} />
                    Aangegeven
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-slate-600">
                    <input type="checkbox" checked={!!status.betaald} onChange={(e) => setKwartaalStatusField(key, "betaald", e.target.checked)} />
                    Betaald
                  </label>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-slate-400">Dit kan later altijd nog aangepast worden bij "BTW per kwartaal".</p>
        </Sectie>
      )}

      <button
        type="button"
        aria-disabled={!klaar}
        onClick={() => {
          if (!klaar) { naarOpenVraag(open); return; }
          if (toonWerkruimte) onSeedWerkruimteStatus?.(years, { pand: werkPand, woning: werkWoning });
          if (toonStarters) onSeedStartersaftrekStatus(years, starterJaren, starterEerdereJaren);
          // release21V3 — ook "Nee" vastleggen (0 per jaar): een lege lijst gold als "nooit beantwoord",
          // waardoor de vraag bleef terugkomen in de wizard en op de kaart "Nog niet beantwoord".
          if (toonOverig && (overigJa || overigNee)) onSetOverigInkomenBox1(Object.fromEntries(years.map((y) => [y, overigJa ? Number(overigBedragen[y]) || 0 : 0])));
          goNext();
        }}
        className={klaar ? PRIMAIR : `${PRIMAIR.replace("hover:bg-teal-800", "")} opacity-40`}
      >
        Doorgaan
      </button>
      <NogOpen open={open} />
    </div>
  );
}
