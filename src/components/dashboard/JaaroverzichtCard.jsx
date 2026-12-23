import { heeftKorPeriode, korHeelJaar, korTekstVoorJaar } from "../../tax/korPeriode.js";
import { eur } from "../../utils/amounts.js";

// Fase 1, dashboard-restyling (Stijl F) — de "Jaaroverzicht {jaar}"-kaart naast de "Wat deze app
// niet kan weten"-banner in het mockup-canvas: omzet/kosten/winst met een %-vergelijking t.o.v. het
// vorige jaar. Gebruikt dezelfde yearlySummaries-data die al bestond (voor de "Resultaat"-tegel en
// het Meerjarenoverzicht) — geen nieuwe berekening. De %-vergelijking wordt alleen getoond als ZOWEL
// het actieve als het vorige jaar "volledig" zijn (alle 4 kwartalen), anders is een trend niet
// betekenisvol (zelfde voorwaarde als het bestaande Meerjarenoverzicht al hanteert).
function pctDelta(current, previous) {
  if (previous == null || previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
}

function DeltaBadge({ pct }) {
  if (pct == null) return null;
  const positive = pct >= 0;
  return (
    <span className={`text-xs font-semibold ${positive ? "text-emerald-600" : "text-red-600"}`}>
      {positive ? "↑" : "↓"} {Math.abs(pct)}% t.o.v. vorig jaar
    </span>
  );
}

export default function JaaroverzichtCard({ year, summary, previousSummary, showTrend, onOpenDetails }) {
  // v273 — voorheen gaf een ontbrekende summary (o.a. geen data geladen) return null, waardoor de
  // hele kaart uit het standaard-dashboard verdween. Nu tonen we altijd de kaart, met €0,00-
  // placeholders en zonder trend-badges wanneer er nog geen data is.
  const hasSummary = !!summary;
  // V3R3 — controle 22-12 punt 2.7: de verkoop van de onderneming (goodwill) is geen omzet; apart getoond (telt wel in de winst).
  const verkoop = summary?.verkoopOnderneming || 0;
  const omzet = (summary?.zakelijkeInkomstenNetto ?? 0) - verkoop;
  const kosten = summary?.zakelijkeKostenNetto ?? 0;
  const winst = summary?.winstWv ?? summary?.winst ?? 0;
  const prevOmzet = previousSummary ? (previousSummary.zakelijkeInkomstenNetto ?? 0) - (previousSummary.verkoopOnderneming || 0) : undefined;
  const prevKosten = previousSummary?.zakelijkeKostenNetto;
  const prevWinst = previousSummary?.winstWv ?? previousSummary?.winst;
  // Bruto omzet (incl. BTW) en het effectieve BTW-tarief dat daarop is toegepast — ontbrak hier
  // nog helemaal (alleen de nette omzet excl. BTW stond hierboven als "Omzet"). zakelijkeInkomsten
  // (bruto, incl. BTW) en verschuldigdBtw komen uit dezelfde computeYearlySummary-berekening als
  // "Omzet"/"Kosten"/"Winst" hierboven — geen nieuwe berekening. Bij BTW-verlegd of gemengde
  // tarieven (9%/21% door elkaar) is dit het GEWOGEN GEMIDDELDE tarief over de hele omzet van het
  // jaar, niet per se één van de twee wettelijke tarieven zelf.
  const brutoOmzet = (summary?.zakelijkeInkomsten ?? 0) - verkoop;
  const verschuldigdBtwOmzet = summary?.verschuldigdBtw ?? 0;
  const btwTariefPct = hasSummary && omzet > 0 ? Math.round((verschuldigdBtwOmzet / omzet) * 100) : null;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-slate-900">Jaaroverzicht {year ?? ""}</h3>
        {onOpenDetails && hasSummary && (
          <button onClick={onOpenDetails} className="text-xs font-semibold text-teal-700 hover:underline">
            Bekijk details →
          </button>
        )}
      </div>
      {!hasSummary && (
        <p className="text-xs text-slate-500 -mt-1">Voeg een bankbestand toe of laad een dossier om cijfers te zien</p>
      )}
      <div className="grid grid-cols-3 gap-4">
        <div>
          <p className="text-xs text-slate-400">Omzet</p>
          <p className="text-lg font-bold text-slate-900">{eur(omzet)}</p>
          {hasSummary && showTrend && <DeltaBadge pct={pctDelta(omzet, prevOmzet)} />}
        </div>
        <div>
          <p className="text-xs text-slate-400">Kosten</p>
          <p className="text-lg font-bold text-slate-900">{eur(Math.abs(kosten))}</p>
          {hasSummary && showTrend && <DeltaBadge pct={pctDelta(Math.abs(kosten), Math.abs(prevKosten ?? 0) || null)} />}
        </div>
        <div>
          <p className="text-xs text-slate-400">Winst</p>
          <p className={`text-lg font-bold ${winst < 0 ? "text-red-600" : "text-slate-900"}`}>{eur(winst)}</p>
          {hasSummary && showTrend && <DeltaBadge pct={pctDelta(winst, prevWinst)} />}
        </div>
      </div>
      {hasSummary && Math.abs(verkoop) >= 0.5 && (
        <p className="-mt-1 text-xs text-slate-500">Verkoop onderneming <span className="font-semibold text-slate-700">{eur(verkoop)}</span>: niet in de omzet, wel in de winst.</p>
      )}
      {hasSummary && heeftKorPeriode() && korTekstVoorJaar(year) && !korHeelJaar(year) && (
        <p className="-mt-1 text-xs text-slate-500">{korTekstVoorJaar(year)}: kwartalen buiten de KOR rekenen met btw.</p>
      )}
      {hasSummary && (summary?.kia || 0) >= 0.5 && (
        <p className="-mt-1 text-xs text-slate-500">Investeringsaftrek (KIA) <span className="font-semibold text-slate-700">{eur(summary.kia)}</span>: gaat van de winst af voor de belasting.</p>
      )}
      {hasSummary && (
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-2 text-xs text-slate-400">
          <span>
            Bruto omzet (incl. BTW) <span className="font-semibold text-slate-600">{eur(brutoOmzet)}</span>
          </span>
          <span>
            BTW-tarief gebruikt <span className="font-semibold text-slate-600">{btwTariefPct != null ? `${btwTariefPct}%` : "—"}</span>
          </span>
        </div>
      )}
    </div>
  );
}
