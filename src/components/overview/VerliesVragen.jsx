import { eur } from "../../utils/amounts.js";

// nieuw-V11R0 — wens Boska 5-12: verliesverrekening niet aannemen, maar vragen. Opgeslagen in tariefOverrides[verliesjaar].verlies =
// { vastgesteld: "ja" | "nee", alGebruikt: "nee" | "ja", alVerrekend: bedrag, verrekenJaar: jaar }.
import { verliesKeuze, verrekenJarenVoor } from "../../tax/verliesverrekening.js";
export { verliesKeuze };

export default function VerliesVragen({ activeYear, winst, isBv, tariefOverrides, onSetTariefOverrides }) {
  if (!(winst < 0)) return null;
  const k = verliesKeuze(tariefOverrides, activeYear);
  const zet = (veld, waarde) => {
    const next = { ...(tariefOverrides || {}) };
    const rest = { ...(next[activeYear] || {}) };
    const v = { ...(rest.verlies || {}) };
    if (waarde === "" || waarde == null) delete v[veld]; else v[veld] = waarde;
    if (Object.keys(v).length) rest.verlies = v; else delete rest.verlies;
    if (Object.keys(rest).length) next[activeYear] = rest; else delete next[activeYear];
    onSetTariefOverrides(next);
  };
  const veld = "rounded-veld border border-slate-300 bg-white px-2.5 py-1.5 text-sm";
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-3">
      <p className="text-sm font-semibold text-amber-900">Negatief resultaat {activeYear}: {eur(winst)}</p>
      <div>
        <label className="text-sm font-medium text-slate-700 block mb-1">Is het verlies vastgesteld door de Belastingdienst (beschikking)?</label>
        <select value={k.vastgesteld || ""} onChange={(e) => zet("vastgesteld", e.target.value)} className={veld}>
          <option value="">Niet beantwoord</option>
          <option value="ja">Ja</option>
          <option value="nee">Nee / nog niet</option>
        </select>
      </div>
      {k.vastgesteld === "ja" && (<>
        <div>
          <label className="text-sm font-medium text-slate-700 block mb-1">Is er al gebruik van gemaakt (verrekend)?</label>
          <select value={k.alGebruikt || ""} onChange={(e) => zet("alGebruikt", e.target.value)} className={veld}>
            <option value="">Niet beantwoord</option>
            <option value="nee">Nee</option>
            <option value="ja">Ja, (deels) verrekend</option>
          </select>
          {k.alGebruikt === "ja" && (
            <div className="mt-2">
              <label className="text-xs text-slate-600 block mb-1">Al verrekend bedrag</label>
              <input type="number" min="0" step="1" inputMode="decimal" value={k.alVerrekend ?? ""} placeholder="€ 0"
                onChange={(e) => { const v = parseFloat(e.target.value); zet("alVerrekend", Number.isFinite(v) && v > 0 ? v : null); }}
                className="w-44 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
            </div>
          )}
        </div>
        {(k.alGebruikt === "nee" || (k.alGebruikt === "ja" && (Number(k.alVerrekend) || 0) < -winst)) && (
          <div>
            <label className="text-sm font-medium text-slate-700 block mb-1">In welk jaar verwerken?</label>
            <select value={k.verrekenJaar || ""} onChange={(e) => zet("verrekenJaar", e.target.value ? Number(e.target.value) : null)} className={veld}>
              <option value="">Nog niet</option>
              {verrekenJarenVoor(activeYear, isBv).map((y) => <option key={y} value={y}>{y}{y < activeYear ? " (terug)" : ""}</option>)}
            </select>
            <p className="mt-1.5 text-xs text-slate-500">{isBv ? "Vpb: 1 jaar terug, daarna vooruit." : "IB box 1: 3 jaar terug, daarna 9 jaar vooruit."}</p>
          </div>
        )}
      </>)}
    </div>
  );
}
