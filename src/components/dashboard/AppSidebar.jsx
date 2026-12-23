import { createPortal } from "react-dom";
import Logo from "../shared/Logo.jsx";
import { useEffect, useState } from "react";
import { APP_RELEASE } from "../../version.js";
import { FileText, Search, BookOpen, Upload, Download, FolderPlus, HelpCircle, LayoutGrid, CheckCircle2, Settings, Loader2, Check, AlertCircle, FileSpreadsheet, ClipboardList, X, Lock, ChevronsLeft, ChevronsRight, BarChart3, Users, LogOut, KeyRound, CreditCard, Home, Wallet, Briefcase } from "lucide-react";
import { PRIVACY_LABEL, PRIVACY_TITEL } from "../../content/privacy.jsx";

// Fase 1 van de dashboard-restyling (zie het bouwvoorstel-document): vervangt de bovenste
// donkere header-balk (titel + bestandsknoppen) en StickyTopNav.jsx door een vaste linker
// zijbalk, zoals goedgekeurd in het mockup-canvas (Stijl F). Navigatie + bestandsacties
// hergebruiken dezelfde handlers/refs die al in App.jsx bestonden — er verandert geen logica,
// alleen waar de knoppen staan.
const TAB_ICONS = {
  overzicht: LayoutGrid,
  controleren: CheckCircle2,
  instellingen: Settings,
};

const TAB_LABELS = {
  overzicht: "Overzicht",
  controleren: "Controleren",
  instellingen: "Instellingen",
};


// Icoonknop met een duidelijke tekstballon (fixed, dus niet afgekapt door de scrollende zijbalk).
function IcoonKnop({ onClick, label, Icon, teller = 0, stip = false }) {
  const [tip, setTip] = useState(null);
  const toon = (e) => { const r = e.currentTarget.getBoundingClientRect(); setTip({ x: r.left, y: r.top }); };
  return (
    <>
      <button type="button" onClick={onClick} aria-label={label} onMouseEnter={toon} onMouseLeave={() => setTip(null)} onFocus={toon} onBlur={() => setTip(null)}
        className="relative rounded-lg p-2 text-slate-400 hover:text-white hover:bg-white/10">
        <Icon className="h-[18px] w-[18px]" />
        {teller > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-[16px] rounded-full bg-amber-400 px-1 text-center text-xs font-bold leading-4 text-slate-900">{teller}</span>}
        {teller === 0 && stip && <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-amber-400" />}
      </button>
      {tip && (
        <span role="tooltip" className="pointer-events-none fixed z-[100] -translate-y-full whitespace-nowrap rounded-lg bg-slate-900 px-3 py-1.5 text-[13px] font-semibold text-white shadow-xl ring-1 ring-white/20"
          style={{ left: Math.max(8, tip.x), top: tip.y - 8, maxWidth: "calc(100vw - 16px)" }}>
          {label}
        </span>
      )}
    </>
  );
}

function TabItem({ tabKey, active, badge, onClick }) {
  const Icon = TAB_ICONS[tabKey];
  return (
    <button
      type="button"
      onClick={onClick}
      title={TAB_LABELS[tabKey]}
      className={`sb-btn relative w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left ${
        active ? "bg-teal-400/15 border-l-[3px] border-teal-400" : "border-l-[3px] border-transparent hover:bg-white/5"
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" style={{ color: active ? "rgb(var(--soort-300))" : "#8992B4" }} />
      <span className={`sb-label text-[13px] flex-grow ${active ? "font-bold text-white" : "font-medium text-slate-400"}`}>{TAB_LABELS[tabKey]}</span>
      {!!badge && (
        <span className="sb-badge text-xs font-bold rounded-full px-1.5 py-0.5 bg-amber-400 text-amber-950 shrink-0" title="Open punten">{badge}</span>
      )}
    </button>
  );
}

export default function AppSidebar({
  orgName = `© ${new Date().getFullYear()} Paul Gerits — alle rechten voorbehouden`,
  rekeninghouderNaam,
  soortGekozen = true, // V3R7 — false zolang er nog geen soort dossier is gekozen
  dossierSoortNaam = null, // beide-V1R2 — "Zakelijk dossier" / "Privé dossier" (alleen getoond als dat iets zegt)
  onEditRekeninghouder,
  onEenvoudig,
  weergave,
  activeTab,
  onSelectTab,
  tabsVisible,
  controlerenBadge,
  instellingenBadge,
  onLoadFile,
  onSaveProject,
  canSaveProject,
  onLoadProject,
  onMaakPrive = null, // beide-V13R7 — van dit zakelijke dossier een privédossier maken
  onMaakHuishoudboekje = null, // huishoudboekje-V1R3 — van dit dossier een Huishoudboekje maken
  onMaakZakelijk = null, // beide-V14R0 — van dit privédossier een zakelijk dossier maken
  onClearAll,
  canClearAll,
  onToggleHelp, onZoek, onBegrippen, onBeheer = null, beheerTeller = 0, beheerMelding = null, ingelogdAls = null, onUitloggen = null, onPasskey = null, onAbonnementen = null, abonnement = null,
  saveState,
  lastSavedAt,
  projectStatus,
  heeftWachtwoord, onWachtwoord, onHerstelcode, onOpenLog, logAantal = 0,
  showActies,
  onEditBasisvragen,
  onOpenAangifteberekening, onKlantSamenvatting, onInkomenPerMaand,
  lastActionSnapshot,
  onUndoLastAction,
  onDismissLastAction,
}) {
  // Inklapbaar (alleen iconen). Keuze wordt onthouden; standaard ingeklapt op smalle schermen.
  // Eigen tekstballon voor alle elementen met een title in de zijbalk: de standaard browser-title verschijnt
  // niet op een iPad met muis/trackpad. We halen de title weg en tonen dezelfde tekst als vaste ballon.
  const [sbTip, setSbTip] = useState(null);
  const toonTip = (e) => {
    const el = e.target.closest?.("[title],[data-tip]");
    if (!el || !e.currentTarget.contains(el)) return;
    if (el.hasAttribute("title")) { el.setAttribute("data-tip", el.getAttribute("title")); el.removeAttribute("title"); }
    const t = el.getAttribute("data-tip");
    if (!t) return;
    const r = el.getBoundingClientRect();
    setSbTip({ text: t, x: r.right + 8, y: r.top + r.height / 2 });
  };
  // release22V0 — de zwevende melding "Laatste actie / Ongedaan maken" verdwijnt na 8 seconden vanzelf;
  // daarna blijft ongedaan maken mogelijk via een kleine regel onderin de zijbalk.
  const [undoIngeklapt, setUndoIngeklapt] = useState(false);
  useEffect(() => {
    setUndoIngeklapt(false);
    if (!lastActionSnapshot) return undefined;
    const t = setTimeout(() => setUndoIngeklapt(true), 8000);
    return () => clearTimeout(t);
  }, [lastActionSnapshot]);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      const v = window.localStorage.getItem("bankoverzicht-sidebar-ingeklapt");
      if (v === "1") return true;
      if (v === "0") return false;
    } catch { /* geen opslag beschikbaar */ }
    return typeof window !== "undefined" && window.innerWidth < 900;
  });
  const toggle = () => setCollapsed((c) => { const n = !c; try { window.localStorage.setItem("bankoverzicht-sidebar-ingeklapt", n ? "1" : "0"); } catch { /* negeren */ } return n; });
  return (
    // `sticky top-0 h-screen overflow-y-auto` (i.p.v. min-h-screen) zodat de zijbalk zelf de
    // schermhoogte houdt en blijft staan tijdens scrollen door de (vaak veel langere) hoofdinhoud —
    // met min-h-screen zou de zijbalk als flex-sibling meestrekken met de hoogte van de hoofdinhoud,
    // waardoor "Beheer" en de footer ver onder de vouw terechtkomen.
    // v277 — top/bottom-padding iets ruimer (en op iPad/tablet nog verder omlaag via
    // env(safe-area-inset-top), voor de klok/statusbalk bovenin) en onderin ruimte voor de
    // taakbalk/dock van een laptop. viewport-fit=cover + apple-mobile-web-app-status-bar-style
    // "black-translucent" staan al in index.html, dus de env(safe-area-inset-*)-waarden werken
    // zodra de app als "toegevoegd aan beginscherm" (standalone) wordt gebruikt; op een gewone
    // laptop/desktop vallen die op 0px terug en blijft de iets grotere vaste basis-padding over.
    <div
      onPointerOver={(e) => { if (e.pointerType === "mouse") toonTip(e); }} onPointerOut={() => setSbTip(null)} onPointerDown={() => setSbTip(null)}
      onFocus={(e) => { if (e.target.matches && e.target.matches(":focus-visible")) toonTip(e); }} onBlur={() => setSbTip(null)}
      className={`sb-root ${collapsed ? "sb-collapsed w-[68px] px-2" : "w-[216px] px-3.5"} transition-[width] duration-150 shrink-0 bg-[#16203A] flex flex-col sticky top-0 h-screen overflow-y-auto`}
      style={{
        paddingTop: "calc(1.5rem + env(safe-area-inset-top, 0px))",
        paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      {/* Logo + org */}
      <div className="flex items-center gap-2.5 px-1.5 pb-1.5">
        <Logo size={34} />
        <div className="sb-label flex flex-col min-w-0 flex-grow">
          <span className="text-[13px] font-bold text-white whitespace-nowrap tracking-tight">Bankafschriften<span className="text-[#5eead4]">Tool</span></span>
          {/* release22V1 — copyright en release staan nu onderaan de zijbalk (rustiger kop) */}
          <span className="text-xs text-slate-400 leading-snug">Inzicht in geldstromen</span>
        </div>
      </div>
      {/* nieuw-V4R8 — uitloggen bovenin naast inklappen; ingeklapt staat hij eronder, dus altijd zichtbaar. */}
      <div className={`flex mb-2 ${collapsed ? "flex-col items-center gap-1" : "items-center justify-between"}`}>
        {onUitloggen && ingelogdAls ? <IcoonKnop onClick={onUitloggen} label={`Uitloggen (${ingelogdAls})`} Icon={LogOut} /> : <span />}
        <button type="button" onClick={toggle} title={collapsed ? "Zijbalk uitklappen" : "Zijbalk inklappen"} aria-label={collapsed ? "Zijbalk uitklappen" : "Zijbalk inklappen"}
          className="sb-btn flex items-center gap-2 rounded-lg px-2 py-1 text-slate-500 hover:text-slate-200 hover:bg-white/5">
          {collapsed ? <ChevronsRight className="h-4 w-4" /> : <><span className="sb-label text-xs">Inklappen</span><ChevronsLeft className="h-4 w-4" /></>}
        </button>
      </div>

      {/* Rekeninghouder — v270: groter gemaakt op verzoek, was nauwelijks leesbaar. */}
      <div className="sb-label px-1.5 pb-4 pt-2 mb-4 border-b border-white/10 text-[13px]">
        {dossierSoortNaam && <span className="mb-2 inline-block rounded-full bg-teal-600 px-2 py-0.5 text-xs font-semibold text-white">{dossierSoortNaam}</span>}
        {rekeninghouderNaam ? (
          <div className="flex flex-col gap-0.5">
            <span className="text-slate-400 text-xs">Rekeninghouder</span>
            <span className="text-white font-bold text-[15px] leading-tight">{rekeninghouderNaam}</span>
            <button onClick={onEditRekeninghouder} className="self-start text-indigo-300 underline decoration-dotted text-xs">
              wijzigen
            </button>
          </div>
        ) : !soortGekozen ? null : (
          <button onClick={onEditRekeninghouder} className="text-slate-300 underline decoration-dotted font-semibold">
            + Rekeninghouder invullen
          </button>
        )}
      </div>

      {/* nieuw-V1R01 — wisselen naar Eenvoudig */}
      {onEenvoudig && (
        <div className="px-1.5 pb-2.5 mb-2.5 border-b border-white/10">
          {collapsed ? (
            <button type="button" onClick={onEenvoudig} title="Naar Eenvoudig" style={{ minHeight: 0 }} className="w-full rounded-lg border border-slate-600 px-1 py-0.5 text-xs font-semibold text-slate-200 hover:bg-white/5">Eenv.</button>
          ) : (
            <div className="flex rounded-full bg-white/10 p-0.5 text-xs leading-tight">
              <button type="button" onClick={onEenvoudig} style={{ minHeight: 0 }} className="flex-1 rounded-full px-2 py-0.5 text-slate-300 hover:text-white">Eenvoudig</button>
              <span className="flex-1 rounded-full bg-white px-2 py-0.5 text-center font-bold text-slate-900">Uitgebreid</span>
            </div>
          )}
        </div>
      )}

      {/* Tabs */}
      {tabsVisible && (
        <div className="flex flex-col gap-1">
          <span className="sb-label text-xs font-bold tracking-wider text-slate-500 uppercase px-0.5 pb-0.5">Navigatie</span>
          <TabItem tabKey="overzicht" active={activeTab === "overzicht"} onClick={() => onSelectTab("overzicht")} />
          <TabItem tabKey="controleren" active={activeTab === "controleren"} badge={controlerenBadge} onClick={() => onSelectTab("controleren")} />
          <TabItem tabKey="instellingen" active={activeTab === "instellingen"} badge={instellingenBadge} onClick={() => onSelectTab("instellingen")} />
        </div>
      )}

      {/* v304 (V26) — Dossier: de bestandsacties horen bij het dossier dat openstaat (cliënt + jaar),
          niet onderaan bij "Beheer" — maar staan bewust ónder de navigatie, zodat Overzicht/
          Controleren/Instellingen als meest gebruikte onderdeel bovenaan blijven. "Bestand laden" heet
          nu "Bankbestand toevoegen" (het voegt toe aan het dossier, het vervangt niets) en "Wis alles"
          is "Nieuw dossier" (met keuzevenster, zie clearAllData in App.jsx). */}
      <div className="flex flex-col gap-2 pt-3.5 mt-3.5 border-t border-white/10">
        <span className="sb-label text-xs font-bold tracking-wider text-slate-500 uppercase px-0.5 pb-0.5">Dossier</span>

        {canClearAll && (
          <button onClick={onClearAll} title="Nieuw dossier starten (sluit het huidige dossier)" className="sb-btn flex items-center gap-2 rounded-xl px-3 py-2 border border-slate-600 hover:bg-white/5">
            <FolderPlus className="h-3.5 w-3.5 text-slate-300 shrink-0" />
            <span className="sb-label text-xs font-semibold text-slate-300">Nieuw dossier</span>
          </button>
        )}

        {showActies && onEditBasisvragen && (
            <button onClick={onEditBasisvragen} title="Basisvragen bewerken" className="sb-btn flex items-center gap-2 bg-[#1E2A4A] border border-[#2C3A61] hover:bg-[#25335A] rounded-xl px-3 py-2 text-left">
              <ClipboardList className="h-3.5 w-3.5 text-slate-300 shrink-0" />
              <span className="sb-label text-xs font-semibold text-slate-200">Basisvragen bewerken</span>
            </button>
          )}

        {canSaveProject && (
          <>
            <button onClick={onSaveProject} title="Dossier opslaan" className="sb-btn flex items-center gap-2 bg-[#1E2A4A] border border-[#2C3A61] hover:bg-[#25335A] rounded-xl px-3 py-2">
              <Download className="h-3.5 w-3.5 text-slate-300 shrink-0" />
              <span className="sb-label text-xs font-semibold text-slate-200">Dossier opslaan</span>
            </button>
            {onWachtwoord && heeftWachtwoord && (
              <div className="-mt-1 flex items-center gap-2 px-3 py-0.5">
                <Lock className="h-3 w-3 shrink-0 text-emerald-400" />
                <span className="sb-label text-xs text-emerald-300">Met wachtwoord</span>
                <button onClick={onWachtwoord} title="Wachtwoord wijzigen of verwijderen" className="sb-label text-xs text-slate-400 underline decoration-dotted hover:text-slate-200">wijzig</button>
                {onHerstelcode && <button onClick={onHerstelcode} title="Herstelcode tonen" className="sb-label text-xs text-slate-400 underline decoration-dotted hover:text-slate-200">code</button>}
              </div>
            )}
          </>
        )}

        <button onClick={onLoadProject} title="Dossier laden" className="sb-btn flex items-center gap-2 bg-[#1E2A4A] border border-[#2C3A61] hover:bg-[#25335A] rounded-xl px-3 py-2">
          <Upload className="h-3.5 w-3.5 text-slate-300 shrink-0" />
          <span className="sb-label text-xs font-semibold text-slate-200">Dossier laden</span>
        </button>
        {onMaakPrive && (
          <button onClick={onMaakPrive} title="Maak er een privédossier van" className="sb-btn flex items-center gap-2 bg-[#1E2A4A] border border-[#2C3A61] hover:bg-[#25335A] rounded-xl px-3 py-2 text-left">
            <Home className="h-3.5 w-3.5 text-slate-300 shrink-0" />
            <span className="sb-label text-xs font-semibold text-slate-200">Maak er een privédossier van</span>
          </button>
        )}
        {onMaakHuishoudboekje && (
          <button onClick={onMaakHuishoudboekje} title="Maak er een Huishoudboekje van" className="sb-btn flex items-center gap-2 bg-[#1E2A4A] border border-[#2C3A61] hover:bg-[#25335A] rounded-xl px-3 py-2 text-left">
            <Wallet className="h-3.5 w-3.5 text-slate-300 shrink-0" />
            <span className="sb-label text-xs font-semibold text-slate-200">Maak er een Huishoudboekje van</span>
          </button>
        )}

        {onMaakZakelijk && (
          <button onClick={onMaakZakelijk} title="Maak er een zakelijk dossier van" className="sb-btn flex items-center gap-2 bg-[#1E2A4A] border border-[#2C3A61] hover:bg-[#25335A] rounded-xl px-3 py-2 text-left">
            <Briefcase className="h-3.5 w-3.5 text-slate-300 shrink-0" />
            <span className="sb-label text-xs font-semibold text-slate-200">Maak er een zakelijk dossier van</span>
          </button>
        )}

        {/* release20V10 — ook zichtbaar zonder bestanden (wizard doorlopen zonder bestand te laden) */}
        {!showActies && (
        <button onClick={onLoadFile} title={canSaveProject ? "Extra bankbestand toevoegen" : "Bankbestand toevoegen"} className="sb-btn flex items-center gap-2 bg-teal-700 hover:bg-teal-600 rounded-xl px-3 py-2 text-left">
          <Upload className="h-3.5 w-3.5 text-white shrink-0" />
          <div className="sb-label flex flex-col leading-tight">
            <span className="text-xs font-bold text-white">{canSaveProject ? "Extra bankbestand toevoegen" : "Bankbestand toevoegen"}</span>
            <span className="text-xs text-teal-100">CSV/XLS, MT940, CAMT.053</span>
          </div>
        </button>
        )}
      </div>

      {/* v267 — Acties: verplaatst vanuit de oude "Jaar:.../Excel/Print/Basisvragen"-rij boven het
          (nu verwijderde) Aangifte-statusblok — zelfde handlers als voorheen. */}
      {showActies && (
        <div className="flex flex-col gap-2 pt-3.5 mt-3.5 border-t border-white/10">
          <span className="sb-label text-xs font-bold tracking-wider text-slate-500 uppercase px-0.5 pb-0.5">Acties</span>

          {onOpenAangifteberekening && (
            <button onClick={onOpenAangifteberekening} title="Indicatieve aangifteberekening" className="sb-btn flex items-center gap-2 bg-[#1E2A4A] border border-[#2C3A61] hover:bg-[#25335A] rounded-xl px-3 py-2 text-left">
              <FileSpreadsheet className="h-3.5 w-3.5 text-slate-300 shrink-0" />
              <span className="sb-label text-xs font-semibold text-slate-200">Indicatieve aangifteberekening</span>
            </button>
          )}
          {onKlantSamenvatting && (
            <button onClick={onKlantSamenvatting} title="Samenvatting voor de klant (1 pagina, afdrukbaar)" className="sb-btn flex items-center gap-2 bg-[#1E2A4A] border border-[#2C3A61] hover:bg-[#25335A] rounded-xl px-3 py-2 text-left">
              <FileText className="h-3.5 w-3.5 text-slate-300 shrink-0" />
              <span className="sb-label text-xs font-semibold text-slate-200">Samenvatting voor klant</span>
            </button>
          )}
          {/* release31V5 — "Onderbouwing overzichten" staat nu in het venster Indicatieve aangifteberekening
              en bij Overzicht → Details en overzichten; op deze plek: inkomen per maand. */}
          {onInkomenPerMaand && (
            <button onClick={onInkomenPerMaand} title="Zakelijke omzet en privé-inkomen per maand, met jaartotaal en gemiddelde" className="sb-btn flex items-center gap-2 bg-[#1E2A4A] border border-[#2C3A61] hover:bg-[#25335A] rounded-xl px-3 py-2 text-left">
              <BarChart3 className="h-3.5 w-3.5 text-slate-300 shrink-0" />
              <span className="sb-label text-xs font-semibold text-slate-200">Inkomen per maand</span>
            </button>
          )}
          {canSaveProject && (
        <button onClick={onLoadFile} title="Extra bankbestand toevoegen" className="sb-btn flex items-center gap-2 bg-teal-700 hover:bg-teal-600 rounded-xl px-3 py-2 text-left">
          <Upload className="h-3.5 w-3.5 text-white shrink-0" />
          <div className="sb-label flex flex-col leading-tight">
            <span className="text-xs font-bold text-white">Extra bankbestand toevoegen</span>
            <span className="text-xs text-teal-100">CSV/XLS, MT940, CAMT.053</span>
          </div>
        </button>
          )}
        </div>
      )}

      {/* v269 — "Laatste actie / Ongedaan maken" stond eerst bovenaan (v268); op verzoek nu hieronder,
          direct onder de Acties-knoppen (los van showActies, want een actie kan ook al ongedaan te
          maken zijn vóórdat er een actief jaar is). Bewust wit/opvallend i.p.v. de donkere
          zijbalkstijl, zodat het duidelijk als tijdelijke melding oogt. release19V2: zweeft nu (fixed) linksonder naast de
          zijbalk in plaats van er een extra blok in te zijn, zodat de zijbalk niet gaat scrollen. */}
      {lastActionSnapshot && !undoIngeklapt && createPortal(
        <div className={`fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))] ${collapsed ? "left-[84px]" : "left-[232px]"} z-[80] w-64 rounded-xl border-2 border-amber-300 bg-white shadow-lg p-2.5 flex flex-col gap-2`}>
          <div className="flex items-start justify-between gap-1">
            <p className="text-xs text-slate-600 leading-tight">
              Laatste actie: <strong>{lastActionSnapshot.label}</strong>
            </p>
            <button onClick={onDismissLastAction} className="text-slate-400 hover:text-slate-700 shrink-0">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <button onClick={onUndoLastAction} className="rounded-lg bg-teal-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-teal-800">
            Ongedaan maken
          </button>
        </div>
        , document.body)}

      <div className="flex-grow" />

      {/* Autosave-status, Help, Privacy */}
      <div className="flex flex-col gap-2.5 mt-3.5 pt-3 border-t border-white/10">
        {/* v305 (V27) — dossierbestand-status, bewust los van de autosave hieronder: de browseropslag is
            géén dossierbestand. Amber zodra er wijzigingen zijn die nog niet zijn geëxporteerd. */}
        {projectStatus?.hasData && (() => {
          const tijd = (d) => d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
          const { changes, lastExportAt, loadedName } = projectStatus;
          const dirty = changes > 0;
          const tekst = dirty
            ? `${changes} wijziging${changes === 1 ? "" : "en"} ${
                lastExportAt ? `sinds export ${tijd(lastExportAt)}` : loadedName ? "sinds het laden van het dossierbestand" : "· nog niet als dossierbestand opgeslagen"
              }`
            : lastExportAt
            ? `Dossierbestand opgeslagen ${tijd(lastExportAt)}`
            : loadedName
            ? "Dossierbestand geladen"
            : "Nog geen dossierbestand opgeslagen";
          return (
            <div
              className={`flex items-start gap-1.5 text-xs ${dirty ? "text-amber-300" : "text-slate-500"}`}
              title="Dossierbestand = het exportbestand (Dossier opslaan). Dit staat los van de automatische browseropslag hieronder."
            >
              {dirty ? <AlertCircle className="h-3 w-3 mt-0.5 shrink-0" /> : <FileSpreadsheet className="h-3 w-3 mt-0.5 shrink-0" />}
              <span className="sb-label">{tekst}</span>
            </div>
          );
        })()}
        {lastActionSnapshot && undoIngeklapt && (
          <button type="button" onClick={onUndoLastAction} title={`Laatste actie: ${lastActionSnapshot.label}`}
            className="sb-label flex items-start gap-1.5 text-left text-xs text-slate-400 hover:text-slate-200">
            <span aria-hidden="true">↶</span>
            <span className="underline decoration-dotted">Ongedaan maken: {lastActionSnapshot.label}</span>
          </button>
        )}
        {saveState && (
          <div className="sb-label flex items-start gap-1.5 text-xs text-slate-500 leading-snug" title="Automatisch opgeslagen op dit apparaat (in de browser) — dat is geen dossierbestand. Gebruik 'Dossier opslaan' voor een bestand.">
            {saveState === "saving" && (
              <>
                <Loader2 className="h-3 w-3 animate-spin" /> Opslaan op dit apparaat…
              </>
            )}
            {saveState === "saved" && (
              <>
                <Check className="h-3 w-3 text-emerald-400 mt-0.5 shrink-0" />
                <span>
                  Automatisch opgeslagen{lastSavedAt ? ` ${lastSavedAt.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" })}` : ""} · op dit apparaat
                </span>
              </>
            )}
            {saveState === "error" && (
              <>
                <AlertCircle className="h-3 w-3 text-rose-400" /> Opslaan mislukt
              </>
            )}
          </div>
        )}
        {/* Hulpmiddelen in één compacte icoonrij (was: vier losse regels) */}
        <div className="flex flex-wrap items-center gap-0.5 -mx-1">
          <IcoonKnop onClick={onZoek} label="Zoeken in transacties (Ctrl+K)" Icon={Search} />
          <IcoonKnop onClick={onBegrippen} label="Begrippen (uitleg vakwoorden)" Icon={BookOpen} />
          {projectStatus?.hasData && <IcoonKnop onClick={onOpenLog} label={`Wijzigingslog${logAantal ? ` (${logAantal})` : ""}`} Icon={ClipboardList} />}
          {onBeheer && <IcoonKnop onClick={onBeheer} label={`${beheerTeller > 0 ? `Gebruikers en rechten: ${beheerTeller} aanvra${beheerTeller === 1 ? "ag" : "gen"}` : "Gebruikers en rechten (beheer)"}${beheerMelding ? ` · ${beheerMelding}` : ""}`} Icon={Users} teller={beheerTeller} stip={!!beheerMelding} />}
          <IcoonKnop onClick={onToggleHelp} label="Help en uitleg" Icon={HelpCircle} />
          {onPasskey && <IcoonKnop onClick={onPasskey} label="Inloggen instellen (wachtwoord en passkey)" Icon={KeyRound} />}
          {/* beide-V1R0 — abonnementen bekijken en er een aanvragen (bijv. privé naast zakelijk) */}
          {onAbonnementen && <IcoonKnop onClick={onAbonnementen} label="Abonnementen (zakelijk en privé)" Icon={CreditCard} />}
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500" title={PRIVACY_TITEL}>
          <span className="w-[7px] h-[7px] rounded-full bg-emerald-400 shrink-0" />
          <span className="sb-label">{PRIVACY_LABEL}</span>
        </div>
        {ingelogdAls && <p className="sb-label text-xs leading-snug text-slate-400 break-all">Ingelogd als {ingelogdAls}</p>}
        {/* beide-V2R6 / V7R5 — welk abonnement je hebt; klikken opent de abonnementenpagina */}
        {abonnement?.length > 0 && (
          <div className="sb-label text-xs leading-snug text-slate-400">
            <span>Abonnement: </span>{abonnement.join(" · ")}
            {onAbonnementen && <> · <button type="button" onClick={onAbonnementen} style={{ minHeight: 0 }} className="underline hover:text-white">bekijken of wijzigen</button></>}
          </div>
        )}
        <p className="sb-label text-xs leading-snug text-slate-400" title={`Versie van de app: ${APP_RELEASE}`}>{orgName} · {APP_RELEASE}</p>
      </div>
      {sbTip && (
        <span role="tooltip" className="pointer-events-none fixed z-[100] -translate-y-1/2 rounded-lg bg-slate-900 px-3 py-1.5 text-[13px] font-semibold text-white shadow-xl ring-1 ring-white/20"
          style={{ left: sbTip.x, top: sbTip.y, maxWidth: 300 }}>
          {sbTip.text}
        </span>
      )}
    </div>
  );
}
