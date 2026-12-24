import { useSubkaartDicht } from "../shared/subkaart.js";
import { useOpenOnJump } from "../shared/useOpenOnJump.js";
import { useState } from "react";
import { telAanvullend } from "../../calc/aanvullendTelling.js";
import { ChevronDown, ChevronRight, Check, AlertCircle } from "lucide-react";
import { MAANDEN } from "../../tax/controleSuggesties.js";
import { eur } from "../../utils/amounts.js";
import { teruggaafOverbSleutel } from "../../tax/teruggaafOverboeking.js";
import { mainCategoryOf } from "../../classification/categories.js";
import CategorieSelect from "../shared/CategorieSelect.jsx";

const KLEUR = { data: "bg-emerald-400", "leeg-ok": "bg-slate-300", leeg: "bg-amber-400", buiten: "bg-slate-100" };
const dat = (d) => new Date(d).toLocaleDateString("nl-NL");

function Knop({ children, onClick, primair }) {
  return <button type="button" onClick={onClick} className={`rounded-full px-3 py-1 text-xs font-semibold ${primair ? "bg-teal-700 text-white hover:bg-teal-800" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>{children}</button>;
}

// C1 + C2 + C3 in één opklapbare sectie. Zonder meldingen is hij dicht en groen.
// release22V9 — per terugkerende reeks: afwijkende betalingen mét hun huidige categorie, het voorstel
// (meest voorkomende categorie), "alle op: [eigen keuze]" en "verdeling laten zoals hij is".
function TerugkerendItem({ t, onBevestig, onToepassenTerugkerend, onToepassenTerugkerendAlle }) {
  const [keuze, setKeuze] = useState("");
  const toon = t.afwijkend.slice(0, 6);
  return (
    <div className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
      <p><strong>{t.naam}</strong> — {t.aantal}x {t.periodiek}, ongeveer {eur(t.gemBedrag)}</p>
      <p className="text-slate-500">Nu ingedeeld als: {t.verdeling.map((v) => `${v.categorie} (${v.aantal}x)`).join(", ")}</p>
      <p className="mt-1 text-slate-600">Afwijkend van {t.hoofdCategorie}:</p>
      <ul className="text-slate-500">
        {toon.map((a) => <li key={a.id}>{dat(a.date)} {eur(Math.abs(a.amount))} — nu: {a.category}</li>)}
        {t.afwijkend.length > toon.length && <li>+ {t.afwijkend.length - toon.length} meer</li>}
      </ul>
      {t.nietInVoorstel > 0 && (
        <p className="text-slate-400">{t.nietInVoorstel} andere betaling{t.nietInVoorstel === 1 ? "" : "en"} met een duidelijk ander bedrag of handmatig ingedeeld {t.nietInVoorstel === 1 ? "blijft" : "blijven"} buiten het voorstel.</p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Knop primair onClick={() => onToepassenTerugkerend(t)}>Zet {t.afwijkend.length} op {t.hoofdCategorie}</Knop>
        {onToepassenTerugkerendAlle && (
          <span className="inline-flex items-center gap-1.5">
            <span className="text-slate-500">of alle {t.aantal} op:</span>
            <CategorieSelect value={keuze || null} onChange={setKeuze} placeholder="kies categorie…" className="rounded-full border border-slate-300 bg-white px-2 py-1 text-xs max-w-[16rem]" />
            {keuze && (
              <Knop primair onClick={() => {
                onToepassenTerugkerendAlle(t, keuze, mainCategoryOf(keuze) === "Privé" ? "Prive" : t.hoofdType);
                setKeuze("");
              }}>Toepassen</Knop>
            )}
          </span>
        )}
        <Knop onClick={() => onBevestig(`terug|${t.key}`)}>Verdeling laten zoals hij is</Knop>
      </div>
    </div>
  );
}

// release33V7 — bijschrijvingen in een kostencategorie (vaak omzet of terugbetalingen die verkeerd staan).
function KostenInItem({ k, onBevestig, onVerplaats, onVorigJaar, vorigJaarGeladen }) {
  const [keuze, setKeuze] = useState({});
  return (
    <div className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
      {/* nieuw-V1R7 — terugbetalingen van eigen leveranciers: andere vraag, "Klopt, terugbetaling" voorop (Boska 9-11) */}
      {k.alleenTerug ? (
        <p><strong>{k.categorie} {k.jaar}</strong>: meer terugontvangen dan betaald, klopt dat? Terug {eur(k.in)} ({k.aantalIn}×), betaald {eur(k.uit)}; per saldo <strong>{eur(k.saldo)} ontvangen</strong>. Het geld komt van partijen die je ook betaalt.</p>
      ) : (
        <p><strong>{k.categorie} {k.jaar}</strong>: {k.aantalIn}× bijgeschreven, samen {eur(k.in)}; betaald {eur(k.uit)}.{k.positief ? <> Per saldo <strong>{eur(k.saldo)} ontvangen</strong> — voor een kostenpost is dat ongebruikelijk.</> : " Veel bijschrijvingen voor een kostenpost."}</p>
      )}
      <p className="mt-1 text-slate-600">Grootste bijschrijvingen:</p>
      {k.tegenpartijen.map((t) => (
        <div key={t.naam} className="mt-1 flex flex-wrap items-center gap-2">
          <span className="flex-1 min-w-[14rem]">{t.naam} — {t.aantal}× samen {eur(t.bedrag)}{t.terug ? <span className="text-slate-500"> · terugbetaling (wordt ook door je betaald)</span> : null}</span>
          {onVerplaats && (
            <span className="inline-flex items-center gap-1.5">
              {!t.terug && <Knop primair onClick={() => onVerplaats(t.ids, "Zakelijke inkomsten", t.naam)}>Zet op Zakelijke inkomsten</Knop>}
              <span className="text-slate-500">{t.terug ? "andere categorie:" : "of op:"}</span>
              <CategorieSelect value={keuze[t.naam] || null} onChange={(v) => setKeuze((p) => ({ ...p, [t.naam]: v }))} placeholder="kies categorie…" className="rounded-full border border-slate-300 bg-white px-2 py-1 text-xs max-w-[14rem]" />
              {keuze[t.naam] && <Knop primair onClick={() => { onVerplaats(t.ids, keuze[t.naam], t.naam); setKeuze((p) => ({ ...p, [t.naam]: "" })); }}>Toepassen</Knop>}
            </span>
          )}
          {/* nieuw-V3R0 — teruggave over het vorige jaar (wens Boska 11-11) */}
          {onVorigJaar && vorigJaarGeladen && (
            <Knop onClick={() => onVorigJaar(t.ids, true)}>Hoort bij {k.jaar - 1}</Knop>
          )}
        </div>
      ))}
      <div className="mt-2">{k.alleenTerug
        ? <Knop primair onClick={() => onBevestig(k.key)}>Klopt, terugbetaling</Knop>
        : <Knop onClick={() => onBevestig(k.key)}>Klopt zo (bijv. terugbetalingen)</Knop>}</div>
    </div>
  );
}

// nieuw-V3R0 — teruggave-regel, omschrijving uitklapbaar (wens Boska 11-11)
function TeruggaveRegel({ t, children, knoppen }) {
  const [open, setOpen] = useState(false);
  const tekst = t.fullDescription || t.description;
  return (
    <div className="flex flex-wrap items-center gap-2 mt-1">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} title={open ? "Omschrijving verbergen" : "Omschrijving tonen"}
        className="flex-1 min-w-[14rem] text-left inline-flex items-center gap-1 hover:underline">
        {open ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
        <span>{children}</span>
      </button>
      {knoppen}
      {open && tekst && <p className="basis-full whitespace-normal break-words text-xs text-slate-600 bg-white/70 rounded px-2 py-1">{tekst}</p>}
    </div>
  );
}

// beide-V11R7 — omzet in het factuurjaar (classification/factuurjaar.js): wat er per jaar uit begin volgend jaar bij is gekomen.
function FactuurjaarBlok({ overzicht, uit, onFactuurjaar, onFactuurjaarBoeking }) {
  const [toon, setToon] = useState(null);
  if (!overzicht || overzicht.length === 0) return null;
  return (
    <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sky-900">
      <h4 className="font-semibold mb-1">Omzet in het jaar van de factuur</h4>
      <p className="text-sky-800 mb-2">
        Ontvangsten in januari–juni met een eigen factuurnummer van het jaar ervoor tellen als omzet van dat jaar (factuurstelsel, zoals een accountant
        rekent; btw in het vierde kwartaal). Alleen als dat jaar ook geladen is.
      </p>
      {overzicht.map((r) => (
        <div key={r.jaar} className="rounded-md bg-white border border-sky-100 p-2 mb-1.5">
          <p>
            <strong>{r.jaar}</strong>: {r.aantal} ontvangst{r.aantal === 1 ? "" : "en"} uit {r.jaar + 1}, samen <strong>{eur(r.bedrag)}</strong> (incl. btw), {uit ? "zou" : "telt"} mee in {r.jaar}
            {r.aantalUit > 0 && !uit && <> · {r.aantalUit} bewust in {r.jaar + 1} gelaten ({eur(r.bedragUit)})</>}
            {" "}<button type="button" className="underline" onClick={() => setToon(toon === r.jaar ? null : r.jaar)}>{toon === r.jaar ? "verbergen" : "bekijken"}</button>
          </p>
          {toon === r.jaar && (
            <ul className="mt-1 space-y-0.5 text-slate-700">
              {r.items.map((t) => (
                <li key={t.id} className="flex flex-wrap items-center gap-2">
                  <span className="flex-1 min-w-[14rem]">{dat(t.date)} · {eur(t.amount)} · {t.counterparty || "(geen naam)"} · <span className="text-slate-500">{t.description}</span></span>
                  {!uit && (t.factuurjaarVerschoven
                    ? <Knop onClick={() => onFactuurjaarBoeking(t.id, true)}>Toch in {r.jaar + 1}</Knop>
                    : <Knop onClick={() => onFactuurjaarBoeking(t.id, false)}>In {r.jaar} tellen</Knop>)}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      <div className="mt-1.5">
        {uit
          ? <Knop primair onClick={() => onFactuurjaar(false)}>Omzet in het factuurjaar tellen</Knop>
          : <Knop onClick={() => onFactuurjaar(true)}>Alles in het jaar van ontvangst tellen (kasstelsel)</Knop>}
      </div>
    </div>
  );
}


// nieuw-V11R0 — regressietest 5-12 (akkoord Boska "Alle"): uitgaven als omzet, dubbele betalingen, btw-schuld, lease en auto.
// V1R5 — Boska 7-12: de boekingen zelf bekijken (datum, bedrag, omschrijving), per jaar op volgorde.
function BoekingenLijst({ boekingen = [] }) {
  const [open, setOpen] = useState(false);
  if (!boekingen.length) return null;
  const lijst = [...boekingen].sort((a, b) => new Date(a.date) - new Date(b.date));
  return (
    <div className="mt-1">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="inline-flex items-center gap-1 text-slate-600 hover:underline">
        {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        {open ? "Boekingen verbergen" : `Boekingen bekijken (${lijst.length})`}
      </button>
      {open && (
        <table className="mt-1 w-full text-xs">
          <tbody>
            {lijst.map((b) => (
              <tr key={b.id} className="border-t border-slate-100 align-top">
                <td className="py-1 pr-2 whitespace-nowrap">{new Date(b.date).toLocaleDateString("nl-NL")}</td>
                <td className="py-1 pr-2 text-right whitespace-nowrap font-mono">{eur(b.bedrag)}</td>
                <td className="py-1 text-slate-600 break-words">{b.omschrijving}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
function VerplaatsKeuze({ ids, onVerplaats, naam }) {
  const [keuze, setKeuze] = useState("");
  if (!onVerplaats) return null;
  return (
    <span className="inline-flex items-center gap-1.5">
      <CategorieSelect value={keuze || null} onChange={setKeuze} placeholder="kies categorie…" className="rounded-full border border-slate-300 bg-white px-2 py-1 text-xs max-w-[14rem]" />
      {keuze && <Knop primair onClick={() => { onVerplaats(ids, keuze, naam); setKeuze(""); }}>Toepassen</Knop>}
    </span>
  );
}
function DubbelItem({ d, onBevestig, onVerwijderDubbel }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex-1 min-w-[16rem] text-left inline-flex items-start gap-1 hover:underline">
          {open ? <ChevronDown className="w-4 h-4 shrink-0 mt-0.5" /> : <ChevronRight className="w-4 h-4 shrink-0 mt-0.5" />}
          <span>{dat(d.date)} · <strong>{d.naam}</strong> · {d.aantal}× {eur(d.bedrag)} · {d.categorie}{d.zelfdeSaldo ? <span className="text-amber-800"> · zelfde saldo na boeking: dubbel ingelezen</span> : d.boekingen.every((b) => b.saldo != null) ? <span className="text-slate-500"> · saldo deels gelijk: controleer of het dubbel is ingelezen</span> : null}</span>
        </button>
        <Knop onClick={() => onBevestig(d.key)}>OK, {d.aantal}× betaald</Knop>
        {onVerwijderDubbel && new Set(d.boekingen.filter((b) => b.saldo != null).map((b) => b.saldo)).size <= 1 && <Knop primair onClick={() => onVerwijderDubbel(d.extraIds)}>Dubbel: {d.aantal - 1} verwijderen</Knop>}
      </div>
      {open && (
        <table className="mt-2 w-full text-xs">
          <thead><tr className="text-slate-500"><th className="text-left">Datum</th><th className="text-right">Bedrag</th><th className="text-right">Saldo na boeking</th><th className="text-left pl-3">Bestand</th><th className="text-left">Omschrijving</th></tr></thead>
          <tbody>{d.boekingen.map((b) => (
            <tr key={b.id} className="align-top"><td>{dat(b.date)}</td><td className="text-right">{eur(b.bedrag)}</td><td className="text-right">{b.saldo == null ? "—" : eur(b.saldo)}</td><td className="pl-3 break-all">{b.bestand}</td><td className="break-words">{b.omschrijving}</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}
// V3R9 — zelfde factuur meer keer betaald terwijl het saldo klopt: alleen een tip, geen vraag.
function DubbelTip({ d, onBevestig }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex-1 min-w-[16rem] text-left inline-flex items-start gap-1 hover:underline">
          {open ? <ChevronDown className="w-4 h-4 shrink-0 mt-0.5" /> : <ChevronRight className="w-4 h-4 shrink-0 mt-0.5" />}
          <span>
            Zelfde factuur {d.aantal}× betaald{d.terug?.bedrag > 0 ? `, ${eur(d.terug.bedrag)} al teruggeboekt` : ""}, {d.terug ? eur(d.terug.open) : "mogelijk"}{d.terug ? " mogelijk" : ""} terug te vragen: {dat(d.date)} · <strong>{d.naam}</strong> · {d.aantal}× {eur(d.bedrag)}
            {d.terug?.mogelijk?.length > 0 && <span className="block text-amber-800">Mogelijke terugboeking: {d.terug.mogelijk.map((b) => `${dat(b.date)} ${eur(b.bedrag)}`).join(", ")}. Controleer of die bij deze factuur hoort.</span>}
          </span>
        </button>
        <Knop onClick={() => onBevestig(d.key)}>Verbergen</Knop>
      </div>
      {open && (
        <table className="mt-2 w-full text-xs">
          <thead><tr className="text-slate-500"><th className="text-left">Datum</th><th className="text-right">Bedrag</th><th className="text-right">Saldo na boeking</th><th className="text-left pl-3">Omschrijving</th></tr></thead>
          <tbody>{[...d.boekingen, ...(d.terug?.boekingen || []), ...(d.terug?.mogelijk || []).map((b) => ({ ...b, mogelijk: true }))].map((b) => (
            <tr key={b.id} className="align-top"><td>{dat(b.date)}</td><td className={`text-right ${b.mogelijk ? "text-amber-700" : b.bedrag > 0 ? "text-emerald-700" : ""}`}>{eur(b.bedrag)}</td><td className="text-right">{b.saldo == null ? "—" : eur(b.saldo)}</td><td className="pl-3 break-words">{b.mogelijk ? "(mogelijke terugboeking) " : b.bedrag > 0 ? "(terugboeking) " : ""}{b.omschrijving}</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}
// V3R3 — controle 22-12 punt 2.5 (mockup akkoord Boska 22-12): per jaar Ja/Nee per bedrijfsmiddel voor de KIA. Alleen Ja telt in de winst.
const datumNl = (d) => { const [y, m, dd] = String(d || "").slice(0, 10).split("-"); return dd ? `${dd}-${m}-${y}` : String(d || ""); };
function KiaVraag({ j, onKia }) {
  return (
    <div className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
      <h4 className="font-semibold text-slate-800 mb-1">Investeringsaftrek (KIA) {j.jaar}: telt dit bedrijfsmiddel mee?</h4>
      <p className="text-slate-500 mb-2">Nee bij bijvoorbeeld grond, een woning, iets gekocht van je partner of familie, of een personenauto (behalve 0 g CO2/km). Twijfel? Laat het open: dan telt het niet mee.</p>
      {j.items.map((i) => (
        <div key={`${i.soort}|${i.key}|${i.segment ?? ""}`} className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 mb-1.5 ${i.klein ? "opacity-60" : ""}`}>
          <div className="min-w-[12rem]">
            <strong>{i.naam}</strong>
            <div className="text-slate-500">{datumNl(i.datum)} · {eur(i.bedrag)} excl. btw{i.klein ? " · minder dan € 450, telt niet mee" : i.antwoord === "open" ? (i.eerderWaarschijnlijk ? " · eerder: waarschijnlijk kwalificerend, nog bevestigen" : " · nog niet beantwoord") : ""}</div>
          </div>
          {!i.klein && (
            <div className="flex gap-2">
              <button type="button" onClick={() => onKia(i, "ja")} className={`rounded-lg px-3 py-2 text-sm font-semibold ${i.antwoord === "ja" ? "bg-emerald-600 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>{i.antwoord === "ja" ? "✓ " : ""}Ja, telt mee</button>
              <button type="button" onClick={() => onKia(i, "uitgesloten")} className={`rounded-lg px-3 py-2 text-sm font-semibold ${i.antwoord === "nee" ? "bg-slate-600 text-white" : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`}>{i.antwoord === "nee" ? "✓ " : ""}Nee</button>
            </div>
          )}
        </div>
      ))}
      <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
        Investeringen met Ja: <strong>{eur(j.jaTotaal)}</strong> → KIA <strong>{eur(j.kiaJa)}</strong>.{j.kiaJa > 0 ? " Deze aftrek zit nu in de winst en de aangifte." : ""}
        {j.open.length > 0 && <div className="text-slate-500">Nog open: {j.open.map((i) => `${i.naam} ${eur(i.bedrag)}`).join(", ")}.{j.kiaAlsOpenJa !== j.kiaJa ? ` Als ${j.open.length === 1 ? "dit meetelt" : "deze meetellen"}: KIA ${eur(j.kiaAlsOpenJa)}.` : ""}</div>}
      </div>
    </div>
  );
}

// V4R9 — Boska 24-12: belastingbetaling of teruggaaf zonder jaar in omschrijving of kenmerk. Kies het jaar (en bij btw het
// kwartaal) waar de belasting over gaat, of "telt niet mee". Bewaard in bevestigdeControles "belJaar|<id>".
const SOORT_NAAM = { ib: "inkomstenbelasting", zvw: "Zvw", ob: "btw" };
function BelastingJaarItem({ b, onBelastingJaar }) {
  const tx = b.tx;
  const [jaar, setJaar] = useState(String(b.voorstel || b.jaar - 1));
  const [kw, setKw] = useState("");
  const jaren = [b.jaar + 1, b.jaar, b.jaar - 1, b.jaar - 2, b.jaar - 3, b.jaar - 4];
  const d = tx.date instanceof Date ? tx.date : new Date(tx.date);
  const veld = "min-h-[44px] rounded-lg border border-slate-300 bg-white px-2 text-sm";
  return (
    <div className="rounded-lg bg-white border border-slate-100 p-3 mb-2" data-testid="belasting-jaar-vraag">
      <p>
        <strong>{eur(Math.abs(tx.amount))}</strong> {tx.amount > 0 ? "ontvangen" : "betaald"} op {d.toLocaleDateString("nl-NL")}{" "}
        {tx.amount > 0 ? "van" : "aan"} <strong>{tx.counterparty || "onbekend"}</strong> · {tx.category}
      </p>
      <p className="text-slate-500 break-words">{tx.fullDescription || tx.description || "(geen omschrijving)"}</p>
      {!/belastingdienst/i.test(String(tx.counterparty || "")) && (
        <p className="text-amber-800">Deze boeking komt niet van de Belastingdienst. Is het bijvoorbeeld geld van een eigen rekening, kies dan "Telt niet mee" en deel de boeking anders in.</p>
      )}
      {b.voorstel && <p className="text-slate-500">Voorstel: {b.voorstel} (btw ontvangen in december gaat meestal over dat jaar). Telt nu al zo mee.</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <label className="text-sm text-slate-600">Over {SOORT_NAAM[b.soort]} van
          <select className={`${veld} ml-1`} value={jaar} onChange={(e) => setJaar(e.target.value)}>
            {jaren.map((j) => <option key={j} value={j}>{j}</option>)}
          </select>
        </label>
        {b.soort === "ob" && (
          <select className={veld} value={kw} onChange={(e) => setKw(e.target.value)} aria-label="Kwartaal">
            <option value="">kwartaal onbekend</option>
            {[1, 2, 3, 4].map((k) => <option key={k} value={k}>{k}e kwartaal</option>)}
          </select>
        )}
        <Knop primair onClick={() => onBelastingJaar(tx, { jaar: Number(jaar), kwartaal: kw ? Number(kw) : null })}>Opslaan</Knop>
        <Knop onClick={() => onBelastingJaar(tx, { geen: true })}>Telt niet mee</Knop>
      </div>
    </div>
  );
}
// V4R9 (foutenreview) — gemaakte keuzes blijven zichtbaar (ingeklapt) en zijn te wijzigen.
function BelastingJaarGekozen({ lijst, onBelastingJaar }) {
  const [open, setOpen] = useState(false);
  if (!lijst?.length) return null;
  return (
    <div className="mt-1 mb-2">
      <button type="button" onClick={() => setOpen((o) => !o)} className="min-h-[44px] text-sm font-semibold text-blue-700 underline" data-testid="belasting-jaar-gekozen">
        {open ? "Verberg" : "Bekijk"} gekozen belastingjaren ({lijst.length})
      </button>
      {open && lijst.map(({ tx, keuze }) => {
        const d = tx.date instanceof Date ? tx.date : new Date(tx.date);
        const wat = keuze.geen ? "telt niet mee" : `over ${keuze.jaar}${keuze.kwartaal ? `, kwartaal ${keuze.kwartaal}` : ""}`;
        return (
          <div key={tx.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-white border border-slate-100 px-3 py-2 mb-1 text-sm">
            <span className="text-slate-700">{Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("nl-NL")} · {tx.counterparty || "onbekend"} · {eur(tx.amount)}</span>
            <span className="font-semibold text-slate-900">{wat}</span>
            <button type="button" onClick={() => onBelastingJaar(tx, null)} className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700">Wijzigen</button>
          </div>
        );
      })}
    </div>
  );
}
function BelastingJaarVragen({ lijst, gekozen, onBelastingJaar }) {
  if ((!lijst?.length && !gekozen?.length) || !onBelastingJaar) return null;
  return (
    <div>
      <h4 className="font-semibold text-slate-800 mb-1.5">Belasting: over welk jaar?</h4>
      {lijst?.length > 0 && <p className="text-slate-500 mb-1.5">In de omschrijving en het betalingskenmerk staat niet over welk jaar deze betaling of teruggaaf gaat. Het Overzicht telt hem pas mee bij "al betaald" als het jaar gekozen is.</p>}
      {(lijst || []).map((b) => <BelastingJaarItem key={b.tx.id} b={b} onBelastingJaar={onBelastingJaar} />)}
      <BelastingJaarGekozen lijst={gekozen} onBelastingJaar={onBelastingJaar} />
    </div>
  );
}
// V5R1 — Boska 24-12: overboeking "teruggave belasting" tussen eigen rekeningen. De app kiest niet zelf: geen passende ontvangst
// van de Belastingdienst of een ander bedrag, of een eigen keuze die vervalt door een extra ingelezen rekening → hier laten zien.
const datumTx = (d) => { const x = d instanceof Date ? d : new Date(d); return Number.isNaN(x.getTime()) ? "" : x.toLocaleDateString("nl-NL"); };
export function teruggaafTekst(k) {
  return k.boekingen.map((b) => `${String(b.soort || "").replace(/^Belastingen: /, "")}${b.jaar ? ` ${b.jaar}` : ""} ${eur(b.amount)} (${datumTx(b.date)})`).join(" + ");
}
function TeruggaafOverbVragen({ lijst, onBevestig }) {
  if (!lijst?.length) return null;
  return (
    <div>
      <h4 className="font-semibold text-slate-800 mb-1.5">Overboeking tussen eigen rekeningen</h4>
      {lijst.map((tx) => {
        const k = tx.teruggaafKoppeling;
        return (
          <div key={tx.id} className="rounded-lg bg-white border border-slate-100 p-3 mb-2" data-testid="teruggaaf-overb">
            <p><strong>{datumTx(tx.date)}</strong> · {tx.counterparty || "eigen rekening"} · <strong>{eur(tx.amount)}</strong> · "{tx.description || tx.fullDescription}"</p>
            {tx.vervallenKeuze && (
              <p className="text-amber-800">Je koos eerder "{tx.vervallenKeuze}" voor deze boeking. Nu de andere rekening ook is ingelezen, is het een overboeking tussen eigen rekeningen ({tx.category}) en geldt die keuze niet meer.</p>
            )}
            {k && k.boekingen.length > 0 && (
              <p>Ontvangen van de Belastingdienst op de rekening waar het geld vandaan kwam: {teruggaafTekst(k)}{k.boekingen.length > 1 ? `, samen ${eur(k.som)}` : ""}. Die teruggaaf telt zelf bij "al betaald"; de overboeking telt niet mee.{!k.exact && <> Het bedrag is niet gelijk: misschien een deel of afgerond.</>}</p>
            )}
            {k && k.boekingen.length === 0 && (
              <p>Er is geen ontvangst van de Belastingdienst gevonden op de rekening waar het geld vandaan kwam (tot 31 dagen ervoor). Staat die teruggaaf op een rekening die niet is ingelezen, dan telt hij nergens mee.</p>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Knop primair onClick={() => onBevestig(teruggaafOverbSleutel(tx))}>Gezien, klopt zo</Knop>
            </div>
          </div>
        );
      })}
    </div>
  );
}
// V5R1 — besluit Boska 24-12: per kenteken één keer kiezen of de auto van de zaak is. Alleen dan telt de motorrijtuigenbelasting
// als autokosten (ook als die van de privérekening is betaald). Beantwoorde kentekens blijven zichtbaar om te wijzigen.
function KentekenVragen({ lijst, onKenteken }) {
  const [openGekozen, setOpenGekozen] = useState(false);
  if (!lijst?.length || !onKenteken) return null;
  const open = lijst.filter((k) => !k.keuze), gekozen = lijst.filter((k) => k.keuze);
  const perJaar = (k) => Object.entries(k.perJaar).sort(([a], [b]) => a - b).map(([j, b]) => `${j}: ${eur(b)}`).join(" · ");
  return (
    <div>
      <h4 className="font-semibold text-slate-800 mb-1.5">Motorrijtuigenbelasting: auto van de zaak of privé?</h4>
      {open.length > 0 && <p className="text-slate-500 mb-1.5">Alleen voor een auto van de zaak telt de motorrijtuigenbelasting als autokosten, ook als die van de privérekening is betaald. Tot je kiest, telt hij mee als autokosten.</p>}
      {open.map((k) => (
        <div key={k.kenteken} className="rounded-lg bg-white border border-slate-100 p-3 mb-2" data-testid="kenteken-vraag">
          <p><strong className="font-mono">{k.kenteken}</strong> · {k.aantal} betaling{k.aantal === 1 ? "" : "en"} van de {k.rekeningen.join(" en ")}{k.bijLease ? " · staat bij een lease in dit dossier" : ""}</p>
          <p className="text-slate-500">{perJaar(k)}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Knop primair onClick={() => onKenteken(k.kenteken, "zaak")}>Auto van de zaak</Knop>
            <Knop onClick={() => onKenteken(k.kenteken, "prive")}>Privéauto</Knop>
          </div>
        </div>
      ))}
      {gekozen.length > 0 && (
        <div className="mt-1 mb-2">
          <button type="button" onClick={() => setOpenGekozen((o) => !o)} className="min-h-[44px] text-sm font-semibold text-blue-700 underline" data-testid="kenteken-gekozen">
            {openGekozen ? "Verberg" : "Bekijk"} gekozen kentekens ({gekozen.length})
          </button>
          {openGekozen && gekozen.map((k) => (
            <div key={k.kenteken} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-white border border-slate-100 px-3 py-2 mb-1 text-sm">
              <span className="font-mono text-slate-700">{k.kenteken}</span>
              <span className="font-semibold text-slate-900">{k.keuze === "zaak" ? "auto van de zaak" : "privéauto (telt niet als kosten)"}</span>
              <button type="button" onClick={() => onKenteken(k.kenteken, null)} className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700">Wijzigen</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
function ExtraControles({ data, onBevestig, onBevestigAlles, onVerplaats, onOpenLease, onVerwijderDubbel, onActivaExcl, onKia, onKorGrens, onBelastingJaar, onKenteken }) {
  const uitOmzet = data.uitgavenAlsOmzet || [], dubbel = data.dubbeleBetalingen || [], lease = data.leaseSignalen || [], btw = data.btwSchuld;
  const inclBtw = data.activaInclBtw || [];
  const buitenland = data.buitenlandVerlegd || [];
  const korVerlegd = data.korVerlegd || [];
  const korGrens = data.korGrens || [];
  const kiaVragen = onKia ? data.kiaVragen || [] : [];
  const belastingJaar = onBelastingJaar ? data.belastingJaar || [] : [];
  const belastingGekozen = onBelastingJaar ? data.belastingJaarGekozen || [] : [];
  const teruggaafOverb = data.teruggaafOverb || [];
  const kentekens = onKenteken ? data.kentekens || [] : [];
  if (!uitOmzet.length && !dubbel.length && !lease.length && !btw && !inclBtw.length && !buitenland.length && !korVerlegd.length && !korGrens.length && !kiaVragen.length && !belastingJaar.length && !belastingGekozen.length && !teruggaafOverb.length && !kentekens.length) return null;
  return (
    <>
      <TeruggaafOverbVragen lijst={teruggaafOverb} onBevestig={onBevestig} />
      <KentekenVragen lijst={kentekens} onKenteken={onKenteken} />
      <BelastingJaarVragen lijst={belastingJaar} gekozen={belastingGekozen} onBelastingJaar={onBelastingJaar} />
      {kiaVragen.map((j) => <KiaVraag key={j.jaar} j={j} onKia={onKia} />)}
      {/* V3R5 — mockup V3R5 (akkoord Boska 22-12): boven € 20.000 omzet stopt de KOR direct, vanaf de verkoop waarmee de grens wordt overschreden. */}
      {korGrens.length > 0 && (
        <div>
          <h4 className="font-semibold text-slate-800 mb-1.5">KOR: omzetgrens van € 20.000 overschreden</h4>
          {korGrens.map((g) => (
            <div key={g.jaar} className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
              <p>In <strong>{g.jaar}</strong> komt de omzet op {g.datum.slice(8, 10)}-{g.datum.slice(5, 7)}-{g.jaar} boven € 20.000: <strong>{g.tx.counterparty || g.tx.description || "boeking"}</strong> {eur(g.tx.amount)} (omzet daarvoor {eur(g.voor)}, daarna {eur(g.na)}).</p>
              <p className="text-slate-500">Dan stopt de KOR direct. Over deze verkoop en alles daarna reken je weer btw, ook midden in een kwartaal. Hoort een deel van de inkomsten niet bij de omzet (bijvoorbeeld een lening of een terugbetaling), deel die boekingen dan eerst anders in.</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {onKorGrens && <Knop primair onClick={() => onKorGrens(g)}>KOR stopt hier</Knop>}
                <Knop onClick={() => (onBevestigAlles ? onBevestigAlles([`korGrens|${g.jaar}`]) : onBevestig(`korGrens|${g.jaar}`))}>Klopt niet, KOR loopt door</Knop>
              </div>
            </div>
          ))}
        </div>
      )}
      {/* V3R2 — besluit Boska 22-12: KOR + buitenlandse diensten. Verlegde btw wel aangeven en betalen, geen aftrek; de betaling is kosten. */}
      {korVerlegd.length > 0 && (
        <div>
          <h4 className="font-semibold text-slate-800 mb-1.5">KOR: btw over buitenlandse diensten wel betalen</h4>
          {korVerlegd.map((j) => (
            <div key={j.jaar} className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
              <p><strong>{j.jaar}</strong>: diensten uit het buitenland: {j.leveranciers.join(", ")}, samen <strong>{eur(j.bedrag)}</strong>. Daarover is <strong>{eur(j.btw)}</strong> btw verschuldigd (21%).
                {j.betaald > 0.004 ? ` Volgens de bank is in ${j.jaar} ${eur(j.betaald)} omzetbelasting betaald.` : ` Volgens de bank is in ${j.jaar} nog geen omzetbelasting betaald.`}</p>
              <p className="text-slate-500">Ook met de KOR is bij deze diensten de btw verlegd: je geeft die btw aan (rubriek 4a of 4b) en betaalt hem, en je mag hem niet aftrekken. De betaling aan de Belastingdienst (categorie "Belastingen: OB") telt daarom als kosten in de winst. Staat er op de factuur toch Nederlandse btw, dan hoeft dit niet.</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Knop primair onClick={() => (onBevestigAlles ? onBevestigAlles([`korVerlegd|${j.jaar}`]) : onBevestig(`korVerlegd|${j.jaar}`))}>Gezien, aangegeven of geregeld</Knop>
              </div>
            </div>
          ))}
        </div>
      )}
      {/* V3R0 — buitenlandse digitale diensten: standaard btw verlegd (4b, per saldo € 0); per leverancier om te zetten naar NL-btw. */}
      {buitenland.length > 0 && (
        <div>
          <h4 className="font-semibold text-slate-800 mb-1.5">Buitenlandse diensten: btw verlegd?</h4>
          {buitenland.map((b) => (
            <div key={b.naam} className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
              <p><strong>{b.naam}</strong>: {b.aantal}× betaald, samen <strong>{eur(b.bedrag)}</strong> ({b.jaren.join(", ")}).
                {b.nl ? " Nu gerekend met Nederlandse btw (21% voorbelasting in het bedrag)." : " Nu gerekend als factuur zonder btw: de btw is verlegd (rubriek 4b, per saldo € 0) en de kosten zijn het hele bedrag."}</p>
              <p className="text-slate-500">Staat er op de factuur geen btw (btw-nummer opgegeven), dan is de btw verlegd. Staat er 21% btw op, kies dan "met Nederlandse btw".</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Knop primair onClick={() => (onBevestigAlles ? onBevestigAlles([`verlegd|${b.naam}`]) : onBevestig(`verlegd|${b.naam}`))}>Klopt, factuur zonder btw</Knop>
                <Knop onClick={() => (onBevestigAlles ? onBevestigAlles([`verlegd|${b.naam}`, `verlegdNL|${b.naam}`]) : onBevestig(`verlegdNL|${b.naam}`))}>Factuur was met Nederlandse btw</Knop>
              </div>
            </div>
          ))}
        </div>
      )}
      {inclBtw.length > 0 && (
        <div>
          <h4 className="font-semibold text-slate-800 mb-1.5">Aanschafwaarde inclusief btw</h4>
          {inclBtw.map((a) => (
            <div key={a.key} className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
              <p><strong>{a.naam}</strong> ({dat(a.datum)}): aanschafwaarde {eur(a.incl)} is het bankbedrag inclusief {eur(a.btw)} btw. Die btw is al voorbelasting.</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {onActivaExcl && <Knop primair onClick={() => onActivaExcl(a.key, a.excl)}>{eur(a.excl)} excl. btw invullen</Knop>}
              </div>
            </div>
          ))}
        </div>
      )}
      {uitOmzet.length > 0 && (
        <div>
          <h4 className="font-semibold text-slate-800 mb-1.5">Uitgaven geboekt als omzet</h4>
          {uitOmzet.map((u) => (
            <div key={u.key} className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
              <p><strong>{u.naam}</strong>: {u.aantal}× betaald, samen <strong>{eur(u.bedrag)}</strong> ({u.jaren.join(", ")}), nu op {u.categorie}.</p>
              <BoekingenLijst boekingen={u.boekingen} />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="text-slate-500">Zet op:</span>
                <VerplaatsKeuze ids={u.ids} onVerplaats={onVerplaats} naam={u.naam} />
                <Knop onClick={() => onBevestig(u.key)}>Klopt, creditnota of terugbetaling</Knop>
              </div>
            </div>
          ))}
        </div>
      )}
      {dubbel.some((d) => d.tip) && (
        <div>
          <h4 className="font-semibold text-slate-800 mb-1.5">Tip: mogelijk te veel betaald</h4>
          {dubbel.filter((d) => d.tip).map((d) => <DubbelTip key={d.key} d={d} onBevestig={onBevestig} />)}
          <p className="text-xs text-slate-400">De bank heeft elke betaling apart afgeschreven (het saldo klopt), dus de boekhouding klopt. Telt niet als open punt.</p>
        </div>
      )}
      {dubbel.some((d) => !d.tip) && (
        <div>
          <h4 className="font-semibold text-slate-800 mb-1.5">Dubbele betalingen</h4>
          {dubbel.filter((d) => !d.tip).map((d) => <DubbelItem key={d.key} d={d} onBevestig={onBevestig} onVerwijderDubbel={onVerwijderDubbel} />)}
          <p className="text-xs text-slate-400">Zelfde dag, bedrag, tegenpartij en omschrijving.</p>
        </div>
      )}
      {btw && (
        <div>
          <h4 className="font-semibold text-slate-800 mb-1.5">Btw-schuld loopt op</h4>
          <div className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
            <table className="w-full max-w-xl">
              <thead><tr className="text-slate-500"><th className="text-left">Jaar</th><th className="text-right">Btw volgens de app</th><th className="text-right">Betaald</th><th className="text-right">Schuld eind jaar</th>{btw.heeftOverig && <th className="text-right">Op Belastingen: overig</th>}</tr></thead>
              <tbody>{btw.rijen.map((r) => <tr key={r.jaar}><td>{r.jaar}</td><td className="text-right">{eur(r.verschuldigd)}</td><td className="text-right">{eur(r.betaald)}</td><td className="text-right font-semibold">{eur(r.schuld)}</td>{btw.heeftOverig && <td className="text-right">{eur(r.overig)}</td>}</tr>)}</tbody>
            </table>
            <p className="mt-1.5 text-slate-600">{btw.heeftOverig ? "Btw-betalingen horen op Belastingen: OB. Staan ze op Belastingen: overig, of staat omzet of voorbelasting verkeerd?" : "Ontbreken btw-betalingen (categorie Belastingen: OB), of staat omzet of voorbelasting verkeerd?"}</p>
            <div className="mt-2"><Knop onClick={() => onBevestig(btw.key)}>Klopt zo</Knop></div>
          </div>
        </div>
      )}
      {lease.length > 0 && (
        <div>
          <h4 className="font-semibold text-slate-800 mb-1.5">Lease en auto nakijken</h4>
          {lease.map((l) => (
            <div key={l.key} className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
              <p><strong>{l.naam}</strong>: {l.tekst}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {l.leaseKey && onOpenLease && <Knop primair onClick={() => onOpenLease(l.leaseKey)}>Lease openen</Knop>}
                {l.voorstel && onVerplaats && <Knop primair onClick={() => onVerplaats(l.txIds, l.voorstel, l.naam)}>Zet op {l.voorstel}</Knop>}
                {l.txIds && !l.voorstel && <><span className="text-slate-500">Zet op:</span><VerplaatsKeuze ids={l.txIds} onVerplaats={onVerplaats} naam={l.naam} /></>}
                <Knop onClick={() => onBevestig(l.key)}>Klopt zo</Knop>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default function AanvullendeControles({ data, onBevestig, onBevestigAlles, onToepassenTerugkerend, onToepassenTerugkerendAlle, onVerplaatsBijschrijvingen, onFactuurjaar, onFactuurjaarBoeking, onKostenVorigJaar, onOpenLease, onVerwijderDubbel, onActivaExcl, onKia, onKorGrens, onBelastingJaar, onKenteken }) {
  const [openOverride, setOpenOverride] = useState(null);
  const dicht = useSubkaartDicht();
  const sprongRef = useOpenOnJump(setOpenOverride);
  if (!data) return null;
  const { dekking, terugkerend, sprongen } = data;
  const kostenIn = data.kostenIn || [];
  // 15V7: jaarverschillen (sprongen) zijn "inzicht" en tellen niet mee als punt om te bekijken.
  const totaal = telAanvullend(data); // V3R7 — zelfde telling als kaart, menu en kop
  const gatenAlleen = !!data.gatenAlleen;
  const open = openOverride === null ? !dicht && totaal > 0 : openOverride;
  const nTip = (data.dubbeleBetalingen || []).filter((d) => d.tip).length;
  const inzichtTekst = (sprongen.length > 0 ? ` · inzicht: ${sprongen.length}` : "") + (nTip > 0 ? ` · tip: ${nTip}` : "");
  return (
    <section ref={sprongRef} className={`rounded-xl border-2 ${totaal > 0 ? "border-amber-300 bg-amber-50" : "border-emerald-200 bg-emerald-50"}`}>
      <button aria-expanded={open} onClick={() => setOpenOverride(!open)} className="w-full flex items-center gap-2 px-4 py-3 text-left">
        {totaal > 0 ? <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" /> : <Check className="h-4 w-4 text-emerald-600 shrink-0" />}
        <span className={`text-sm font-semibold ${totaal > 0 ? "text-amber-900" : "text-emerald-900"}`}>
          Aanvullende controles — {totaal > 0 ? `${totaal} punt${totaal === 1 ? "" : "en"} om te bekijken` : "geen bijzonderheden"}{inzichtTekst}
        </span>
        <span className="flex-1" />
        {open ? <ChevronDown className="h-4 w-4 text-slate-400" /> : <ChevronRight className="h-4 w-4 text-slate-400" />}
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-4 text-xs text-slate-700">
          <p className="text-slate-500">Dit zijn suggesties, geen verplichte stappen. "Klopt zo" en "Verdeling laten zoals hij is" laten alles ongewijzigd; de app onthoudt alleen dat het is bekeken.</p>

          <div>
            <h4 className="font-semibold text-slate-800 mb-1.5">Dekking per rekening</h4>
            {dekking.rekeningen.map((r) => (
              <div key={r.key} className="rounded-lg bg-white border border-slate-100 p-3 mb-2">
                <p className="font-semibold mb-1.5">{r.label}{r.type ? ` · ${r.type === "Zakelijk" ? "zakelijk" : "privé"}` : ""}</p>
                <div className="space-y-0.5">
                  {Object.entries(r.jaren).map(([jaar, maanden]) => (
                    <div key={jaar} className="flex items-center gap-2">
                      <span className="w-9 text-slate-500">{jaar}</span>
                      <div className="flex gap-0.5">
                        {maanden.map((st, i) => <span key={i} title={`${MAANDEN[i]} ${jaar}: ${st === "data" ? "transacties aanwezig" : st === "leeg-ok" ? "geen mutaties (klopt met saldo)" : st === "leeg" ? "geen transacties — ontbreekt er een afschrift?" : "buiten de geladen periode"}`} className={`h-3.5 w-5 rounded-sm ${KLEUR[st]}`} />)}
                      </div>
                    </div>
                  ))}
                </div>
                {r.verdacht.length > 0 ? (
                  <div className="mt-2 rounded-md bg-amber-50 border border-amber-200 p-2">
                    <p>Geen transacties in <strong>{r.verdachtLabels.join(", ")}</strong>{r.heeftSaldo ? "" : " (dit bestand heeft geen saldokolom om dat te controleren)"}. Ontbreekt er een afschrift?</p>
                    <div className="mt-1.5"><Knop onClick={() => r.verdacht.forEach((m) => onBevestig(`dekking|${r.key}|${m}`))}>Klopt zo, geen mutaties</Knop></div>
                  </div>
                ) : <p className="mt-1.5 text-emerald-700">Geen gaten gevonden.</p>}
              </div>
            ))}
            {/* release31V4 — maanden waarin maar één van beide rekeningen geladen is */}
            {(data.eenzijdig || []).length > 0 && (
              <div className="mb-2 rounded-md border border-sky-200 bg-sky-50 p-2 text-sky-900">
                {data.eenzijdig.map((e) => (
                  <p key={e.tekst + e.alleen}><strong>{e.tekst}</strong>: alleen {e.alleen} geladen.</p>
                ))}
                <p className="mt-1 text-sky-800">In die maanden kan de controle zakelijk ↔ privé overboekingen niet koppelen; ze tellen daar niet als open punt. De indeling in categorieën werkt gewoon. Zijn de afschriften van de andere rekening er, laad ze dan ook.</p>
              </div>
            )}
            <p className="text-xs text-slate-400">Groen = transacties · grijs = geen mutaties (saldo klopt) · amber = controleren · licht = buiten de geladen periode</p>
          </div>

          <ExtraControles data={data} onBevestig={onBevestig} onBevestigAlles={onBevestigAlles} onVerplaats={onVerplaatsBijschrijvingen} onOpenLease={onOpenLease} onVerwijderDubbel={onVerwijderDubbel} onActivaExcl={onActivaExcl} onKia={onKia} onKorGrens={onKorGrens} onBelastingJaar={onBelastingJaar} onKenteken={onKenteken} />

          <FactuurjaarBlok overzicht={data.factuurjaar} uit={data.factuurjaarUit} onFactuurjaar={onFactuurjaar} onFactuurjaarBoeking={onFactuurjaarBoeking} />

          <div>
            <h4 className="font-semibold text-slate-800 mb-1.5">Terugkerende betalingen in verschillende categorieën</h4>
            {terugkerend.length === 0 ? <p className="text-emerald-700">Geen afwijkingen gevonden.</p> : terugkerend.map((t) => (
              <TerugkerendItem key={t.key} t={t} onBevestig={onBevestig} onToepassenTerugkerend={onToepassenTerugkerend} onToepassenTerugkerendAlle={onToepassenTerugkerendAlle} />
            ))}
          </div>

          <div>
            <h4 className="font-semibold text-slate-800 mb-1.5">Bijschrijvingen in een kostencategorie</h4>
            {kostenIn.length === 0 ? <p className="text-emerald-700">Geen kostencategorieën met opvallende bijschrijvingen.</p> : kostenIn.map((k) => (
              <KostenInItem key={k.key} k={k} onBevestig={onBevestig} onVerplaats={onVerplaatsBijschrijvingen} onVorigJaar={onKostenVorigJaar} vorigJaarGeladen={(data.jaren || []).includes(k.jaar - 1)} />
            ))}
            {(data.grooteTeruggaven || []).length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 mb-2 text-amber-900">
                <p className="font-semibold mb-1">Grote teruggaven begin van het jaar</p>
                <p className="text-amber-800 mb-1.5">Een teruggave in januari–juni (bijv. de eindafrekening van energie) gaat vaak over het jaar ervoor. Hoort hij daarbij, dan verlaagt hij de kosten van dat jaar in plaats van dit jaar.</p>
                {data.grooteTeruggaven.map((t) => (
                  <TeruggaveRegel key={t.id} t={t} knoppen={<>
                    {onKostenVorigJaar && <Knop primair onClick={() => onKostenVorigJaar([t.id], true)}>Hoort bij {t.year - 1}</Knop>}
                    <Knop onClick={() => onBevestig(`teruggave|${t.id}`)}>Klopt in {t.year}</Knop>
                  </>}>{t.counterparty || t.description} · {t.category} · <strong>{eur(t.amount)}</strong> ontvangen {t.date.toLocaleDateString("nl-NL")}</TeruggaveRegel>
                ))}
              </div>
            )}
            {(data.kostenVorigJaar || []).length > 0 && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 mb-2 text-sky-900">
                <p className="font-semibold mb-1">Teruggaven die bij het vorige jaar horen</p>
                <p className="text-sky-800 mb-1.5">Deze teruggaven verlagen de kosten van het jaar waar ze over gaan (geboekt in december van dat jaar), niet van het jaar van ontvangst.</p>
                {data.kostenVorigJaar.map((t) => (
                  <TeruggaveRegel key={t.id} t={t} knoppen={onKostenVorigJaar && <Knop onClick={() => onKostenVorigJaar([t.id], false)}>Toch in {t.betaaldJaar}</Knop>}>
                    {t.counterparty || t.description} · {t.category} · {eur(t.amount)} ontvangen {t.date.toLocaleDateString("nl-NL")} → telt in <strong>{t.year}</strong>{t.kostenjaarUitOmschrijving ? <span className="text-sky-700"> (jaar uit de omschrijving)</span> : null}
                  </TeruggaveRegel>
                ))}
              </div>
            )}
            <p className="text-xs text-slate-400">Gemeld als een kostencategorie in een jaar per saldo positief is met minstens € 1.000 aan bijschrijvingen, of minstens 10 bijschrijvingen van samen € 1.000 of meer heeft. Vaak omzet of terugbetalingen die in de verkeerde categorie staan.</p>
          </div>

          <div className={sprongen.length > 0 ? "rounded-lg border border-slate-200 bg-slate-50 p-3" : ""}>
            <h4 className="font-semibold text-slate-800 mb-1.5">{gatenAlleen ? "Inzicht: mogelijk ontbrekende vaste betalingen" : "Inzicht: grote verschillen tussen jaren (zakelijke kosten)"}</h4>
            {sprongen.length === 0 ? <p className="text-emerald-700">{gatenAlleen ? "Geen vaste betalingen gevonden die in een jaar ontbreken." : "Geen opvallende sprongen tussen volledige jaren."}</p> : (
              <p className="text-slate-500 mb-2">Alleen ter info — verschillen tussen jaren zijn bij een eigen onderneming normaal (zakelijk en privé lopen vaak door elkaar). Hier hoeft niets mee te gebeuren.</p>
            )}
            {sprongen.map((s) => (
              <div key={s.key} className="rounded-lg bg-white border border-slate-100 p-3 mb-2 flex flex-wrap items-center gap-2">
                <p className="flex-1 min-w-[16rem]">
                  <strong>{s.categorie}</strong>: {eur(s.vorigTotaal)} in {s.vorig} → {eur(s.nuTotaal)} in {s.nu}
                  {s.soort === "verdwenen" && (gatenAlleen ? " — in dit jaar geen boeking, terwijl het jaar ervoor en erna wél boekingen heeft. Ontbreken er betalingen?" : " — in dit jaar geen enkele boeking. Ontbreken er betalingen of is dit gestopt?")}
                  {s.soort === "nieuw" && " — nieuw dit jaar. Klopt de categorie?"}
                  {s.soort === "hoger" && ` — ${eur(s.verschil)} hoger.`}
                  {s.soort === "lager" && ` — ${eur(-s.verschil)} lager.`}
                </p>
                <Knop onClick={() => onBevestig(s.key)}>Klopt zo</Knop>
              </div>
            ))}
            {sprongen.length > 1 && (
              <div className="mb-2"><Knop primair onClick={() => (onBevestigAlles ? onBevestigAlles(sprongen.map((s) => s.key)) : sprongen.forEach((s) => onBevestig(s.key)))}>Alles klopt zo ({sprongen.length})</Knop></div>
            )}
            <p className="text-xs text-slate-400">{gatenAlleen ? "Alleen volledige, opeenvolgende jaren; alleen vaste betalingen (minimaal 3 boekingen in het jaar ervoor en erna) die in één jaar helemaal ontbreken; maximaal 3 per jaar." : "Alleen volledige, opeenvolgende jaren; alleen grote verschillen (minimaal €750 én 40%); maximaal 5 per jaar."}</p>
          </div>
        </div>
      )}
    </section>
  );
}
