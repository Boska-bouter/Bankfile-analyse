// V3R5 — mockup V3R5 (akkoord Boska 22-12): bij "KOR: ja" de periode. Aanmelden en afmelden gaan per kwartaal; bij overschrijding
// van de omzetgrens stopt de KOR direct op de datum van die verkoop. Zonder periode geldt de KOR voor alle jaren (zoals vóór V3R5).
import { normaliseerKorPeriode } from "../../tax/korPeriode.js";

const selCls = "rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm";

export default function KorPeriodeVraag({ korPeriode, setKorPeriode, jaren = [] }) {
  const p = normaliseerKorPeriode(korPeriode);
  const alleJaren = !!korPeriode?.alleJaren;
  const lijst = [...new Set([...(jaren || []), p?.vanafJaar, p?.totJaar, p?.totDatum ? Number(p.totDatum.slice(0, 4)) : null, new Date().getFullYear()]
    .map(Number).filter((j) => Number.isFinite(j) && j > 1990))].sort((a, b) => a - b);
  const jaarOpties = lijst.length ? lijst : [new Date().getFullYear()];
  const eerste = jaarOpties[0];
  const laatste = jaarOpties[jaarOpties.length - 1];
  const zet = (wijziging) => setKorPeriode({ ...(p || { vanafJaar: eerste, vanafKwartaal: 1, totSoort: "nog" }), ...wijziging });
  return (
    <div className="mt-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="w-28 shrink-0">Vanaf:</span>
        <select aria-label="KOR vanaf jaar" className={selCls} value={p ? p.vanafJaar : alleJaren ? "alle" : ""} onChange={(e) => {
          const v = e.target.value;
          if (v === "alle") setKorPeriode({ alleJaren: true });
          else if (v) zet({ vanafJaar: Number(v) });
          else setKorPeriode(null);
        }}>
          <option value="">nog niet ingevuld</option>
          <option value="alle">alle jaren van het dossier</option>
          {jaarOpties.map((j) => <option key={j} value={j}>{j}</option>)}
        </select>
        {p && (
          <select aria-label="KOR vanaf kwartaal" className={selCls} value={p.vanafKwartaal} onChange={(e) => zet({ vanafKwartaal: Number(e.target.value) })}>
            {[1, 2, 3, 4].map((k) => <option key={k} value={k}>kwartaal {k}</option>)}
          </select>
        )}
      </div>
      {p && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="w-28 shrink-0">Tot wanneer:</span>
          <select aria-label="KOR tot wanneer" className={selCls} value={p.totSoort} onChange={(e) => {
            const v = e.target.value;
            if (v === "afgemeld") zet({ totSoort: "afgemeld", totJaar: p.totJaar || laatste, totKwartaal: p.totKwartaal || 4, totDatum: null });
            else if (v === "grens") zet({ totSoort: "grens", totDatum: p.totDatum || `${laatste}-07-01`, totJaar: null, totKwartaal: null });
            else zet({ totSoort: "nog", totJaar: null, totKwartaal: null, totDatum: null });
          }}>
            <option value="nog">nog steeds</option>
            <option value="afgemeld">afgemeld, tot en met kwartaal …</option>
            <option value="grens">omzetgrens overschreden op datum …</option>
          </select>
          {p.totSoort === "afgemeld" && (
            <>
              <select aria-label="KOR tot en met jaar" className={selCls} value={p.totJaar} onChange={(e) => zet({ totJaar: Number(e.target.value) })}>
                {jaarOpties.map((j) => <option key={j} value={j}>{j}</option>)}
              </select>
              <select aria-label="KOR tot en met kwartaal" className={selCls} value={p.totKwartaal} onChange={(e) => zet({ totKwartaal: Number(e.target.value) })}>
                {[1, 2, 3, 4].map((k) => <option key={k} value={k}>kwartaal {k}</option>)}
              </select>
            </>
          )}
          {p.totSoort === "grens" && (
            <input type="date" aria-label="Datum omzetgrens overschreden" className={selCls} value={p.totDatum || ""} onChange={(e) => e.target.value && zet({ totDatum: e.target.value })} />
          )}
        </div>
      )}
      {p && (() => {
        const begin = `${p.vanafJaar}-${String((p.vanafKwartaal - 1) * 3 + 1).padStart(2, "0")}-01`;
        const eind = p.totSoort === "afgemeld" ? `${p.totJaar}-${String(p.totKwartaal * 3).padStart(2, "0")}-28` : p.totSoort === "grens" ? p.totDatum : null;
        return eind && eind <= begin ? <p className="text-xs font-semibold text-rose-700">Het einde ligt vóór het begin: zo geldt de KOR in geen enkel kwartaal. Pas "vanaf" of "tot wanneer" aan.</p> : null;
      })()}
      <p className="text-xs text-slate-500">
        {p
          ? p.totSoort === "grens"
            ? "Vanaf deze datum rekent de app weer met btw: de verkoop waarmee de grens van € 20.000 werd overschreden en alles daarna, ook midden in een kwartaal."
            : "Kwartalen buiten de KOR rekenen gewoon met btw (btw-kwartalen, voorbelasting en winst exclusief btw). Begonnen vóór het eerste jaar van het dossier? Kies dan het eerste jaar, kwartaal 1."
          : alleJaren
            ? "De KOR geldt voor alle jaren van het dossier."
            : "Nog geen periode ingevuld: de KOR geldt nu voor alle jaren van het dossier. Kies een jaar als de KOR later begon of is gestopt."}
      </p>
    </div>
  );
}
