// V5R1 — besluit Boska 24-12 ("Ja, per kenteken vragen"): motorrijtuigenbelasting telt alleen als zakelijke autokosten voor een auto
// van de zaak, ook als die van de privérekening is betaald (dan met een privéstorting ertegenover). De app vraagt in Controleren één
// keer per kenteken: auto van de zaak of privé (bevestigdeControles "kenteken|<KENTEKEN>" = "zaak" | "prive"). Zonder antwoord blijft
// het zoals het was (MRB telt als autokosten), zodat bedragen niet ongemerkt verspringen; het open punt vraagt om een antwoord.
const KENTEKEN = /\b([A-Z0-9]{1,3}-[A-Z0-9]{1,3}-[A-Z0-9]{1,3})\b/gi;
import { schoonKenmerk } from "../utils/kenmerk.js";
export const MRB = "Belastingen: MRB";
export const PRIVE_MRB = "Privé: overig"; // niet splitsbaar (foutenreview V5R1): geen zakelijk percentage mogelijk
export const kentekenSleutel = (kt) => `kenteken|${kt}`;

// Eerste token met letters én cijfers (geen datum als 16-02-2021); ook in het losse betalingskenmerk (foutenreview V5R1).
export function kentekenVan(tx) {
  const tekst = `${tx.description || ""} ${tx.fullDescription || ""} ${schoonKenmerk(tx.kenmerk)}`;
  for (const m of tekst.matchAll(KENTEKEN)) {
    const kt = m[1].toUpperCase();
    if (/[A-Z]/.test(kt) && /\d/.test(kt)) return kt;
  }
  return null;
}

// Keuzes uit bevestigdeControles als { KENTEKEN: "zaak"|"prive" }; tekst-sleutel voor memo's.
export function kentekenKeuzes(bevestigd = {}) {
  const uit = {};
  for (const [k, v] of Object.entries(bevestigd || {})) if (k.startsWith("kenteken|") && (v === "zaak" || v === "prive")) uit[k.slice(9)] = v;
  return uit;
}
export const kentekenKeuzeSleutel = (keuzes) => Object.entries(keuzes || {}).map(([k, v]) => `${k}=${v}`).sort().join("|");

// In de indeling: MRB van een privéauto wordt een privé-uitgave (telt niet als kosten). Een keuze per boeking gaat voor.
// Een MRB-teruggaaf zonder kenteken volgt de keuze als alle kentekens met MRB in het dossier privé zijn (foutenreview V5R1).
// Label zonder level "override": zo gaat de keuze niet als tegenpartij-keuze naar de gedeelde namenlijst.
export function pasKentekenKeuzeToe(lijst, keuzes = {}, overridesByRow = {}) {
  if (!keuzes || !Object.keys(keuzes).length) return lijst;
  const platen = new Set(lijst.filter((t) => !t.isMirror && t.category === MRB).map(kentekenVan).filter(Boolean));
  const allesPrive = platen.size > 0 && [...platen].every((kt) => keuzes[kt] === "prive");
  return lijst.map((tx) => {
    if (tx.isMirror || tx.category !== MRB || overridesByRow?.[tx.id]?.category) return tx;
    const kt = kentekenVan(tx);
    const prive = kt ? keuzes[kt] === "prive" : allesPrive && Number(tx.amount) > 0;
    if (!prive) return tx;
    return { ...tx, category: PRIVE_MRB, kentekenPrive: kt || "privé", confidence: { level: "keyword", label: kt ? `Motorrijtuigenbelasting privéauto ${kt} (jouw keuze per kenteken)` : "Teruggaaf motorrijtuigenbelasting: alle auto's zijn privé (jouw keuze per kenteken)" } };
  });
}

// Open punten: kentekens met MRB-betalingen zonder keuze, met bedrag per jaar en of het kenteken bij een lease voorkomt.
export function kentekenVragen(lijst, bevestigd = {}, leaseTekst = "") {
  const keuzes = kentekenKeuzes(bevestigd);
  const per = new Map();
  for (const tx of lijst || []) {
    if (tx.isMirror || (tx.category !== MRB && !tx.kentekenPrive)) continue;
    const kt = kentekenVan(tx);
    if (!kt) continue;
    const r = per.get(kt) || { kenteken: kt, perJaar: {}, aantal: 0, rekeningen: new Set() };
    const j = tx.date instanceof Date ? tx.date.getFullYear() : new Date(tx.date).getFullYear();
    r.perJaar[j] = Math.round(((r.perJaar[j] || 0) - Number(tx.amount)) * 100) / 100;
    r.aantal += 1;
    r.rekeningen.add(tx.accountType === "Zakelijk" ? "zakelijke rekening" : "privérekening");
    per.set(kt, r);
  }
  const lease = String(leaseTekst || "").toUpperCase();
  return [...per.values()].map((r) => ({ ...r, rekeningen: [...r.rekeningen], keuze: keuzes[r.kenteken] || null, bijLease: lease.includes(r.kenteken) }))
    .sort((a, b) => a.kenteken.localeCompare(b.kenteken));
}
