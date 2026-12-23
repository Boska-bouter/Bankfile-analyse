import { useSubkaartDicht } from "../shared/subkaart.js";
import { useOpenOnJump } from "../shared/useOpenOnJump.js";
import { useState } from "react";
import { AlertCircle, Check, ChevronDown, ChevronRight } from "lucide-react";
import CategorieSelect from "../shared/CategorieSelect.jsx";
// nieuw-V9R8 — Boska 23-11: de signalen voor de balans per jaar in Controleren. Elk punt kan worden afgevinkt
// ("Gezien, klopt"); een punt dat niet is afgevinkt telt als open punt. Verandert het bedrag, dan komt het terug.
// lijst: [{ k, tekst (HTML, al ge-escaped), bevestigd }]
export default function BalansCheck({ jaar, lijst = [], onBevestig, onHerroep, onBestandToevoegen, onOmzet, omzetRekeningen = [], onOmzetTerug, andereJaren = [], andereLijsten = {}, onWaarheen, onWaarheenKosten, waarheenAntwoorden = [], onWaarheenTerug, onStakingBoekwaarde, onUitzoeken }) {
  const [keuze, setOpen] = useState(null);
  const [toonAfgevinkt, setToonAfgevinkt] = useState(false);
  const dicht = useSubkaartDicht();
  const sprongRef = useOpenOnJump(setOpen);
  if (!jaar) return null;
  const open_ = lijst.filter((m) => !m.bevestigd);
  const af = lijst.filter((m) => m.bevestigd);
  const n = open_.length;
  const nAnder = Object.values(andereLijsten).reduce((a, l) => a + l.length, 0);
  const open = keuze ?? (!dicht && (n + nAnder) > 0);
  const knop = "min-h-[44px] rounded-full border px-4 text-sm font-semibold";
  // V1R7 — Boska 7-12: dezelfde rekening in meerdere jaren = één vraag voor alle jaren.
  const [perJaar, setPerJaar] = useState({});
  const alleWaarheen = onWaarheen ? [...open_.map((m) => [m, String(jaar)]), ...Object.entries(andereLijsten).flatMap(([j, l]) => l.map((m) => [m, j]))].filter(([m]) => m.k.startsWith("waarheen:")) : [];
  const groepen = {};
  for (const [m, j] of alleWaarheen) (groepen[m.k.split(":")[1]] ||= []).push({ m, j: Number(j), bedrag: Number(m.k.split(":")[3]) || 0 });
  const gegroepeerd = new Set(Object.entries(groepen).filter(([iban, g]) => g.length > 1 && !perJaar[iban]).flatMap(([, g]) => g.map((x) => `${x.j}|${x.m.k}`)));
  // V3R7 — hetzelfde punt (zelfde sleutel) in meer jaren staat één keer, met de jaren erbij (mockup V3R7, punt 4).
  const perSleutel = {};
  for (const [m, j] of [...open_.map((m) => [m, String(jaar)]), ...Object.entries(andereLijsten).flatMap(([j, l]) => l.map((m) => [m, j]))]) {
    if (m.k.startsWith("waarheen:") && onWaarheen) continue;
    (perSleutel[`${m.k}\u0000${m.tekst}`] ||= { m, jaren: [] }).jaren.push(Number(j)); // alleen samen bij dezelfde tekst
  }
  const samen = Object.values(perSleutel).filter((x) => x.jaren.length > 1).map((x) => ({ ...x, jaren: [...new Set(x.jaren)].sort((a, b) => a - b) }));
  const samenSet = new Set(samen.flatMap((x) => x.jaren.map((j) => `${j}|${x.m.k}`)));
  const zichtbaar = (m, j) => !gegroepeerd.has(`${Number(j)}|${m.k}`) && !samenSet.has(`${Number(j)}|${m.k}`);
  const punt = (m, j, jaren = null) => m.k.startsWith("waarheen:") && onWaarheen ? <WaarheenPunt key={`${j}-${m.k}`} m={m} j={j} knop={knop} onWaarheen={onWaarheen} onWaarheenKosten={onWaarheenKosten} onBestandToevoegen={onBestandToevoegen} /> : (
    <div key={`${j}-${m.k}`} className="rounded-lg border border-amber-200 bg-white p-3">
      <p className="max-w-4xl text-sm text-slate-800">{jaren && <strong className="font-semibold">{jarenTekst(jaren)} · </strong>}<span dangerouslySetInnerHTML={{ __html: m.tekst }} /></p>
      <div className="mt-2 flex flex-wrap gap-2">
        {(m.k.startsWith("intern:") || m.k.startsWith("spaarsaldo:")) && onBestandToevoegen && (
          <button type="button" onClick={onBestandToevoegen} className={`${knop} border-teal-700 bg-teal-700 text-white hover:bg-teal-800`}>Bankbestand toevoegen</button>
        )}
        {m.k.startsWith("stakingbw:") && onStakingBoekwaarde && (
          <button type="button" onClick={() => onStakingBoekwaarde(Number(m.k.split(":")[1]), Number(m.k.split(":")[3]))} className={`${knop} border-teal-700 bg-teal-700 text-white hover:bg-teal-800`}>Overnemen uit activa: € {Number(m.k.split(":")[3]).toLocaleString("nl-NL")}</button>
        )}
        <button type="button" onClick={() => (jaren || [j]).forEach((jj) => onBevestig?.(m.k, jj))} className={`${knop} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>{bevestigTekst(m.k)}{jaren ? ` (${jarenTekst(jaren)})` : ""}</button>
        {onUitzoeken && uitzoekTekst(m.k, j) && (
          <button type="button" onClick={() => onUitzoeken(m.k, j)} className={`${knop} border-teal-700 bg-teal-50 text-teal-900 hover:bg-teal-100`}>{uitzoekTekst(m.k, j)}</button>
        )}
        {m.k.startsWith("spaarsaldo:") && onOmzet && m.k.split(":")[1] !== "onbekend" && (
          <button type="button" onClick={() => onOmzet(m.k.split(":")[1])} className={`${knop} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>Ja, omzet (geen bankbestand)</button>
        )}
      </div>
    </div>
  );
  return (
    <section ref={sprongRef} className={`rounded-xl border-2 ${n || nAnder ? "border-amber-300 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}>
      <button aria-expanded={open} type="button" onClick={() => setOpen(!open)} className="flex min-h-[44px] w-full items-center gap-2 px-4 py-3 text-left">
        {n || nAnder ? <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" /> : <Check className="h-4 w-4 shrink-0 text-emerald-600" />}
        <span className={`text-sm font-semibold ${n || nAnder ? "text-amber-900" : "text-emerald-900"}`}>
          Balanscheck {jaar} — {n ? `${n} ${n === 1 ? "punt" : "punten"} open` : nAnder ? "geen punten in dit jaar" : lijst.length ? "alles afgevinkt" : "geen bijzonderheden"}
          {andereJaren.length > 0 && <span className="font-normal text-amber-800"> · ook open: {Object.keys(andereLijsten).sort().map((j) => `${j} (${andereLijsten[j].length})`).join(", ") || andereJaren.join(", ")}</span>}
        </span>
        <span className="flex-1" />
        {(lijst.length > 0 || nAnder > 0) && (open ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />)}
      </button>
      {open && samen.length > 0 && (
        <div className="space-y-2 px-4 pb-3">
          {samen.map((x) => punt(x.m, x.jaren.includes(Number(jaar)) ? Number(jaar) : x.jaren[0], x.jaren))}
        </div>
      )}
      {open && gegroepeerd.size > 0 && (
        <div className="space-y-2 px-4 pb-3">
          {Object.entries(groepen).filter(([iban, g]) => g.length > 1 && !perJaar[iban]).map(([iban, g]) => (
            <WaarheenGroep key={iban} iban={iban} g={g.sort((a, b) => a.j - b.j)} knop={knop} onWaarheen={onWaarheen} onWaarheenKosten={onWaarheenKosten} onBestandToevoegen={onBestandToevoegen} onPerJaar={() => setPerJaar({ ...perJaar, [iban]: true })} />
          ))}
        </div>
      )}
      {open && lijst.length > 0 && (
        <div className="space-y-2 px-4 pb-3">
          {nAnder > 0 && open_.filter((m) => zichtbaar(m, jaar)).length > 0 && <p className="pt-1 text-sm font-semibold text-amber-900">{jaar}</p>}
          {open_.filter((m) => zichtbaar(m, jaar)).map((m) => punt(m, jaar))}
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
          {Object.keys(andereLijsten).sort().filter((j) => andereLijsten[j].some((m) => zichtbaar(m, j))).map((j) => (
            <div key={j} className="space-y-2">
              <p className="pt-1 text-sm font-semibold text-amber-900">{j}</p>
              {andereLijsten[j].filter((m) => zichtbaar(m, j)).map((m) => punt(m, j))}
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

// V1R7 — één vraag voor alle jaren met geld naar dezelfde rekening zonder bankbestand.
function WaarheenGroep({ iban, g, knop, onWaarheen, onWaarheenKosten, onBestandToevoegen, onPerJaar }) {
  const [stand, setStand] = useState(null);
  const [saldi, setSaldi] = useState({});
  const [cat, setCat] = useState("");
  const wit = `${knop} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;
  const veld = "min-h-[44px] rounded-full border border-slate-300 bg-white px-3 text-sm";
  const jaren = g.map((x) => x.j);
  const eerste = (g[0].m.tekst.match(/ naar (.*) in \d{4}\. Waar/) || [])[1] || iban;
  const euro = (n) => `€ ${Number(n).toLocaleString("nl-NL")}`;
  const totaal = g.reduce((a, x) => a + x.bedrag, 0);
  const bedragen = jaren.map((j) => leesBedrag(saldi[j]));
  const saldoOk = bedragen.every((b) => b != null && b >= 0);
  return (
    <div className="rounded-lg border border-amber-200 bg-white p-3">
      <p className="max-w-4xl text-sm text-slate-800"><span dangerouslySetInnerHTML={{ __html: `${euro(totaal)} naar ${eerste}` }} /> in {jaren[0]} t/m {jaren[jaren.length - 1]}. Waar is dit geld gebleven?</p>
      <ul className="mt-1 text-sm text-slate-600">
        {g.map((x) => <li key={x.j}>{x.j}: {euro(x.bedrag)}</li>)}
      </ul>
      <div className="mt-2 flex flex-wrap gap-2">
        {onBestandToevoegen && <button type="button" onClick={onBestandToevoegen} className={`${knop} border-teal-700 bg-teal-700 text-white hover:bg-teal-800`}>Bankbestand toevoegen</button>}
        <button type="button" onClick={() => setStand(stand === "saldo" ? null : "saldo")} className={wit}>Staat er nog</button>
        <button type="button" onClick={() => onWaarheen(iban, jaren, { keuze: "prive" })} className={wit}>Privé opgenomen</button>
        {onWaarheenKosten && <button type="button" onClick={() => setStand(stand === "kosten" ? null : "kosten")} className={wit}>Betaald voor kosten</button>}
        <button type="button" onClick={onPerJaar} className="min-h-[44px] px-2 text-sm text-slate-600 underline">Per jaar beantwoorden</button>
      </div>
      {stand === "saldo" && (
        <div className="mt-2 space-y-2">
          {jaren.map((j) => (
            <div key={j} className="flex flex-wrap items-center gap-2">
              <label className="w-36 whitespace-nowrap text-sm text-slate-700">Saldo op 31-12-{j}</label>
              <input type="text" inputMode="decimal" value={saldi[j] || ""} onChange={(e) => setSaldi({ ...saldi, [j]: e.target.value })} placeholder="€ 0" className={`${veld} w-36`} />
            </div>
          ))}
          <button type="button" disabled={!saldoOk} onClick={() => onWaarheen(iban, jaren, jaren.map((j, i) => ({ keuze: "saldo", saldo: bedragen[i] })))}
            className={`${knop} border-teal-700 bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-40`}>Opslaan</button>
          <p className="text-xs text-slate-500">Wat er meer naartoe ging dan dit saldo telt als privé opgenomen.</p>
        </div>
      )}
      {stand === "kosten" && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <CategorieSelect value={cat || null} onChange={setCat} placeholder="kies kostencategorie…" className={`${veld} max-w-[18rem]`} />
          {cat && <button type="button" onClick={() => onWaarheenKosten(iban, jaren, cat)} className={`${knop} border-teal-700 bg-teal-700 text-white hover:bg-teal-800`}>Toepassen</button>}
          <span className="basis-full text-xs text-slate-500">De boekingen naar deze rekening in {jaren.join(", ")} krijgen deze categorie.</span>
        </div>
      )}
    </div>
  );
}

const jarenTekst = (jaren) => jaren.length > 1 ? `${jaren.slice(0, -1).join(", ")} en ${jaren[jaren.length - 1]}` : String(jaren[0]);
// V3R7 — tweede knop per punt: gaat naar de boekingen of de instelling die erbij hoort; sluit het punt niet af.
const uitzoekTekst = (k, j) => k.startsWith("verschil:") ? `Uitzoeken: boekingen van ${j} per rekening`
  : k.startsWith("btw:") ? "Btw-betalingen en kwartalen bekijken"
  : k.startsWith("btwprive:") ? "Kwartaal op niet betaald zetten"
  : k.startsWith("lease:") ? "Leasegegevens invullen"
  : k.startsWith("lening:") ? "Leninggegevens invullen"
  : k.startsWith("overig:") ? "Boekingen in Overig bekijken"
  : null;
const bevestigTekst = (k) => k.startsWith("spaarsaldo:") ? "Nee, geen omzet of kosten" : k === "geenprive" ? "Klopt, geen privérekening" : k.startsWith("verschil:") ? "Verschil is verklaard" : k.startsWith("btwprive:") ? "Klopt, privé betaald" : k.startsWith("stakingbw:") ? "Klopt, ook buiten de activalijst" : "Gezien, klopt";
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
