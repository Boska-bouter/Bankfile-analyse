import { flushSync } from "react-dom";
import { useEffect, useRef } from "react";
import { SectionCard } from "./SectionCard.jsx";
import IndicatieveAangifteCard from "./IndicatieveAangifteCard.jsx";
import IndicatieveVpbCard from "./IndicatieveVpbCard.jsx";
import { eur } from "../../utils/amounts.js";
import { heeftBedrag } from "../../tax/alBetaald.js";
import AlBetaaldLijst from "./AlBetaaldLijst.jsx";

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
// V4R9 — mockup Boska 24-12: "nog te betalen" (na wat volgens de bank al betaald is) is overal het hoofdbedrag.
function openTekst(open, betaald) {
  if (open == null) return "";
  if (Math.abs(open) < 1) return "niets meer te betalen";
  if (open < 0 && betaald > 0) return `${eur(Math.abs(open))} meer betaald dan berekend`;
  return open < 0 ? `${eur(Math.abs(open))} nog te ontvangen` : `${eur(open)} nog te betalen`;
}
const openKleur = (open) => (open != null && open < 1 ? "ontvangen" : "betalen");

const BD = /belastingdienst/i;
function boekingTekst(tx) {
  const d = tx.date instanceof Date ? tx.date : tx.date ? new Date(tx.date) : null;
  const datum = d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("nl-NL", { day: "numeric", month: "numeric", year: "numeric" }) : "";
  const wie = String(tx.counterparty || "").trim();
  const van = !wie ? "" : BD.test(wie) ? (tx.amount > 0 ? " van de Belastingdienst" : " aan de Belastingdienst") : `${tx.amount > 0 ? " van" : " aan"} ${wie} (niet de Belastingdienst)`;
  return `${tx.amount > 0 ? "Ontvangen" : "Betaald"} ${datum}${van}`;
}

function kwartaalRegel(l, saldo, b) {
  const betaald = heeftBedrag(b) ? b.bedrag : 0;
  const open = saldo - betaald;
  const wat = betaald < 0 ? "ontvangen" : "betaald";
  const sub = `berekend ${eur(Math.abs(saldo))}${saldo < -0.005 ? " terug" : ""} · ${heeftBedrag(b) ? `${wat} ${eur(Math.abs(betaald))}` : "nog niets betaald of ontvangen"}`;
  return { ...l, value: openTekst(open, betaald), kleur: openKleur(open), sub };
}

function metBtwBetaald(card, bt) {
  const ob = bt?.alBetaald?.ob;
  if (!card || !ob || bt.btw == null) return card;
  const extra = [];
  if (heeftBedrag(ob.zonderKwartaal)) {
    const z = ob.zonderKwartaal.bedrag;
    extra.push({ label: z < 0 ? "Ontvangen, kwartaal onbekend" : "Betaald, kwartaal onbekend", value: `${eur(Math.abs(z))} ${z < 0 ? "ontvangen" : "betaald"}`, kleur: z < 0 ? "ontvangen" : "betalen" });
  }
  // V4R9 — Boska 24-12: per boeking datum en afzender, zodat duidelijk is welke boeking het is (bijv. € 4.500 van een eigen rekening).
  for (const tx of ob.aangenomen?.boekingen || []) {
    extra.push({ label: `${boekingTekst(tx)}, zonder jaar: voorlopig ${bt.jaar} (bevestigen in Controleren)`, value: `${eur(Math.abs(tx.amount))} ${tx.amount > 0 ? "ontvangen" : "betaald"}`, kleur: tx.amount > 0 ? "ontvangen" : "betalen" });
  }
  for (const tx of bt.alBetaald.onbekend?.ob?.boekingen || []) {
    extra.push({ label: `${boekingTekst(tx)}, zonder jaar: telt nog niet mee (jaar kiezen in Controleren)`, value: `${eur(Math.abs(tx.amount))} ${tx.amount > 0 ? "ontvangen" : "betaald"}` });
  }
  const lines = (card.lines || []).map((l) => {
    const k = Number(String(l.label).replace(/^Q/, ""));
    const saldo = card.saldoPerKwartaal ? card.saldoPerKwartaal[k - 1] : null;
    return saldo == null ? l : kwartaalRegel(l, saldo, ob.kwartalen[k]);
  });
  return { ...card, value: openTekst(bt.nogBtw, bt.betaaldBtw), valueKleur: openKleur(bt.nogBtw), lines: [...lines, ...extra] };
}

// V4R9 — mockup Boska 24-12: één jaaroverzicht met per belasting berekend, al betaald (bank) en nog te betalen, plus totaal.
// btw: meer betaald dan berekend (de aangifte kan anders zijn); IB/Zvw: terug bij de definitieve aanslag.
function nogCel(open, betaald, btw = false) {
  if (Math.abs(open) < 1) return <span className="text-emerald-700">€ 0,00</span>;
  if (open < 0) return <span className="text-emerald-700">{eur(Math.abs(open))} {btw && betaald > 0 ? "meer betaald" : "terug"}</span>;
  return eur(open);
}
function JaarOverzichtBelasting({ year, bt, rechtsvorm }) {
  const ab = bt.alBetaald;
  const rijen = rechtsvorm === "bv"
    ? [{ label: "Vennootschapsbelasting", berekend: bt.delen[0]?.bedrag || 0, betaald: null }]
    : [
        { label: "Inkomstenbelasting", berekend: bt.delen[0]?.bedrag || 0, betaald: ab ? ab.ib.bedrag : 0 },
        { label: "Zvw-bijdrage", berekend: bt.delen[1]?.bedrag || 0, betaald: ab ? ab.zvw.bedrag : 0 },
      ];
  if (bt.btw != null) rijen.push({ label: "Btw (4 kwartalen)", berekend: bt.btw, betaald: bt.betaaldBtw || 0, btw: true });
  const som = (f) => rijen.reduce((a, r) => a + (f(r) || 0), 0);
  const tot = { berekend: som((r) => r.berekend), betaald: som((r) => r.betaald) };
  tot.open = tot.berekend - tot.betaald;
  // Foutenreview V5R0: alleen boekingen van soorten die in de tabel staan (BV: geen IB/Zvw; KOR-jaar: geen btw).
  const metIbZvw = rechtsvorm !== "bv", metOb = bt.btw != null;
  const boekingen = ab ? [...(metIbZvw ? [...ab.ib.boekingen, ...ab.zvw.boekingen] : []), ...(metOb ? [...[1, 2, 3, 4].flatMap((k) => ab.ob.kwartalen[k].boekingen), ...ab.ob.zonderKwartaal.boekingen, ...(ab.ob.aangenomen?.boekingen || [])] : [])] : [];
  const onbekend = ab ? [...(metIbZvw ? [...ab.onbekend.ib.boekingen, ...ab.onbekend.zvw.boekingen] : []), ...(metOb ? ab.onbekend.ob.boekingen : [])] : [];
  const cel = "py-2 px-2 text-right tabular-nums whitespace-nowrap";
  return (
    <div className="mt-4 rounded-paneel border border-slate-200 bg-slate-50 px-4 py-3" data-testid="jaaroverzicht-belasting">
      <p className="text-sm font-bold text-slate-900">Jaaroverzicht belasting {year}</p>
      <p className="text-klein text-slate-500">Al betaald = wat volgens de bank over {year} is betaald (min teruggaven), ook als dat later is gebeurd. Indicatief.</p>
      <table className="mt-2 w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs text-slate-500">
            <th className="py-1.5 px-2 text-left font-semibold">Belasting over {year}</th>
            <th className="py-1.5 px-2 text-right font-semibold">Berekend</th>
            <th className="py-1.5 px-2 text-right font-semibold">Al betaald (bank)</th>
            <th className="py-1.5 px-2 text-right font-semibold">Nog te betalen</th>
          </tr>
        </thead>
        <tbody>
          {rijen.map((r) => (
            <tr key={r.label} className="border-b border-slate-100">
              <td className="py-2 px-2 text-slate-700">{r.label}</td>
              <td className={`${cel} text-slate-600`}>{eur(r.berekend)}</td>
              <td className={`${cel} text-slate-600`}>{r.betaald == null ? "—" : `${eur(Math.abs(r.betaald))}${r.betaald < -0.005 ? " terug" : ""}`}</td>
              <td className={`${cel} font-semibold text-slate-900`}>{nogCel(r.berekend - (r.betaald || 0), r.betaald || 0, r.btw)}</td>
            </tr>
          ))}
          <tr>
            <td className="pt-3 px-2 font-bold text-slate-900">Totaal</td>
            <td className={`${cel} pt-3 font-bold text-slate-700`}>{eur(tot.berekend)}</td>
            <td className={`${cel} pt-3 font-bold text-slate-700`}>{eur(Math.abs(tot.betaald))}{tot.betaald < -0.005 ? " terug" : ""}</td>
            <td className={`${cel} pt-3 text-lg font-bold text-slate-900`} data-testid="jaaroverzicht-nog">{nogCel(tot.open, tot.betaald)}</td>
          </tr>
        </tbody>
      </table>
      {/* V5R0 — Boska 24-12: melding onder de tabel (niet los ernaast); de lijst toont het volledige afschrift per boeking. */}
      {onbekend.length > 0 && (
        <p className="mt-2 text-xs text-amber-800">{onbekend.length === 1 ? "1 boeking" : `${onbekend.length} boekingen`} zonder belastingjaar: telt nog niet mee, jaar kiezen in Controleren (Aanvullende controles).</p>
      )}
      <div className="mt-1">
        <AlBetaaldLijst boekingen={boekingen} onbekend={onbekend} herkomst={ab?.herkomst || {}} />
      </div>
    </div>
  );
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

        {belastingTotaal && <JaarOverzichtBelasting year={year} bt={belastingTotaal} rechtsvorm={rechtsvorm} />}

          </>
        )}
      </div>
      </div>
    </div>
  );
}
