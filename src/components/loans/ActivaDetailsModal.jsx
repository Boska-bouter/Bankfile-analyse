import DatumVeld from "../shared/DatumVeld.jsx";
import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { computeAfschrijvingSchema } from "../../tax/activa.js";
import { eur } from "../../utils/amounts.js";
import { btwUitBedrag } from "../../tax/activaBtw.js";

import { KNOP_PRIMAIR, KNOP_SECUNDAIR } from "../../components/ui/stijl.js";
export default function ActivaDetailsModal({ activum, details, btwTarief = 0, kor = false, onSave, onClose }) {
  // V2R7 — Boska 18-12: aanschafwaarde is excl. btw. Bankaankoop: btw uit het bankbedrag (categorietarief, voorbelasting).
  const bank = !activum.handmatig;
  const incl = Math.abs(activum.tx.amount);
  const bankBtw = bank ? btwUitBedrag(incl, btwTarief) : 0;
  const excl = Math.round((incl - bankBtw) * 100) / 100;
  const kwartaal = `Q${Math.ceil((activum.tx.date.getMonth() + 1) / 3)} ${activum.tx.date.getFullYear()}`;
  const [form, setForm] = useState({
    naam: details?.naam ?? activum.naam,
    aanschafwaarde: details?.aanschafwaarde ?? (bank ? excl : ""),
    btw: details?.btw ?? "",
    aanschafdatum: details?.aanschafdatum ?? activum.tx.date.toISOString().slice(0, 10),
    afschrijvingstermijnJaren: details?.afschrijvingstermijnJaren ?? "",
    restwaarde: details?.restwaarde ?? "",
    // KIA-beoordeling (kleinschaligheidsinvesteringsaftrek) — optioneel en standaard "controleren",
    // zodat een bestaand dossier (zonder dit veld) precies hetzelfde blijft meetellen als voorheen.
    // Zie computeInvesteringenForYear in tax/activa.js.
    kiaStatus: details?.kiaStatus ?? "",
    staat: details?.staat ?? "", // nieuw-V3R8 — nieuw of gebruikt gekocht (wens Boska 12-11)
  });
  const set = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

  const schema = useMemo(() => computeAfschrijvingSchema(form), [form]);

  const handleSave = () => {
    const n = (v) => (v === "" ? null : Number(v));
    onSave(activum.key, {
      naam: form.naam,
      aanschafwaarde: n(form.aanschafwaarde),
      aanschafdatum: form.aanschafdatum || null,
      afschrijvingstermijnJaren: n(form.afschrijvingstermijnJaren),
      restwaarde: n(form.restwaarde),
      ...(bank ? {} : { btw: n(form.btw) }),
      kiaStatus: form.kiaStatus || null,
      staat: form.staat || null,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-2" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg max-h-[92dvh] flex flex-col" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
          <div>
            <p className="text-sm font-semibold text-slate-800">Bedrijfsmiddel — {activum.naam}</p>
            <p className="text-xs text-slate-500 mt-0.5">{eur(Math.abs(activum.tx.amount))} op {activum.tx.date.toLocaleDateString("nl-NL")}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700 shrink-0">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto space-y-4">
          <p className="text-xs text-slate-500">
            Vul aan met wat de Belastingdienst nodig heeft om de jaarlijkse afschrijving te berekenen — de app
            rekent daarna zelf de lineaire afschrijving per jaar uit, inclusief de "tijdklem" in het jaar van aanschaf.
          </p>

          <label className="text-sm block">
            <span className="block text-xs font-medium text-slate-600 mb-1">Naam bedrijfsmiddel</span>
            <input type="text" value={form.naam} onChange={set("naam")} className="w-full rounded-lg border border-slate-300 px-2 py-1.5" />
          </label>

          {/* v289 — was een niet-responsieve "grid-cols-2": op een smaller venster liep vooral het
              datumveld (Aanschafdatum) hierin buiten zijn kolom en over het veld ernaast heen. */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-sm">
              <span className="block text-xs font-medium text-slate-600 mb-1">Aanschafwaarde excl. btw</span>
              <input type="number" min="0" step="0.01" value={form.aanschafwaarde} onChange={set("aanschafwaarde")} className="w-full rounded-lg border border-slate-300 px-2 py-1.5" />
              {bank && bankBtw >= 0.5 && (
                <span className="block text-xs text-slate-500 mt-1">Bankbedrag {eur(incl)}, waarvan btw {eur(bankBtw)} ({btwTarief}%). De btw is voorbelasting in {kwartaal}.</span>
              )}
              {bank && bankBtw >= 0.5 && Math.abs(Number(form.aanschafwaarde) - incl) <= 0.01 && (
                <span className="block mt-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2 py-1.5 text-xs text-amber-900">
                  Dit is het bankbedrag inclusief btw.{" "}
                  <button type="button" onClick={() => setForm((prev) => ({ ...prev, aanschafwaarde: excl }))} className="font-semibold underline">{eur(excl)} invullen</button>
                </span>
              )}
            </label>
            {!bank && !kor && (
              <label className="text-sm">
                <span className="block text-xs font-medium text-slate-600 mb-1">Betaalde btw</span>
                <input type="number" min="0" step="0.01" value={form.btw} onChange={set("btw")} placeholder="0,00" className="w-full rounded-lg border border-slate-300 px-2 py-1.5" />
                {Number(form.aanschafwaarde) > 0 && (
                  <span className="block text-xs text-slate-500 mt-1">
                    Voorbelasting in het kwartaal van aanschaf.{" "}
                    <button type="button" onClick={() => setForm((prev) => ({ ...prev, btw: Math.round(Number(prev.aanschafwaarde) * 21) / 100 }))} className="font-semibold text-teal-700 underline">21% invullen ({eur(Math.round(Number(form.aanschafwaarde) * 21) / 100)})</button>
                  </span>
                )}
              </label>
            )}
            <label className="text-sm">
              <span className="block text-xs font-medium text-slate-600 mb-1">Aanschafdatum</span>
              <DatumVeld  value={form.aanschafdatum} onChange={set("aanschafdatum")} className="w-full rounded-lg border border-slate-300 px-2 py-1.5" />
            </label>
            <label className="text-sm">
              <span className="block text-xs font-medium text-slate-600 mb-1">Afschrijvingstermijn (jaren)</span>
              <input type="number" min="1" step="1" value={form.afschrijvingstermijnJaren} onChange={set("afschrijvingstermijnJaren")} className="w-full rounded-lg border border-slate-300 px-2 py-1.5" />
            </label>
            <label className="text-sm">
              <span className="block text-xs font-medium text-slate-600 mb-1">Restwaarde</span>
              <input type="number" min="0" step="0.01" value={form.restwaarde} onChange={set("restwaarde")} className="w-full rounded-lg border border-slate-300 px-2 py-1.5" />
            </label>
            <label className="text-sm">
              <span className="block text-xs font-medium text-slate-600 mb-1">Nieuw of gebruikt gekocht</span>
              <select value={form.staat} onChange={set("staat")} className="w-full rounded-lg border border-slate-300 px-2 py-1.5">
                <option value="">Niet opgegeven</option>
                <option value="nieuw">Nieuw</option>
                <option value="gebruikt">Gebruikt (tweedehands)</option>
              </select>
            </label>
          </div>

          {schema.length > 0 && (
            <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800 mb-2">Berekend afschrijvingsschema</p>
              <table className="w-full text-sm text-emerald-900">
                <thead>
                  <tr className="text-xs text-emerald-700">
                    <th className="text-left font-medium pb-1">Jaar</th>
                    <th className="text-right font-medium pb-1">Afschrijving</th>
                    <th className="text-right font-medium pb-1">Boekwaarde eind jaar</th>
                  </tr>
                </thead>
                <tbody>
                  {schema.map((r) => (
                    <tr key={r.jaar} className="border-t border-emerald-200/60">
                      <td className="py-1">{r.jaar}</td>
                      <td className="text-right font-mono">{eur(r.afschrijving)}</td>
                      <td className="text-right font-mono">{eur(r.boekwaardeEindJaar)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {schema.length === 0 && form.aanschafwaarde && (
            <p className="text-xs text-slate-400">Vul de afschrijvingstermijn in om het schema te berekenen.</p>
          )}

          <label className="text-sm block">
            <span className="block text-xs font-medium text-slate-600 mb-1">
              KIA-beoordeling (kleinschaligheidsinvesteringsaftrek)
            </span>
            <select
              value={form.kiaStatus || "controleren"}
              onChange={(e) => setForm((prev) => ({ ...prev, kiaStatus: e.target.value === "controleren" ? "" : e.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-2 py-1.5"
            >
              <option value="controleren">Nog niet beantwoord (telt niet mee)</option>
              {form.kiaStatus === "kwalificeert" && <option value="kwalificeert">Eerder: waarschijnlijk kwalificerend (nog bevestigen)</option>}
              <option value="ja">Ja, telt mee voor de KIA</option>
              <option value="uitgesloten">Nee, telt niet mee</option>
            </select>
            <span className="block text-xs text-slate-400 mt-1">
              Alleen bij "Ja" telt de investeringsaftrek mee in de winst en de aangifte. Nee bij bijvoorbeeld een personenauto (behalve 0 g CO2/km),
              grond, een woning of iets gekocht van je partner of familie. Minder dan € 450 telt nooit mee.
            </span>
          </label>
        </div>
        <div className="px-5 py-3 border-t border-slate-200 shrink-0 flex items-center justify-between">
          <p className="text-xs text-slate-400">Later altijd aan te passen.</p>
          <div className="flex gap-2">
            <button onClick={onClose} className={KNOP_SECUNDAIR}>Annuleren</button>
            <button onClick={handleSave} className={KNOP_PRIMAIR}>Opslaan</button>
          </div>
        </div>
      </div>
    </div>
  );
}
