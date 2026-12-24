// V4R8 — onderhoud (Boska 23-12): uit FinancialLeaseWizard.jsx gehaald, zodat het leasepaneel deze signalen kan gebruiken
// zonder de hele wizard (en het gegevensscherm) bij het openen van de app te laden.
import { getLeaseSegments, isCompleteLeaseSegment } from "../../tax/financialLease.js";

export const iso = (d) => (d instanceof Date && !isNaN(d) ? d.toISOString().slice(0, 10) : "");
export const maandenErbij = (s, m) => { if (!s || !(Number(m) > 0)) return ""; const d = new Date(s); d.setMonth(d.getMonth() + Number(m)); return iso(d); };

// Signaal voor de lease zelf (buiten de wizard): lijkt er een nieuw contract te zijn begonnen?
// Twee eenvoudige, datumgebaseerde signalen — betalingen ná de einddatum van het laatste contract,
// of ruim na het einde van de ingevulde looptijd — en pas bij minstens 2 betalingen, om een losse
// nabetaling niet als nieuw contract te zien.
export function detecteerNieuwContract(lease, details) {
  const segs = getLeaseSegments(details).filter((s) => s && isCompleteLeaseSegment(s));
  if (segs.length === 0) return null;
  const laatste = segs[segs.length - 1];
  const eind = laatste.contractBeeindigd && laatste.einddatumContract
    ? new Date(laatste.einddatumContract)
    : (() => { const e = new Date(maandenErbij(laatste.startdatum, laatste.looptijd)); e.setDate(e.getDate() + 45); return e; })();
  const erna = lease.transactions.filter((t) => t.amount < 0 && t.date > eind);
  return erna.length >= 2 ? { aantal: erna.length, vanaf: iso(erna.sort((a, b) => a.date - b.date)[0].date) } : null;
}

// Laatste contract is afgelopen (ruim) zonder dat is aangegeven wat er daarna met het object gebeurt en
// zonder nieuwe betalingen: vraag of het object blijft of is ingeleverd/verkocht.
export function detecteerAfgelopenZonderBesluit(lease, details) {
  const segs = getLeaseSegments(details).filter(Boolean);
  if (segs.length === 0) return null;
  const laatste = segs[segs.length - 1];
  if (!isCompleteLeaseSegment(laatste) || !laatste.soort || laatste.contractBeeindigd || laatste.naAfloop) return null;
  const eind = new Date(maandenErbij(laatste.startdatum, laatste.looptijd));
  if (isNaN(eind)) return null;
  const grens = new Date(); grens.setDate(grens.getDate() - 60);
  if (eind > grens) return null;
  const erna = lease.transactions.filter((t) => t.amount < 0 && t.date > new Date(eind.getTime() + 45 * 86400000));
  if (erna.length >= 2) return null; // dan is er waarschijnlijk een nieuw contract (zie detecteerNieuwContract)
  return { eind: iso(eind), contract: segs.length - 1 };
}
