// V4R8 — onderhoud (Boska 23-12): vaste stappenbalk op Controleren/Instellingen en de melding na een jaarwissel. Letterlijk uit App.jsx gehaald; alle waarden komen als props binnen.
import { korteJaren } from "../../utils/normalization.js";

export default function Stappenbalk({ activeTab, alleStappen, controlerenBadge, eenvoudigActief, instellingenBadge, jaarMelding, maxStappen, openOvergeslagen, overgeslagenStappen, setActiveTab, setActiveYear, setJaarMelding, setOvergeslagenStappen, stapOverslaan, stappenKlaar, volgendeStap }) {
  return (
    <>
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
    </>
  );
}
