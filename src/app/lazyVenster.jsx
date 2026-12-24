// V4R8 — onderhoud (Boska 23-12): vensters die niet bij het openen van de app nodig zijn, laden pas als ze voor het
// eerst getoond worden. Zo is het bestand dat bij het openen binnenkomt kleiner en start de app sneller.
// Een paar seconden na het openen worden ze alsnog op de achtergrond opgehaald, zodat een venster daarna meteen opent
// (ook zonder verbinding: de noodmodus bewaart alle app-bestanden).
// Lukt het ophalen niet (netwerk even weg), dan wordt het tot drie keer opnieuw geprobeerd. Lukt het dan nog niet, dan
// verschijnt alleen bij dat venster een melding; de rest van de app blijft werken.
import { Component, lazy, Suspense } from "react";

const wacht = (ms) => new Promise((r) => setTimeout(r, ms));
async function metHerhaling(laad) {
  for (let poging = 0; ; poging++) {
    try { return await laad(); } catch (e) { if (poging >= 3) throw e; await wacht(800 * (poging + 1)); }
  }
}

const laders = [];
let gepland = false;
function planVooraf() {
  if (gepland || typeof window === "undefined") return;
  gepland = true;
  window.setTimeout(() => { for (const laad of laders) laad(); }, 4000);
}

class LaadFout extends Component {
  constructor(props) { super(props); this.state = { fout: false }; }
  static getDerivedStateFromError() { return { fout: true }; }
  render() {
    if (!this.state.fout) return this.props.children;
    return (
      <div role="alert" className="fixed bottom-4 left-1/2 z-[120] -translate-x-1/2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900 shadow-lg">
        Dit venster kon niet worden geladen. Herlaad de pagina.
        <button type="button" onClick={() => window.location.reload()} className="ml-3 rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white">Herladen</button>
      </div>
    );
  }
}

export function lazyVenster(laad) {
  // Eén belofte per venster: voorladen en tonen delen hem. Mislukt hij, dan begint de volgende poging opnieuw.
  let belofte = null;
  const haal = () => {
    if (!belofte) belofte = metHerhaling(laad).catch((e) => { belofte = null; throw e; });
    return belofte;
  };
  laders.push(() => haal().catch(() => {}));
  planVooraf();
  const Onderdeel = lazy(haal);
  return function Venster(props) {
    return <LaadFout><Suspense fallback={null}><Onderdeel {...props} /></Suspense></LaadFout>;
  };
}
