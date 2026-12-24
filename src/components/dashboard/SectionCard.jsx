import { SubkaartDicht } from "../shared/subkaart.js";
import JaarSwipe from "../shared/JaarSwipe.jsx";
import HelpHint from "../shared/HelpHint.jsx";
import { metBegrippen } from "../shared/Begrip.jsx";
import { metBolletjes } from "../shared/StatusDot.jsx";

// Restyling (fase 1) van de dashboardtegel: zelfde databron/contract als DashboardOverview.jsx
// ({key,title,value|lines,subtitle,tone,actionLabel,icon,onClick,hint}), nieuwe kaartstijl zoals
// het goedgekeurde mockup-canvas (Stijl F): afgeronde witte kaart, zachtere kleuren, actieknop
// onderin i.p.v. de hele kaart als knop.
// Fase 3 — `expandable`/`expanded`/`children` (uitklappen naar het volledige onderliggende paneel
// i.p.v. ernaartoe springen) worden nu gebruikt. Belangrijk: het uitgeklapte paneel (`children`) kan
// zelf knoppen/velden/dropdowns bevatten (bijv. BTW-tarieven, categorieregels) — die mogen NIET
// genest zitten in de klikbare kaart-knop (ongeldige/onvoorspelbare HTML, geneste <button>s). Alleen
// de kop (titel/waarde/regels/actieknop-label) zit daarom in de klikbare knop; het uitgeklapte
// paneel staat er als aparte, gewone sectie naast/onder, buiten die knop.
export const TONE = {
  ok: { border: "border-emerald-200", bg: "bg-emerald-50", dot: "bg-emerald-500", text: "text-emerald-700" },
  attention: { border: "border-amber-300", bg: "bg-amber-50", dot: "bg-amber-500", text: "text-amber-700" },
  neutral: { border: "border-slate-200", bg: "bg-slate-100", dot: "bg-slate-300", text: "text-slate-700" },
  risk: { border: "border-red-300", bg: "bg-red-50", dot: "bg-red-500", text: "text-red-700" },
};

// nieuw-V3R1 — saldo-kleur los van de kaarttoon: ontvangen groen, betalen donker (wens Boska 11-11: oranje "te ontvangen" las als betalen).
const KLEUR_SALDO = { ontvangen: "text-emerald-700", betalen: "text-slate-800" };
const BADGE_SALDO = { ontvangen: "bg-emerald-600 text-white", betalen: "bg-slate-700 text-white" };

export function SectionCard({ title, icon, value, lines, subtitle, tone = "neutral", actionLabel, onClick, hint, expanded, children, helpChapter, onOpenHelp, inGrid, secondaryAction, valueKleur }) {
  const t = TONE[tone] || TONE.neutral;
  const clickable = !!onClick;
  const Wrapper = clickable ? "button" : "div";
  return (
    <div
      className={`relative rounded-paneel border ${t.border} bg-white p-4 flex flex-col gap-2.5 shadow-sm transition-colors ${
        clickable ? "hover:border-slate-300" : ""
      } ${expanded ? "ring-2 ring-teal-600/40" : ""}`}
    >
      {/* v301 — op verzoek: "? uitleg" ook rechtsbovenin op de kaarten hier (Controleren/Instellingen-
          mini-dashboard), niet alleen in de uitgeklapte panelen eronder. Staat als eigen element BUITEN
          de <Wrapper> hieronder (die vaak zelf een <button> is, zie hierboven "onClick") — een
          <button> binnen een <button> is ongeldige/onvoorspelbare HTML (zie ook de toelichting in
          ClassificationConfidencePanel.jsx), dus dit zit hier als losstaand, absoluut gepositioneerd
          knopje in de hoek in plaats van inline in de titelregel. */}
      {helpChapter && onOpenHelp && (
        <div className="absolute top-3 right-3 z-10">
          <HelpHint chapter={helpChapter} onOpen={onOpenHelp} label="" />
        </div>
      )}
      <Wrapper
        type={clickable ? "button" : undefined}
        onClick={onClick}
        title={hint}
        className={`text-left flex-1 flex flex-col gap-2.5 ${clickable ? "cursor-pointer" : ""}`}
      >
        <div className="flex items-center gap-2">
          <div className={`rounded-full ${t.bg} flex items-center justify-center text-sm shrink-0`} style={{ width: 26, height: 26 }}>
            {icon}
          </div>
          <span className={`flex-grow text-basis font-bold leading-snug text-slate-900 ${helpChapter ? "pr-4" : ""}`}>{title}</span>
          {/* v284 — voorheen verborgen zodra een kaart ook `lines` toont (elke kaart met `lines` zette
              tot nu toe geen top-level `value`, dus dit veranderde tot nu toe niets) — "BTW-kwartalen"
              wil nu juist wél een badge (het jaartotaal) tonen NAAST de per-kwartaal regels. */}
          {value != null && (
            <span className={`text-xs font-bold rounded-full px-2 py-0.5 whitespace-nowrap ${valueKleur ? BADGE_SALDO[valueKleur] : tone === "neutral" ? "bg-slate-200 text-slate-600" : `${t.dot} text-white`}`}>
              {value}
            </span>
          )}
        </div>

        {lines && (
          <div className="flex flex-col gap-1.5">
            {lines.map((l) => (
              <div key={l.label} className="flex justify-between items-baseline gap-2">
                <span className="text-klein text-slate-500">{metBegrippen(l.label)}</span>
                <span className="flex flex-col items-end text-right">
                  <span className={`text-basis font-semibold ${l.kleur ? KLEUR_SALDO[l.kleur] : t.text}`}>{metBolletjes(l.value)}</span>
                  {/* V4R7 — tweede regel onder het bedrag (bijv. al betaald volgens de bank) */}
                  {l.sub && <span className={`text-klein ${l.subKleur === "ok" ? "text-emerald-700" : "text-slate-500"}`}>{l.sub}</span>}
                </span>
              </div>
            ))}
          </div>
        )}
        {/* v286 — voorheen alleen getoond als er GEEN `lines` waren; sommige kaarten (Dossierstatus,
            Bestanden geladen) zetten beide en willen de subtitle als extra toelichting ónder de
            regels tonen (bijv. of zakelijk/privé-overboekingen matchen), niet in plaats ervan. */}
        {subtitle && <p className="text-klein text-slate-500 leading-snug">{metBolletjes(subtitle)}</p>}

        {actionLabel && <div className={`mt-auto text-center rounded-full py-1.5 text-klein font-bold ${t.bg} ${t.text}`}>{actionLabel}{/[↑↓]$/.test(actionLabel) ? "" : " →"}</div>}
      </Wrapper>

      {/* Tweede, losse knop onder de kaart (staat bewust buiten de <Wrapper>-knop: geen knop in een knop). */}
      {secondaryAction && (
        <button type="button" onClick={secondaryAction.onClick} className="rounded-full border border-slate-300 bg-white py-1.5 text-klein font-bold text-slate-700 hover:bg-slate-50">
          {secondaryAction.label}
        </button>
      )}

      {/* v312 (V33) — de uitgeklapte inhoud staat niet meer in de kaart zelf (die de overige kaarten naar
          beneden duwde) maar in SectionCardGrid, onder het hele rooster van kaarten. */}
      {!inGrid && expanded && children && <div className="pt-1 mt-1 border-t border-slate-100">{children}</div>}
    </div>
  );
}

// Rendert een set dashboardCards (zelfde array als voorheen aan DashboardOverview gegeven) als
// een grid van SectionCard-tegels, met dezelfde grid-stijl (afronding/kleuren) als het Overzicht-
// mockup. `title` is optioneel — op Overzicht wordt de titel nu getoond via DashboardHeader.
export default function SectionCardGrid({ title, cards, onOpenHelp, swipe }) {
  if (!cards || cards.length === 0) return null;
  return (
    <section className="space-y-3">
      {title && <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400">{title}</h2>}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
        {cards.map((card) => (
          <SectionCard
            key={card.key}
            title={card.title}
            icon={card.icon}
            value={card.value}
            lines={card.lines}
            subtitle={card.subtitle}
            tone={card.tone}
            actionLabel={card.actionLabel}
            onClick={card.onClick}
            hint={card.hint}
            expanded={card.expanded}
            helpChapter={card.helpChapter}
            onOpenHelp={onOpenHelp}
            inGrid
          />
        ))}
      </div>
      {cards.filter((c) => c.expanded && c.expandedContent).map((card) => (
        <div key={`open-${card.key}`} data-paneel={card.key} className="rounded-paneel border border-slate-200 bg-white p-4 shadow-sm">
          <h3 className="text-basis font-bold text-slate-900 mb-3">{card.title}</h3>
          <SubkaartDicht.Provider value={true}>
            {swipe ? <JaarSwipe years={swipe.years} year={swipe.year} onSelectYear={swipe.onSelectYear}>{card.expandedContent}</JaarSwipe> : card.expandedContent}
          </SubkaartDicht.Provider>
        </div>
      ))}
    </section>
  );
}
