import { flushSync } from "react-dom";
import { useEffect, useRef } from "react";
import { SectionCard } from "./SectionCard.jsx";
import IndicatieveAangifteCard from "./IndicatieveAangifteCard.jsx";
import IndicatieveVpbCard from "./IndicatieveVpbCard.jsx";
import { eur } from "../../utils/amounts.js";
import { heeftBedrag } from "../../tax/alBetaald.js";

import { KNOP_PIL } from "../ui/stijl.js";
// Fase 1, dashboard-restyling (Stijl F) — "Details en overzichten"-paneel onderaan het Overzicht-
// tabblad, met sub-tabs (Jaaroverzicht/Transacties/Categorieën/Activa/Leningen/Lease/BTW/
// Rapportages) zoals in het mockup-canvas. Dit paneel bouwt GEEN nieuwe interactieve tabellen na —
// het echte werk (transacties bewerken, categorieën instellen, leningdetails invullen) blijft op
// Controleren/Instellingen staan, exact zoals het al werkte. Elke sub-tab hier toont een korte,
// realistische samenvatting (uit dezelfde dashboardCards-data) plus een knop die naar de bijbehorende
// plek springt (dezelfde jumpToSection-functie als de rest van de app al gebruikt).

// dashboardCards-objecten dragen een `key`-veld (voor React-lijsten in SectionCardGrid) — dat mag
// nooit meegespreid worden in JSX (React reserveert `key` en waarschuwt anders), dus hier eruit
// gehaald vóór het doorgeven aan een los <SectionCard />.
function CardTile(card) {
  if (!card) return null;
  const { key, ...rest } = card;
  return <SectionCard {...rest} />;
}

function LinkOut({ label, onClick }) {
  return (
    <button
      onClick={onClick}
      className={KNOP_PIL}
    >
      {label} →
    </button>
  );
}


// V4R7 — Belastingdienst rekent in hele euro's: een verschil onder € 1 telt als voldaan.
function nogTekstBtw(nog, betaald) {
  if (nog != null && nog <= -1 && betaald > 0) return `${eur(Math.abs(nog))} meer betaald dan berekend`;
  return nogTekst(nog);
}

function nogTekst(nog) {
  if (nog == null || Math.abs(nog) < 1) return "niets meer te betalen";
  return nog < 0 ? `nog ${eur(Math.abs(nog))} terug te krijgen` : `nog ${eur(nog)} te betalen`;
}

function kwartaalSub(saldo, b) {
  if (!heeftBedrag(b)) return null;
  const open = saldo - b.bedrag;
  const wat = b.bedrag < 0 ? "ontvangen" : "betaald";
  if (Math.abs(open) < 1) return { sub: `${wat} volgens de bank ✓`, subKleur: "ok" };
  // Meer betaald dan de app berekent: geen "te ontvangen" beloven (de aangifte zelf kan anders zijn), alleen het verschil noemen.
  if (open < 0 && b.bedrag > 0) return { sub: `${wat} ${eur(Math.abs(b.bedrag))} · ${eur(Math.abs(open))} meer dan berekend` };
  return { sub: `${wat} ${eur(Math.abs(b.bedrag))} · nog ${eur(Math.abs(open))} ${open < 0 ? "te ontvangen" : "te betalen"}` };
}

function metBtwBetaald(card, bt) {
  const ob = bt?.alBetaald?.ob;
  if (!card || !ob || bt.btw == null) return card;
  const kw = [1, 2, 3, 4].map((k) => ob.kwartalen[k]);
  const extra = [];
  if (heeftBedrag(ob.zonderKwartaal)) {
    const z = ob.zonderKwartaal.bedrag;
    extra.push({ label: z < 0 ? "Ontvangen, kwartaal onbekend" : "Betaald, kwartaal onbekend", value: `${eur(Math.abs(z))} ${z < 0 ? "ontvangen" : "betaald"}`, kleur: z < 0 ? "ontvangen" : "betalen" });
  }
  const onb = bt.alBetaald.onbekend?.ob;
  if (heeftBedrag(onb)) {
    extra.push({ label: `In ${bt.jaar || "dit jaar"} ${onb.bedrag < 0 ? "ontvangen" : "betaald"}, belastingjaar onbekend (niet meegeteld)`, value: eur(Math.abs(onb.bedrag)), kleur: onb.bedrag < 0 ? "ontvangen" : "betalen" });
  }
  if (!kw.some(heeftBedrag) && !heeftBedrag(ob.zonderKwartaal)) return extra.length ? { ...card, lines: [...(card.lines || []), ...extra] } : card;
  const lines = (card.lines || []).map((l) => {
    const k = Number(String(l.label).replace(/^Q/, ""));
    const saldo = bt.alBetaald && card.saldoPerKwartaal ? card.saldoPerKwartaal[k - 1] : null;
    const s = saldo == null ? null : kwartaalSub(saldo, ob.kwartalen[k]);
    return s ? { ...l, ...s } : l;
  });
  extra.push(bt.nogBtw <= -1 && bt.betaaldBtw > 0
    ? { label: "Meer betaald dan berekend", value: eur(Math.abs(bt.nogBtw)), kleur: "ontvangen" }
    : { label: "Nog te betalen (na wat al betaald is)", value: nogTekst(bt.nogBtw).replace(/^nog /, ""), kleur: bt.nogBtw <= -1 ? "ontvangen" : "betalen" });
  return { ...card, lines: [...lines, ...extra] };
}

export default function DetailsPanel({
  year,
  cardsByKey,
  aannamesCard,
  dashboardAangifteIndicatie,
  rechtsvorm,
  vpbIndicatie,
  vpbBreakdown,
  omzetBreakdown,
  holdingCard,
  belastingTotaal,
  winst,
  previousWinst,
  showTrend,
  onShowFullCalculation,
  zakCount,
  priCount,
  onJump, herkenningsregelsCount,
  years = [], onSelectYear, keuzelijsten = null,
}) {
  // Veegbeweging (links/rechts) wisselt van jaar. De inhoud schuift tijdens het vegen mee met je vinger; bij
  // loslaten na een duidelijke veeg schuift hij weg en komt het andere jaar rustig van de andere kant binnen,
  // anders veert hij terug. Bewust voorzichtig: een veeg die begint in iets wat zelf zijdelings kan scrollen
  // (brede tabel, tabbladenrij) of in een invoerveld telt niet mee, en omhoog/omlaag scrollen blijft ongemoeid.
  const contentRef = useRef(null);
  const panelRef = useRef(null);
  const drag = useRef(null); // { x, y, mode: null | "h" | "v", dx }
  const kanVegen = years.length > 1 && typeof onSelectYear === "function";
  const zijdelingsScrollbaar = (el) => {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      if (n.scrollWidth > n.clientWidth + 2) {
        const ox = getComputedStyle(n).overflowX;
        if (ox === "auto" || ox === "scroll") return true;
      }
    }
    return false;
  };
  const doelJaar = (dx) => { const i = years.indexOf(year); return i < 0 ? undefined : (dx < 0 ? years[i + 1] : years[i - 1]); }; // veeg naar links = volgend jaar
  const zet = (el, transform, opacity, transition) => { el.style.transition = transition; el.style.transform = transform; el.style.opacity = opacity; };
  const terugveren = () => { const el = contentRef.current; if (el) zet(el, "none", "1", "transform .18s ease-out, opacity .18s ease-out"); };
  const onTouchStart = (e) => {
    drag.current = null;
    if (!kanVegen || e.touches.length !== 1) return;
    const t = e.target;
    if (!contentRef.current?.parentElement?.contains(t)) return; // alleen een veeg binnen het inhoudsvenster, niet op de kop/tabbladen
    if (t.closest && t.closest("input, select, textarea")) return;
    if (zijdelingsScrollbaar(t)) return;
    drag.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, mode: null, dx: 0 };
    const el = contentRef.current; if (el) zet(el, "none", "1", "none");
  };
  const onTouchMove = (e) => {
    const d = drag.current; const el = contentRef.current;
    if (!d || !el || !e.touches.length) return;
    const dx = e.touches[0].clientX - d.x, dy = e.touches[0].clientY - d.y;
    if (d.mode === null) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      d.mode = Math.abs(dx) > Math.abs(dy) * 1.4 ? "h" : "v";
    }
    if (d.mode !== "h") return;
    if (e.cancelable) e.preventDefault(); // voorkomt dat Safari/iPadOS de beweging overneemt (terug-gebaar, rubberband)
    d.dx = dx;
    const heeftDoel = doelJaar(dx) != null;
    const factor = heeftDoel ? 0.8 : 0.2; // aan het eerste/laatste jaar zwaar tegenhouden
    el.style.transform = `translateX(${dx * factor}px)`;
    el.style.opacity = String(heeftDoel ? Math.max(0.4, 1 - Math.abs(dx) / 450) : 1);
  };
  const onTouchCancel = () => { drag.current = null; terugveren(); };
  const onTouchEnd = () => {
    const d = drag.current; drag.current = null;
    const el = contentRef.current;
    if (!d || !el) return;
    if (d.mode !== "h") { terugveren(); return; }
    const naar = doelJaar(d.dx);
    if (Math.abs(d.dx) < 80 || naar == null) { terugveren(); return; }
    const uit = d.dx < 0 ? -70 : 70;
    zet(el, `translateX(${uit}px)`, "0", "transform .13s ease-in, opacity .13s ease-in");
    setTimeout(() => {
      // Synchroon renderen terwijl het blok onzichtbaar is: de zware herberekening zit zo niet midden in de animatie.
      flushSync(() => onSelectYear(naar));
      zet(el, `translateX(${-uit}px)`, "0", "none");
      requestAnimationFrame(() => requestAnimationFrame(() => zet(el, "none", "1", "transform .24s ease-out, opacity .24s ease-out")));
    }, 130);
  };
  // Native listeners (touchmove niet-passief), anders mag preventDefault niet en neemt Safari de veeg halverwege over.
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return undefined;
    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchCancel, { passive: true });
    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchCancel);
    };
  });
  // Voorkomt dat een veeg naar rechts door de browser als "pagina terug" wordt opgevat zolang dit paneel in beeld is.
  useEffect(() => {
    if (!kanVegen) return undefined;
    const vorig = document.documentElement.style.overscrollBehaviorX;
    document.documentElement.style.overscrollBehaviorX = "none";
    return () => { document.documentElement.style.overscrollBehaviorX = vorig; };
  }, [kanVegen]);
  const aanraking = typeof window !== "undefined" && "ontouchstart" in window;
  const jaarIdx = years.indexOf(year);
  // V4R7 — Boska 23-12: per kwartaal wat volgens de bank al betaald of ontvangen is (betalingskenmerk / teruggaaf-omschrijving).
  const btwQuarters = metBtwBetaald(cardsByKey.btwQuarters, belastingTotaal);

  return (
    <div className="rounded-paneel border border-slate-200 bg-white shadow-sm" ref={panelRef} data-testid="details-panel">
      <div className="px-5 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 mb-2">
          <h3 className="text-sm font-bold text-slate-900 mr-1">
            Details en overzichten
            {kanVegen && aanraking && (
              <span className="ml-2 text-micro font-normal text-slate-400" title="Veeg naar links of rechts om van jaar te wisselen">
                {jaarIdx > 0 ? "‹ " : ""}veeg voor ander jaar{jaarIdx >= 0 && jaarIdx < years.length - 1 ? " ›" : ""}
              </span>
            )}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <LinkOut label="Meerjarenoverzicht" onClick={() => onJump("meerjaren")} />
            {/* release31V6 — "Inkomen per maand" staat al in het linker menu; "Herkenningsregels" is een instelling
                (Instellingen → Automatisering), geen overzicht van het jaar. */}
            <LinkOut label="Onderbouwing" onClick={() => onJump("onderbouwing")} />
            {/* beide-V8R0 — wens Boska 27-10: het losse geldstroomoverzicht (PDF/HTML/Print) voegde niets toe naast de
                rapporten; alleen het Excel-bestand met alle boekingen en hun indeling blijft, als controlebestand. */}
            <LinkOut label="Controlebestand (Excel)" onClick={() => onJump("excel")} />
          </div>
        </div>
      </div>

      <div style={{ overflowX: "clip" }}>
      <div ref={contentRef} className="border-t border-slate-100 p-5" style={{ willChange: "transform" }}>
        {/* v273 — voorheen werd dit hele paneel niet gerenderd zolang er geen activeYear was; nu
            toont het altijd de kop + sub-tabs, met deze neutrale lege-staat als body i.p.v. content
            die uitgaat van bestaande jaardata (zakCount/priCount/cardsByKey e.d.). */}
        {!year ? (
          <p className="text-sm text-slate-500">Voeg een bankbestand toe of laad een eerder opgeslagen dossier (links bij "Dossier") om deze gegevens te zien.</p>
        ) : (
          <>
        {(
          rechtsvorm === "bv" ? (
            // v282 — BV kent geen IB/Zvw-indicatie (dat bestaat alleen in de IB), maar wél een
            // eigen indicatieve Vpb-berekening plus (als er een holding is) de holding-boekingen
            // voor het actieve jaar — zelfde opzet als de zzp-kant hieronder.
            <div className="grid md:grid-cols-2 gap-4 items-start">
              <IndicatieveVpbCard
                year={year}
                winst={winst}
                vpbIndicatie={vpbIndicatie}
                breakdown={vpbBreakdown}
                showTrend={showTrend}
                prevWinst={previousWinst}
                onShowFullCalculation={onShowFullCalculation}
              />
              <div className="flex flex-col gap-4">
                {CardTile(holdingCard)}
                {keuzelijsten}
                {CardTile(btwQuarters)}
              </div>
            </div>
          ) : dashboardAangifteIndicatie ? (
            <div className="grid md:grid-cols-2 gap-4 items-start">
              <IndicatieveAangifteCard
                year={year}
                winst={winst}
                indicatie={dashboardAangifteIndicatie}
                breakdown={omzetBreakdown}
                showTrend={showTrend}
                prevWinst={previousWinst}
                onShowFullCalculation={onShowFullCalculation}
                alBetaald={belastingTotaal?.alBetaald}
              />
              <div className="flex flex-col gap-4">
                {keuzelijsten}
                {CardTile(btwQuarters)}
              </div>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4 items-start">{keuzelijsten}{CardTile(btwQuarters)}</div>
          )
        )}

        {belastingTotaal && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-paneel border border-slate-200 bg-slate-50 px-4 py-3">
            <div>
              <p className="text-sm font-bold text-slate-900">Jaarlijks te betalen / terug te krijgen {year}</p>
              <p className="text-klein text-slate-500">
                {belastingTotaal.delen.map((d) => `${d.label} ${eur(d.bedrag)}`).join(" + ")} · indicatief
              </p>
            </div>
            <p className="text-lg font-bold text-slate-900">
              {eur(Math.abs(belastingTotaal.totaal))}{" "}
              <span className="text-xs font-semibold text-slate-500">{belastingTotaal.totaal < 0 ? "terug te krijgen" : "te betalen"}</span>
            </p>
            {Math.abs(belastingTotaal.betaaldJaar || 0) >= 0.005 && (
              <p className="basis-full text-klein text-slate-600" data-testid="jaarregel-al-betaald">
                Al {belastingTotaal.betaaldJaar < 0 ? "teruggekregen" : "betaald"} volgens de bank {eur(Math.abs(belastingTotaal.betaaldJaar))}{" · "}
                <span className="font-semibold text-slate-800">{nogTekst(belastingTotaal.nogJaar)}</span>
              </p>
            )}
            {belastingTotaal.btw != null && (
              <p className="basis-full text-klein text-slate-500 border-t border-slate-200 pt-2 mt-1">
                Daarnaast, per kwartaal aangegeven en los van het jaarbedrag: BTW-saldo {year}{" "}
                <span className="font-semibold text-slate-700">{eur(Math.abs(belastingTotaal.btw))} {belastingTotaal.btw < 0 ? "terug te krijgen" : "te betalen"}</span>
                {Math.abs(belastingTotaal.betaaldBtw || 0) >= 0.005 && (
                  <>; al {belastingTotaal.betaaldBtw < 0 ? "ontvangen" : "betaald"} {eur(Math.abs(belastingTotaal.betaaldBtw))},{" "}
                    <span className="font-semibold text-slate-700">{nogTekstBtw(belastingTotaal.nogBtw, belastingTotaal.betaaldBtw)}</span></>
                )}
              </p>
            )}
          </div>
        )}

          </>
        )}
      </div>
      </div>
    </div>
  );
}
