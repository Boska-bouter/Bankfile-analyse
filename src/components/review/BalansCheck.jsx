import { useState } from "react";
import { AlertCircle, Check, ChevronDown, ChevronRight } from "lucide-react";
import CategorieSelect from "../shared/CategorieSelect.jsx";
// nieuw-V9R8 — Boska 23-11: de signalen voor de balans per jaar in Controleren. Elk punt kan worden afgevinkt
// ("Gezien, klopt"); een punt dat niet is afgevinkt telt als open punt. Verandert het bedrag, dan komt het terug.
// lijst: [{ k, tekst (HTML, al ge-escaped), bevestigd }]
export default function BalansCheck({ jaar, lijst = [], onBevestig, onHerroep, onBestandToevoegen, onOmzet, omzetRekeningen = [], onOmzetTerug, andereJaren = [], andereLijsten = {}, onWaarheen, onWaarheenKosten, waarheenAntwoorden = [], onWaarheenTerug }) {
  const [keuze, setOpen] = useState(null);
  const [toonAfgevinkt, setToonAfgevinkt] = useState(false);
  if (!jaar) return null;
  const open_ = lijst.filter((m) => !m.bevestigd);
  const af = lijst.filter((m) => m.bevestigd);
  const n = open_.length;
  const nAnder = Object.values(andereLijsten).reduce((a, l) => a + l.length, 0);
  const open = keuze ?? (n + nAnder) > 0;
  const knop = "min-h-[44px] rounded-full border px-4 text-sm font-semibold";
  const punt = (m, j) => m.k.startsWith("waarheen:") && onWaarheen ? <WaarheenPunt key={`${j}-${m.k}`} m={m} j={j} knop={knop} onWaarheen={onWaarheen} onWaarheenKosten={onWaarheenKosten} onBestandToevoegen={onBestandToevoegen} /> : (
    <div key={`${j}-${m.k}`} className="rounded-lg border border-amber-200 bg-white p-3">
      <p className="max-w-4xl text-sm text-slate-800" dangerouslySetInnerHTML={{ __html: m.tekst }} />
      <div className="mt-2 flex flex-wrap gap-2">
        {(m.k.startsWith("intern:") || m.k.startsWith("spaarsaldo:")) && onBestandToevoegen && (
          <button type="button" onClick={onBestandToevoegen} className={`${knop} border-teal-700 bg-teal-700 text-white hover:bg-teal-800`}>Bankbestand toevoegen</button>
        )}
        <button type="button" onClick={() => onBevestig?.(m.k, j)} className={`${knop} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>{bevestigTekst(m.k)}</button>
        {m.k.startsWith("spaarsaldo:") && onOmzet && m.k.split(":")[1] !== "onbekend" && (
          <button type="button" onClick={() => onOmzet(m.k.split(":")[1])} className={`${knop} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>Ja, omzet (geen bankbestand)</button>
        )}
      </div>
    </div>
  );
  return (
    <section className={`rounded-xl border-2 ${n || nAnder ? "border-amber-300 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}>
      <button type="button" onClick={() => setOpen(!open)} className="flex min-h-[44px] w-full items-center gap-2 px-4 py-3 text-left">
        {n || nAnder ? <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" /> : <Check className="h-4 w-4 shrink-0 text-emerald-600" />}
        <span className={`text-sm font-semibold ${n || nAnder ? "text-amber-900" : "text-emerald-900"}`}>
          Balanscheck {jaar} — {n ? `${n} ${n === 1 ? "punt" : "punten"} open` : nAnder ? "geen punten in dit jaar" : lijst.length ? "alles afgevinkt" : "geen bijzonderheden"}
          {andereJaren.length > 0 && <span className="font-normal text-amber-800"> · ook open: {Object.keys(andereLijsten).sort().map((j) => `${j} (${andereLijsten[j].length})`).join(", ") || andereJaren.join(", ")}</span>}
        </span>
        <span className="flex-1" />
        {(lijst.length > 0 || nAnder > 0) && (open ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />)}
      </button>
      {open && lijst.length > 0 && (
        <div className="space-y-2 px-4 pb-3">
          {nAnder > 0 && open_.length > 0 && <p className="pt-1 text-sm font-semibold text-amber-900">{jaar}</p>}
          {open_.map((m) => punt(m, jaar))}
          {af.length > 0 && (
            <div>
              <button type="button" onClick={() => setToonAfgevinkt(!toonAfgevinkt)} className="min-h-[44px] text-sm text-slate-600 underline">
                {toonAfgevinkt ? "Afgevinkte punten verbergen" : `${af.length} ${af.length === 1 ? "afgevinkt punt" : "afgevinkte punten"} tonen`}
              </button>
              {toonAfgevinkt && af.map((m) => (
                <div key={m.k} className="mt-2 flex flex-wrap items-start gap-2 rounded-lg border border-slate-200 bg-white/60 p-3">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <p className="max-w-3xl flex-1 text-sm text-slate-500" dangerouslySetInnerHTML={{ __html: m.tekst }} />
                  <button type="button" onClick={() => onHerroep?.(m.k)} className={`${knop} border-slate-300 bg-white text-slate-600 hover:bg-slate-50`}>Terugzetten</button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {open && nAnder > 0 && (
        <div className="space-y-2 px-4 pb-3">
          {Object.keys(andereLijsten).sort().map((j) => (
            <div key={j} className="space-y-2">
              <p className="pt-1 text-sm font-semibold text-amber-900">{j}</p>
              {andereLijsten[j].map((m) => punt(m, j))}
            </div>
          ))}
        </div>
      )}
      {waarheenAntwoorden.length > 0 && (
        <div className="space-y-1 px-4 pb-3">
          {waarheenAntwoorden.map((a) => (
            <div key={`${a.iban}-${a.jaar}`} className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
              <span>Rekening {a.iban.replace(/(.{4})/g, "$1 ").trim()} {a.jaar}: {a.keuze === "prive" ? "privé opgenomen" : `saldo 31-12 € ${Number(a.saldo || 0).toLocaleString("nl-NL")}, de rest privé opgenomen`}.</span>
              {onWaarheenTerug && <button type="button" onClick={() => onWaarheenTerug(a.iban, a.jaar)} className={`${knop} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>Ongedaan maken</button>}
            </div>
          ))}
        </div>
      )}
      {omzetRekeningen.length > 0 && (
        <div className="space-y-1 px-4 pb-3">
          {omzetRekeningen.map((iban) => (
            <div key={iban} className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
              <span>Rekening {iban.replace(/(.{4})/g, "$1 ").trim()}: wat daarvandaan binnenkomt telt als omzet.</span>
              {onOmzetTerug && <button type="button" onClick={() => onOmzetTerug(iban)} className={`${knop} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>Ongedaan maken</button>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// V1R6 — Boska 7-12: "Waar is dit geld gebleven?" bij geld naar een eigen zakelijke rekening zonder bankbestand.
function WaarheenPunt({ m, j, knop, onWaarheen, onWaarheenKosten, onBestandToevoegen }) {
  const iban = m.k.split(":")[1];
  const [stand, setStand] = useState(null);
  const [saldo, setSaldo] = useState("");
  const [cat, setCat] = useState("");
  const wit = `${knop} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
  const veld = "min-h-[44px] rounded-full border border-slate-300 bg-white px-3 text-sm";
  const bedrag = leesBedrag(saldo);
  return (
    <div className="rounded-lg border border-amber-200 bg-white p-3">
      <p className="max-w-4xl text-sm text-slate-800" dangerouslySetInnerHTML={{ __html: m.tekst }} />
      <div className="mt-2 flex flex-wrap gap-2">
        {onBestandToevoegen && <button type="button" onClick={onBestandToevoegen} className={`${knop} border-teal-700 bg-teal-700 text-white hover:bg-teal-800`}>Bankbestand toevoegen</button>}
        <button type="button" onClick={() => setStand(stand === "saldo" ? null : "saldo")} className={wit}>Staat er nog</button>
        <button type="button" onClick={() => onWaarheen(iban, Number(j), { keuze: "prive" })} className={wit}>Privé opgenomen</button>
        {onWaarheenKosten && <button type="button" onClick={() => setStand(stand === "kosten" ? null : "kosten")} className={wit}>Betaald voor kosten</button>}
      </div>
      {stand === "saldo" && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <label className="text-sm text-slate-700">Saldo op 31-12-{j}</label>
          <input type="text" inputMode="decimal" value={saldo} onChange={(e) => setSaldo(e.target.value)} placeholder="€ 0" className={`${veld} w-36`} />
          <button type="button" disabled={bedrag == null || bedrag < 0} onClick={() => onWaarheen(iban, Number(j), { keuze: "saldo", saldo: bedrag })}
            className={`${knop} border-teal-700 bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-40`}>Opslaan</button>
          <span className="basis-full text-xs text-slate-500">Wat er meer naartoe ging dan dit saldo telt als privé opgenomen.</span>
        </div>
      )}
      {stand === "kosten" && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <CategorieSelect value={cat || null} onChange={setCat} placeholder="kies kostencategorie…" className={`${veld} max-w-[18rem]`} />
          {cat && <button type="button" onClick={() => onWaarheenKosten(iban, Number(j), cat)} className={`${knop} border-teal-700 bg-teal-700 text-white hover:bg-teal-800`}>Toepassen</button>}
          <span className="basis-full text-xs text-slate-500">De boekingen naar deze rekening in {j} krijgen deze categorie.</span>
        </div>
      )}
    </div>
  );
}

const bevestigTekst = (k) => k.startsWith("spaarsaldo:") ? "Nee, geen omzet of kosten" : k === "geenprive" ? "Klopt, geen privérekening" : k.startsWith("verschil:") ? "Verschil is verklaard" : k.startsWith("btwprive:") ? "Klopt, privé betaald" : "Gezien, klopt";
// "36.207", "36.207,50", "36207,5" en "36207.50" (punt met 1 of 2 cijfers aan het eind = decimaalteken).
export function leesBedrag(t) {
  let s = String(t || "").trim().replace(/[€\s]/g, "");
  if (!s) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  else if (/\.\d{1,2}$/.test(s)) s = s.slice(0, s.lastIndexOf(".")).replace(/\./g, "") + s.slice(s.lastIndexOf("."));
  else s = s.replace(/\./g, "");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s);
}
