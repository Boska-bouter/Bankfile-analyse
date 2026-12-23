// V3R6 — eigen bevestigings- en meldingsvenster voor plekken die eerst window.confirm()/alert() gebruikten.
// window.confirm() werkt onbetrouwbaar in de app-op-beginscherm-modus op iOS (zie ConfirmDialog.jsx).
// Het venster zet zichzelf in de pagina (eigen React-root), dus het werkt overal: in componenten, in losse
// .js-bestanden (rapporten, downloads) en in de foutpagina (ErrorBoundary) als de app zelf niet meer draait.
//
//   if (!(await vraagBevestiging({ titel, tekst, bevestig: "Verwijderen", gevaar: true }))) return;
//   toonMelding("Downloaden lukte niet: …");
//
// Annuleren is de standaard: tik naast het venster of op Escape = niet doorgaan.
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

let toon = null;      // functie van de host: (verzoek) => void
let wachtrij = [];    // verzoeken van vóór de host klaar was

function zorgVoorHost() {
  if (toon || typeof document === "undefined") return;
  // z-[110]: boven ModalShell (z-[80]), UpdateBanner (z-[90]) en tooltips (z-[100]).
  document.getElementById("bevestig-host")?.remove(); // oude host die niet meer reageert
  const el = document.createElement("div");
  el.id = "bevestig-host";
  document.body.appendChild(el);
  createRoot(el).render(<BevestigHost />);
}

function verzoek(v) {
  return new Promise((resolve) => {
    const item = { ...v, resolve };
    if (toon) toon(item); else { wachtrij.push(item); zorgVoorHost(); }
  });
}

// Geeft true (doorgaan) of false (annuleren).
export function vraagBevestiging({ titel = "Weet je het zeker?", tekst = "", bevestig = "Doorgaan", annuleer = "Annuleren", gevaar = false } = {}) {
  if (typeof document === "undefined") return Promise.resolve(false);
  return verzoek({ soort: "vraag", titel, tekst, bevestig, annuleer, gevaar });
}

// Melding met alleen OK.
export function toonMelding(tekst, titel = "Let op") {
  if (typeof document === "undefined") return Promise.resolve();
  return verzoek({ soort: "melding", titel, tekst, bevestig: "OK" });
}

function BevestigHost() {
  const [lijst, setLijst] = useState([]);
  useEffect(() => {
    toon = (item) => setLijst((l) => [...l, item]);
    if (wachtrij.length) { const w = wachtrij; wachtrij = []; setLijst((l) => [...l, ...w]); }
    return () => { toon = null; };
  }, []);
  const huidig = lijst[0];
  const sluit = (antwoord) => { huidig.resolve(antwoord); setLijst((l) => l.slice(1)); };
  useEffect(() => {
    if (!huidig) return;
    // capture + preventDefault: de algemene Escape-afhandeling (main.jsx) sluit dan niet ook het venster eronder.
    const k = (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); sluit(huidig.soort === "melding" ? undefined : false); } };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  });
  if (!huidig) return null;
  const melding = huidig.soort === "melding";
  const regels = String(huidig.tekst || "").split("\n").filter((r, i, a) => r.trim() || (i > 0 && a[i - 1].trim()));
  return (
    <div className="fixed inset-0 z-[110] bg-slate-900/50 flex items-center justify-center p-4" onClick={() => sluit(melding ? undefined : false)}>
      <section role="alertdialog" aria-modal="true" aria-label={huidig.titel}
        className="max-w-md w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-lg" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">{huidig.titel}</h2>
        <div className="text-[15px] leading-relaxed text-slate-700 mb-5 space-y-2">
          {regels.map((r, i) => r.trim() ? <p key={i}>{r}</p> : null)}
        </div>
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
          {!melding && (
            <button type="button" autoFocus onClick={() => sluit(false)}
              className="min-h-[44px] rounded-lg border border-slate-300 px-5 text-sm font-medium text-slate-700 hover:bg-slate-50">
              {huidig.annuleer}
            </button>
          )}
          <button type="button" autoFocus={melding} onClick={() => sluit(melding ? undefined : true)}
            className={`min-h-[44px] rounded-lg px-5 text-sm font-semibold ${huidig.gevaar ? "bg-red-600 text-white hover:bg-red-700" : "bg-teal-700 text-white hover:bg-teal-800"}`}>
            {huidig.bevestig}
          </button>
        </div>
      </section>
    </div>
  );
}
