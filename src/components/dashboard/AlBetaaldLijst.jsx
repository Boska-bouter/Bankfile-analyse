import { useState } from "react";
import { eur } from "../../utils/amounts.js";

// V4R7 — de bankboekingen achter "al betaald" (Overzicht): datum, bedrag en omschrijving, met de soort uit de categorie.
const datum = (tx) => {
  const d = tx.date instanceof Date ? tx.date : tx.date ? new Date(tx.date) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("nl-NL", { day: "2-digit", month: "2-digit", year: "numeric" }) : "";
};
const soort = (c) => String(c || "").replace(/^Belastingen: /, "").replace("Naheffingen ", "naheffing ").replace(" voorgaande jaren", "");

export default function AlBetaaldLijst({ boekingen = [], label = "Betalingen bekijken" }) {
  const [open, setOpen] = useState(false);
  if (!boekingen.length) return null;
  const lijst = [...boekingen].sort((a, b) => new Date(a.date) - new Date(b.date));
  return (
    <div>
      <button type="button" onClick={() => setOpen((o) => !o)} className="min-h-[44px] text-left text-xs font-bold text-teal-700 hover:underline" aria-expanded={open}>
        {open ? "Verbergen" : `${label} (${boekingen.length})`}
      </button>
      {open && (
        <ul className="mt-1 divide-y divide-slate-100 rounded-md border border-slate-200 text-xs" data-testid="al-betaald-lijst">
          {lijst.map((tx, i) => (
            <li key={tx.id || i} className="flex items-start justify-between gap-3 px-2.5 py-1.5">
              <span className="min-w-0 text-slate-600">
                <span className="font-semibold text-slate-700">{datum(tx)}</span> · {soort(tx.category)}
                <span className="block break-words text-slate-500">{tx.description || tx.fullDescription || tx.counterparty}</span>
              </span>
              <span className={`shrink-0 font-semibold tabular-nums ${tx.amount > 0 ? "text-emerald-700" : "text-slate-800"}`}>
                {eur(Math.abs(tx.amount))} {tx.amount > 0 ? "terug" : "betaald"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
