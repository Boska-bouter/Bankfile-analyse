import { useState } from "react";
import { eur } from "../../utils/amounts.js";
import { schoonKenmerk, toonKenmerk } from "../../utils/kenmerk.js";

// V4R7 — de bankboekingen achter "al betaald" (Overzicht).
// V5R0 — Boska 24-12: per boeking het volledige afschrift (rekening, tegenpartij en IBAN, omschrijving, betalingskenmerk, bestand)
// en waar de soort en het jaar vandaan komen (herkomst uit tax/alBetaald.js). Boekingen zonder jaar staan er ook in, apart gemarkeerd.
const datum = (tx) => {
  const d = tx.date instanceof Date ? tx.date : tx.date ? new Date(tx.date) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("nl-NL", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
};
const soort = (c) => String(c || "").replace(/^Belastingen: /, "").replace("Naheffingen ", "naheffing ").replace(" voorgaande jaren", "");

function Afschrift({ tx, herkomst, telt }) {
  // Foutenreview V5R0: toon het kenmerk waaruit soort en jaar zijn gelezen; een ander los kenmerk erbij.
  const los = schoonKenmerk(tx.kenmerk);
  const gelezen = herkomst?.kenmerk || "";
  const kenmerk = gelezen || los;
  const ander = los && gelezen && los.replace(/\D/g, "") !== gelezen ? los : "";
  const rekening = [tx.accountType, tx.ownAccount].filter(Boolean).join(" · ");
  const rij = (label, waarde, extra = "") => (
    <><dt className="text-slate-500">{label}</dt><dd className={`min-w-0 break-words text-slate-800 ${extra}`}>{waarde || "—"}</dd></>
  );
  return (
    <li className="px-3 py-2.5" data-testid="al-betaald-boeking">
      <div className="flex items-start justify-between gap-3">
        <span className="font-semibold text-slate-800">{datum(tx)} · {soort(tx.category)}{!telt && <span className="ml-1.5 font-normal text-amber-800">· telt nog niet mee</span>}</span>
        <span className={`shrink-0 font-semibold tabular-nums ${tx.amount > 0 ? "text-emerald-700" : "text-slate-800"}`}>
          {eur(Math.abs(tx.amount))} {tx.amount > 0 ? "terug" : "betaald"}
        </span>
      </div>
      <dl className="mt-1.5 grid grid-cols-[8.5rem_1fr] gap-x-3 gap-y-0.5 rounded-md bg-slate-50 p-2">
        {rij("Rekening", rekening, "font-mono")}
        {rij("Tegenpartij", tx.counterparty)}
        {rij("IBAN tegenpartij", tx.counterpartyIban, "font-mono select-all")}
        {rij("Omschrijving", tx.fullDescription || tx.description, "whitespace-pre-wrap")}
        {rij("Betalingskenmerk", kenmerk ? toonKenmerk(kenmerk) : "", "font-mono select-all")}
        {ander && rij("Kenmerk (los)", toonKenmerk(ander), "font-mono select-all")}
        {rij("Bestand", tx.source, "break-all")}
        {herkomst && rij("Soort", herkomst.soort)}
        {herkomst && rij("Belastingjaar", herkomst.jaar)}
      </dl>
    </li>
  );
}

export default function AlBetaaldLijst({ boekingen = [], onbekend = [], herkomst = {}, label = "Betalingen bekijken" }) {
  const [open, setOpen] = useState(false);
  const aantal = boekingen.length + onbekend.length;
  if (!aantal) return null;
  const tellen = new Set(boekingen.map((tx) => tx.id));
  const lijst = [...boekingen, ...onbekend].sort((a, b) => (new Date(a.date) - new Date(b.date)) || 0);
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} className="min-h-[44px] text-left text-sm font-bold text-teal-700 hover:underline" aria-expanded={open}>
        {open ? "Verbergen" : `${label} (${aantal})`}
      </button>
      {open && (
        <ul className="mt-1 divide-y divide-slate-200 rounded-md border border-slate-200 bg-white text-xs" data-testid="al-betaald-lijst">
          {lijst.map((tx, i) => <Afschrift key={tx.id || i} tx={tx} herkomst={herkomst[tx.id]} telt={tellen.has(tx.id)} />)}
        </ul>
      )}
    </div>
  );
}
