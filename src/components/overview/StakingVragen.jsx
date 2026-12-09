import { useState } from "react";
import { eur } from "../../utils/amounts.js";
import { boekwaardeBijOverdracht } from "../../tax/activa.js";
import { getStakingswinst, getStakingBetaaldJaren, stakingsaftrekVoor, STAKINGSAFTREK_MAX } from "../../tax/incomeTax.js";

// V1R1 — wens Boska 7-12: verkoop onderneming (goodwill) met stakingsaftrek. Opgeslagen in tariefOverrides[jaar].staking =
// { gestaakt: "ja" | "nee", eerderGebruikt: "ja" | "nee", eerderBedrag }.
export function stakingVraagOpen(tariefOverrides, jaar) {
  return getStakingswinst(jaar) > 0 && /open/.test(stakingsaftrekVoor(jaar, tariefOverrides?.[jaar]?.staking || {}).status);
}

export default function StakingVragen({ activeYear, years = [], activaSummary = [], activaDetails = {}, verkoopJaar, onSetVerkoopJaar, verkoopBoekingen = [], tariefOverrides, onSetTariefOverrides }) {
  const stakingswinst = getStakingswinst(activeYear);
  const [toonBoekingen, setToonBoekingen] = useState(false);
  const veldStijl = "rounded-veld border border-slate-300 bg-white px-2.5 py-1.5 text-sm";
  const jaarKeuze = onSetVerkoopJaar && (
    <div>
      <label className="text-sm font-medium text-slate-700 block mb-1">In welk jaar is de onderneming verkocht?</label>
      <select value={verkoopJaar || ""} onChange={(e) => onSetVerkoopJaar(e.target.value ? Number(e.target.value) : null)} className={veldStijl}>
        <option value="">Jaar van de betaling</option>
        {[...years].map(Number).sort((a, b) => a - b).map((y) => <option key={y} value={y}>{y}</option>)}
      </select>
      {verkoopJaar && <p className="mt-1 text-xs text-slate-600">Alle betalingen voor de verkoop tellen in {verkoopJaar}.</p>}
    </div>
  );
  // V1R2 — melding Boska 7-12: ook in een betaaljaar waaruit de betalingen naar het verkoopjaar zijn verschoven blijft het blok staan.
  if (!(stakingswinst > 0)) {
    if (!getStakingBetaaldJaren().includes(Number(activeYear))) return null;
    return (
      <div className="rounded-lg border border-lime-300 bg-lime-50 p-3 space-y-3">
        <p className="text-sm font-semibold text-lime-900">Verkoop onderneming: betalingen {activeYear} tellen in {verkoopJaar}</p>
        {jaarKeuze}
      </div>
    );
  }
  const k = tariefOverrides?.[activeYear]?.staking || {};
  const boekingenDitJaar = verkoopBoekingen.filter((t) => Number(t.year) === Number(activeYear)).sort((a, b) => (a.nietBank ? 1 : 0) - (b.nietBank ? 1 : 0) || new Date(a.date) - new Date(b.date));
  const uit = stakingsaftrekVoor(activeYear, k, stakingswinst);
  const zet = (veld, waarde) => {
    const next = { ...(tariefOverrides || {}) };
    const rest = { ...(next[activeYear] || {}) };
    const v = { ...(rest.staking || {}) };
    if (waarde === "" || waarde == null) delete v[veld]; else v[veld] = waarde;
    if (Object.keys(v).length) rest.staking = v; else delete rest.staking;
    if (Object.keys(rest).length) next[activeYear] = rest; else delete next[activeYear];
    onSetTariefOverrides(next);
  };
  const veld = "rounded-veld border border-slate-300 bg-white px-2.5 py-1.5 text-sm";
  // V1R8 — boekwaarde op 1-1 {jaar} van de activa in de app als voorstel (in het verkoopjaar geen afschrijving meer).
  const activaBoekwaarde = (activaSummary || []).reduce((som, a) => {
    const d = activaDetails?.[a.key];
    if (!d || d.onbekend || !d.aanschafwaarde || !d.aanschafdatum || !d.afschrijvingstermijnJaren) return som;
    return som + boekwaardeBijOverdracht(d, activeYear);
  }, 0);
  const boekwaardeVraag = uit.status !== "jaar van verkoop open" && (
    <div>
      <label className="text-sm font-medium text-slate-700 block mb-1">Boekwaarde overgedragen bedrijfsmiddelen en voorraad</label>
      <input type="number" min="0" step="1" inputMode="decimal" value={k.boekwaarde ?? ""} placeholder="€ 0"
        onChange={(e) => { const v = parseFloat(e.target.value); zet("boekwaarde", Number.isFinite(v) && v >= 0 ? v : null); }}
        className="w-44 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
      {activaBoekwaarde >= 0.5 && Math.abs(activaBoekwaarde - Number(k.boekwaarde ?? NaN)) >= 0.5 && (
        <button type="button" onClick={() => zet("boekwaarde", Math.round(activaBoekwaarde))}
          className="ml-2 rounded-lg border border-lime-400 bg-white px-2.5 py-1.5 text-sm text-lime-900 hover:bg-lime-100">
          Overnemen uit activa: {eur(activaBoekwaarde)}
        </button>
      )}
      {k.boekwaarde != null && k.boekwaarde !== "" && (
        <p className="mt-1 text-xs text-slate-600">Stakingswinst {activeYear}: {eur(uit.verkoopprijs)} − {eur(uit.boekwaarde)} = {eur(uit.stakingswinst)}</p>
      )}
    </div>
  );
  return (
    <div className="rounded-lg border border-lime-300 bg-lime-50 p-3 space-y-3">
      <p className="text-sm font-semibold text-lime-900">Verkoop onderneming {activeYear}: {eur(stakingswinst)}</p>
      {/* V1R9 — Boska 8-12: zien welke boekingen samen de verkoopprijs vormen. */}
      {boekingenDitJaar.length > 0 && (
        <div>
          <button type="button" onClick={() => setToonBoekingen(!toonBoekingen)} className="min-h-[44px] rounded-lg border border-lime-400 bg-white px-3 text-sm text-lime-900 hover:bg-lime-100">
            {toonBoekingen ? "Boekingen verbergen" : `Boekingen bekijken (${boekingenDitJaar.length})`}
          </button>
          {toonBoekingen && (
            <table className="mt-2 w-full max-w-2xl text-sm">
              <tbody>
                {boekingenDitJaar.map((t) => (
                  <tr key={t.id} className="border-b border-lime-200">
                    <td className="py-1 pr-3 text-slate-600">{t.nietBank ? "—" : new Date(t.date).toLocaleDateString("nl-NL")}</td>
                    <td className="py-1 pr-3 text-slate-800">{t.counterparty || t.description}{t.betaaldJaar && t.betaaldJaar !== t.year ? ` (betaald in ${t.betaaldJaar})` : ""}</td>
                    <td className="py-1 text-right tabular-nums text-slate-800">{eur(t.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {jaarKeuze}
      <div>
        <label className="text-sm font-medium text-slate-700 block mb-1">Nog te ontvangen van de koper (lening of restant koopsom)</label>
        <input type="number" min="0" step="1" inputMode="decimal" value={k.nogTeOntvangen ?? ""} placeholder="€ 0"
          onChange={(e) => { const v = parseFloat(e.target.value); zet("nogTeOntvangen", Number.isFinite(v) && v > 0 ? v : null); }}
          className="w-44 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm" />
        <p className="mt-1 text-xs text-slate-600">Bedrag dat na de laatste bankdatum nog binnenkomt. Telt mee in de verkoopprijs en staat als vordering op de balans.</p>
      </div>
      {boekwaardeVraag}
      {uit.status !== "jaar van verkoop open" && <div>
        <label className="text-sm font-medium text-slate-700 block mb-1">Is de onderneming in {activeYear} helemaal gestaakt of verkocht?</label>
        <select value={k.gestaakt || ""} onChange={(e) => zet("gestaakt", e.target.value)} className={veld}>
          <option value="">Niet beantwoord</option>
          <option value="ja">Ja, helemaal</option>
          <option value="nee">Nee, gedeeltelijk</option>
        </select>
      </div>}
      {k.gestaakt === "ja" && uit.status !== "jaar van verkoop open" && (
        <div>
          <label className="text-sm font-medium text-slate-700 block mb-1">Is de stakingsaftrek eerder gebruikt?</label>
          <select value={k.eerderGebruikt || ""} onChange={(e) => zet("eerderGebruikt", e.target.value)} className={veld}>
            <option value="">Niet beantwoord</option>
            <option value="nee">Nee</option>
            <option value="ja">Ja</option>
          </select>
          {k.eerderGebruikt === "ja" && (
            <div className="mt-2">
              <label className="text-xs text-slate-600 block mb-1">Eerder gebruikt bedrag</label>
              <input type="number" min="0" step="1" inputMode="decimal" value={k.eerderBedrag ?? ""} placeholder="€ 0"
                onChange={(e) => { const v = parseFloat(e.target.value); zet("eerderBedrag", Number.isFinite(v) && v > 0 ? v : null); }}
                className="w-44 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
            </div>
          )}
        </div>
      )}
      <p className="text-xs text-slate-600">
        {uit.status === "toegepast" ? `Stakingsaftrek ${activeYear}: ${eur(uit.bedrag)} (maximaal ${eur(STAKINGSAFTREK_MAX)} per leven).`
          : uit.status === "niet gestaakt" ? "Geen stakingsaftrek. De verkoopprijs telt als winst."
          : uit.status === "jaar van verkoop open" ? "Betalingen in meer jaren: kies eerst het jaar van verkoop."
          : `Stakingsaftrek maximaal ${eur(STAKINGSAFTREK_MAX)} per leven.`}
      </p>
    </div>
  );
}
