// Aanvullende controles voor een administratie-reconstructie (alleen lezen, wijzigt niets):
//  C1 — dekking per rekening: welke maanden zijn gedekt, waar ontbreekt mogelijk een afschrift?
//  C2 — terugkerende betalingen die in verschillende categorieën terecht zijn gekomen.
//  C3 — vergelijking tussen jaren: alleen grote, onverklaarde sprongen in zakelijke kosten.
// Uitgangspunt: liever te weinig dan te veel meldingen. Alles is per stuk te bevestigen ("klopt zo").
import { FACTUUR_RE } from "../classification/factuurnummer.js";
import { fiscalTreatmentOf } from "../classification/categories.js";
import { counterpartyKey } from "../utils/normalization.js";

export const MAANDEN = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const ym = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const ymNaarLabel = (s) => { const [y, m] = s.split("-"); return `${MAANDEN[Number(m) - 1]} ${y}`; };
const ymIndex = (s) => { const [y, m] = s.split("-").map(Number); return y * 12 + (m - 1); };
const indexNaarYm = (i) => `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;

// ---------- C1 ----------
export function berekenDekking({ allTransactions = [], importDiagnostics = [], fileContinuity = [], accountTypeByFile = {}, ownAccountByFile = {}, bevestigd = {} }) {
  const perRekening = new Map();
  for (const tx of allTransactions) {
    if (!tx.date) continue;
    const key = ownAccountByFile[tx.source] || tx.source;
    if (!perRekening.has(key)) perRekening.set(key, { key, bronnen: new Set(), maanden: new Map(), type: accountTypeByFile[tx.source] || null });
    const r = perRekening.get(key);
    r.bronnen.add(tx.source);
    const m = ym(tx.date);
    r.maanden.set(m, (r.maanden.get(m) || 0) + 1);
  }
  const diagByFile = Object.fromEntries(importDiagnostics.map((d) => [d.fileName, d]));
  const rekeningen = [];
  for (const r of perRekening.values()) {
    const idxs = [...r.maanden.keys()].map(ymIndex);
    const van = Math.min(...idxs), tot = Math.max(...idxs);
    const bestanden = [...r.bronnen].map((b) => diagByFile[b]).filter(Boolean);
    const saldoSluit = (d) => !!d?.balanceCheck?.ok; // bewust strikt: een leeg/ontbrekend maandje valt anders weg in een "nagenoeg sluitend" saldo
    const maandStatus = {};
    const verdacht = [], bevestigdLeeg = [];
    for (let i = van; i <= tot; i++) {
      const m = indexNaarYm(i);
      if (r.maanden.has(m)) { maandStatus[m] = "data"; continue; }
      const start = new Date(Math.floor(i / 12), i % 12, 1), eind = new Date(Math.floor(i / 12), (i % 12) + 1, 0);
      // leeg maar binnen één bestand waarvan het saldo sluit → werkelijk geen mutaties
      const binnenBestand = bestanden.some((d) => d.from && d.to && d.from <= start && d.to >= eind && saldoSluit(d));
      // of tussen twee bestanden die saldo-technisch netjes aansluiten
      const tussenBestanden = fileContinuity.some((c) => c.ok && r.bronnen.has(c.fileA) && r.bronnen.has(c.fileB) && c.aTo < eind && c.bFrom > start);
      if (binnenBestand || tussenBestanden) { maandStatus[m] = "leeg-ok"; bevestigdLeeg.push(m); continue; }
      if (bevestigd[`dekking|${r.key}|${m}`]) { maandStatus[m] = "leeg-ok"; bevestigdLeeg.push(m); continue; }
      maandStatus[m] = "leeg";
      verdacht.push(m);
    }
    const jaren = {};
    for (let y = Math.floor(van / 12); y <= Math.floor(tot / 12); y++) {
      jaren[y] = Array.from({ length: 12 }, (_, k) => maandStatus[`${y}-${String(k + 1).padStart(2, "0")}`] || "buiten");
    }
    const iban = String(r.key).match(/^[A-Z]{2}\d{2}/) ? r.key : null;
    rekeningen.push({
      key: r.key, label: iban || [...r.bronnen][0], type: r.type, jaren, verdacht, bevestigdLeeg,
      verdachtLabels: verdacht.map(ymNaarLabel), eerste: indexNaarYm(van), laatste: indexNaarYm(tot),
      heeftSaldo: bestanden.some((d) => d.balanceCheck),
    });
  }
  rekeningen.sort((a, b) => String(a.type).localeCompare(String(b.type)) || String(a.label).localeCompare(String(b.label)));
  return { rekeningen, aantalVerdacht: rekeningen.reduce((n, r) => n + r.verdacht.length, 0) };
}

// ---------- C2 ----------
const STRUCTUREEL = /lease|lening|aflos|rente|interne overboeking|opname|terugboeking|overboeking/i;
const mediaan = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function vindTerugkerendeInconsistenties({ classified = [], overridesByRow = {}, bevestigd = {} }) {
  const groepen = new Map();
  for (const tx of classified) {
    if (tx.transferLocked || !tx.date || !tx.amount) continue;
    const naam = tx.counterparty || tx.description;
    const key = (tx.counterpartyIban ? `iban:${String(tx.counterpartyIban).replace(/\s/g, "").toUpperCase()}` : counterpartyKey(naam, 1).replace(/::pos$/, "")) + (tx.amount < 0 ? "::af" : "::bij");
    if (!key || key.startsWith("::")) continue;
    if (!groepen.has(key)) groepen.set(key, { key, naam, txs: [] });
    groepen.get(key).txs.push(tx);
  }
  const resultaat = [];
  for (const g of groepen.values()) {
    if (g.txs.length < 4) continue;
    if (bevestigd[`terug|${g.key}`]) continue;
    const dagen = g.txs.map((t) => t.date.getTime() / 86400000).sort((a, b) => a - b);
    const intervallen = dagen.slice(1).map((d, i) => d - dagen[i]).filter((x) => x >= 1);
    if (intervallen.length < 3) continue;
    const med = mediaan(intervallen);
    const periodiek = (med >= 25 && med <= 35) ? "maandelijks" : (med >= 85 && med <= 95) ? "per kwartaal" : null;
    if (!periodiek) continue;
    const perCat = new Map();
    for (const t of g.txs) perCat.set(t.category, [...(perCat.get(t.category) || []), t]);
    if (perCat.size < 2) continue;
    const gesorteerd = [...perCat.entries()].sort((a, b) => b[1].length - a[1].length);
    const [hoofdCat, hoofdTxs] = gesorteerd[0];
    if (hoofdCat === "Overig" || STRUCTUREEL.test(hoofdCat)) continue;
    const rest = gesorteerd.slice(1).flatMap(([, ts]) => ts);
    if (hoofdTxs.length < 3 || rest.length > hoofdTxs.length * 0.5) continue; // duidelijke meerderheid vereist
    // handmatig bewust anders gezette regels, en structurele categorieën, laten we met rust
    const med$ = mediaan(g.txs.map((t) => Math.abs(t.amount)));
    // alleen regels met een vergelijkbaar bedrag (±25%): een ander bedrag kan best een andere soort betaling zijn
    const af = rest.filter((t) => !overridesByRow[t.id] && !STRUCTUREEL.test(t.category) && Math.abs(Math.abs(t.amount) - med$) <= med$ * 0.25);
    if (af.length === 0) continue;
    const bedragen = g.txs.map((t) => Math.abs(t.amount));
    resultaat.push({
      key: g.key, naam: g.naam, periodiek, aantal: g.txs.length, gemBedrag: Math.round(mediaan(bedragen) * 100) / 100,
      hoofdCategorie: hoofdCat, hoofdType: hoofdTxs[0].type,
      verdeling: gesorteerd.map(([c, ts]) => ({ categorie: c, aantal: ts.length })),
      afwijkend: af.map((t) => ({ id: t.id, date: t.date, amount: t.amount, category: t.category })),
      // release22V9 — alle betalingen (voor "Alle op: [eigen keuze]") en hoeveel afwijkende betalingen
      // buiten het voorstel blijven (duidelijk ander bedrag, handmatig gezet of structurele categorie).
      alle: g.txs.map((t) => ({ id: t.id, category: t.category, type: t.type })),
      nietInVoorstel: rest.length - af.length,
    });
  }
  resultaat.sort((a, b) => b.afwijkend.length - a.afwijkend.length);
  return resultaat.slice(0, 10);
}

// ---------- C3 ----------
// 15V7: voor een zzp'er (gatenAlleen) alleen nog "mogelijk ontbrekende vaste betaling": een kostencategorie die
// in jaar N op 0 uitkomt terwijl het jaar ervoor én erna wél regelmatig (>=3 boekingen) voorkomt. Gewone
// hoger/lager-verschillen zijn bij zzp'ers (gemengd zakelijk/privé) ruis en worden niet meer gemeld.
export function vindJaarSprongen({ classified = [], bevestigd = {}, maxPerJaar = 5, minEuro = 750, minPercentage = 40, gatenAlleen = false }) {
  const maandenPerJaar = {};
  const perJaarCat = {};
  for (const tx of classified) {
    if (!tx.date) continue;
    const y = tx.date.getFullYear();
    (maandenPerJaar[y] ||= new Set()).add(tx.date.getMonth());
    if (tx.type !== "Zakelijk" || tx.amount >= 0 || tx.transferLocked) continue;
    const cat = tx.category;
    if (!cat || cat === "Overig" || STRUCTUREEL.test(cat) || /prive|privé|belasting|btw|salaris|dividend|persoonlijk/i.test(cat)) continue;
    if (fiscalTreatmentOf(cat) !== "kosten") continue;
    const o = ((perJaarCat[cat] ||= {})[y] ||= { totaal: 0, aantal: 0 });
    o.totaal += -tx.amount; o.aantal += 1;
  }
  const volledig = (y) => (maandenPerJaar[y]?.size || 0) >= 11;
  const jaren = Object.keys(maandenPerJaar).map(Number).sort();
  const meldingen = [];
  for (let i = 1; i < jaren.length; i++) {
    const vorig = jaren[i - 1], nu = jaren[i];
    if (nu !== vorig + 1 || !volledig(vorig) || !volledig(nu)) continue; // alleen opeenvolgende, volledige jaren
    const kandidaten = [];
    const maxJaar = gatenAlleen ? 3 : maxPerJaar;
    for (const [cat, perJaar] of Object.entries(perJaarCat)) {
      const a = perJaar[vorig]?.totaal || 0, b = perJaar[nu]?.totaal || 0;
      const verschil = b - a;
      if (Math.abs(verschil) < minEuro) continue;
      const basis = Math.max(a, b, 1);
      if ((Math.abs(verschil) / basis) * 100 < minPercentage) continue;
      if (bevestigd[`sprong|${cat}|${nu}`]) continue;
      const soort = b === 0 ? "verdwenen" : a === 0 ? "nieuw" : verschil > 0 ? "hoger" : "lager";
      if (gatenAlleen && !(soort === "verdwenen" && (perJaar[vorig]?.aantal || 0) >= 3 && (perJaar[nu + 1]?.aantal || 0) >= 3)) continue;
      kandidaten.push({ key: `sprong|${cat}|${nu}`, categorie: cat, vorig, nu, vorigTotaal: Math.round(a), nuTotaal: Math.round(b), verschil: Math.round(verschil), soort, aantalVorig: perJaar[vorig]?.aantal || 0, aantalNu: perJaar[nu]?.aantal || 0 });
    }
    kandidaten.sort((x, y) => Math.abs(y.verschil) - Math.abs(x.verschil));
    meldingen.push(...kandidaten.slice(0, maxJaar));
  }
  return meldingen;
}

// ---------- C4 (release33V7) ----------
// Bijschrijvingen in een kostencategorie: een kostencategorie die in een jaar per saldo positief uitkomt, of met
// veel/grote bijschrijvingen. Vaak omzet of terugbetalingen die verkeerd zijn ingedeeld (bijv. de dagelijkse
// afrekeningen van een betaalterminal die als "Huur" stonden). Per categorie per jaar, met de grootste tegenpartijen.
// nieuw-V1R7 — geld terug van een partij die in dezelfde categorie ook betaald wordt (energiebedrijf, verzekeraar) is een
// terugbetaling (Boska 9-11; betaald in een kostencategorie): die telt niet mee voor "veel bijschrijvingen" en krijgt geen vraag "Zakelijke inkomsten?".
// Alleen als een jaar per saldo positief is (meer terug dan betaald) blijft de melding, met als eerste keuze "Klopt, terugbetaling".
const leverancierSleutels = (tx) => {
  const r = [];
  if (tx.counterpartyIban) r.push(`iban:${String(tx.counterpartyIban).replace(/\s/g, "").toUpperCase()}`);
  const naam = tx.counterparty || "";
  if (naam.trim()) r.push(`naam:${counterpartyKey(naam, 1).replace(/::(pos|neg)$/, "")}`);
  return r;
};
export function vindInkomstenInKosten({ classified = [], bevestigd = {}, minPositief = 1000, minAantal = 10, minBedrag = 1000 }) {
  // Wie wordt er per kostencategorie betaald (alle jaren)?
  const betaald = {};
  for (const tx of classified) {
    if (tx.isMirror || !tx.category || !(tx.amount < 0)) continue;
    if (fiscalTreatmentOf(tx.category, tx) !== "kosten") continue;
    // Over alle kostencategorieën: een verzekeraar die je voor de auto betaalt en die iets terugstort op Verzekering: Zakelijk.
    const set = (betaald.alle ||= new Set());
    for (const k of leverancierSleutels(tx)) set.add(k);
  }
  const per = {};
  for (const tx of classified) {
    if (tx.isMirror || !tx.date || tx.transferLocked || tx.kostenjaarVerschoven) continue;
    // beide-V10R9 — een boeking die al met de hand is ingedeeld telt niet meer mee (Boska 29-10: na "Toepassen" bleef de vraag staan).
    if (tx.confidence?.level === "override") continue;
    const cat = tx.category;
    if (!cat || fiscalTreatmentOf(cat, tx) !== "kosten") continue;
    const y = tx.date.getFullYear();
    const o = ((per[cat] ||= {})[y] ||= { in: 0, uit: 0, aantalIn: 0, inOnbekend: 0, aantalOnbekend: 0, tegen: {} });
    if (tx.amount > 0) {
      // Ook als de tegenpartij op naam herkend is als zo'n bedrijf (zoekwoord: verzekeraar, energiebedrijf), al is er nooit aan betaald.
      const terug = leverancierSleutels(tx).some((k) => betaald.alle?.has(k)) || tx.confidence?.level === "keyword"
        || /verzekeraar/.test(tx.confidence?.label || "");
      o.in += tx.amount; o.aantalIn += 1;
      if (!terug) { o.inOnbekend += tx.amount; o.aantalOnbekend += 1; }
      const naam = tx.counterparty || tx.description || "onbekend";
      const t = (o.tegen[naam] ||= { naam, bedrag: 0, ids: [], terug });
      t.bedrag += tx.amount; t.ids.push(tx.id);
    } else o.uit += -tx.amount;
  }
  const meldingen = [];
  for (const [cat, perJaar] of Object.entries(per)) {
    for (const [y, o] of Object.entries(perJaar)) {
      const saldo = o.in - o.uit;
      const positief = saldo > 0 && o.in >= minPositief;
      const veel = o.aantalOnbekend >= minAantal && o.inOnbekend >= minBedrag;
      // Per saldo positief, maar alleen door terugbetalingen van eigen leveranciers en onder de drempel: geen melding.
      if (!positief && !veel) continue;
      if (positief && o.inOnbekend < minPositief && !veel && saldo < minPositief) continue;
      const key = `kostenIn|${cat}|${y}`;
      if (bevestigd[key]) continue;
      const tegenpartijen = Object.values(o.tegen).sort((a, b) => b.bedrag - a.bedrag).slice(0, 3)
        .map((t) => ({ ...t, bedrag: Math.round(t.bedrag * 100) / 100, aantal: t.ids.length }));
      const alleenTerug = o.inOnbekend === 0;
      meldingen.push({ key, categorie: cat, jaar: Number(y), in: Math.round(o.in * 100) / 100, uit: Math.round(o.uit * 100) / 100, saldo: Math.round(saldo * 100) / 100, aantalIn: o.aantalIn, positief, alleenTerug, tegenpartijen });
    }
  }
  return meldingen.sort((a, b) => b.in - a.in);
}

// ---------- C5–C8 (nieuw-V11R0, regressietest 5-12, akkoord Boska "Alle") ----------
const r2 = (x) => Math.round(x * 100) / 100;
const dagVan = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const tekstVan = (t) => String(t.fullDescription || t.description || "");
const kortVan = (t) => String(t.description || t.fullDescription || "").replace(/\s+/g, " ").trim();

// C5 — uitgaande betalingen die als omzet tellen (negatieve omzet). Per tegenpartij, over alle jaren.
export function vindUitgavenAlsOmzet({ classified = [], bevestigd = {}, minBedrag = 50 }) {
  const per = new Map();
  for (const t of classified) {
    if (t.isMirror || t.transferLocked || !(t.amount < 0)) continue;
    if (fiscalTreatmentOf(t.category, t) !== "omzet") continue;
    // V1R5 — Boska 7-12: zelf ingedeeld (deze boeking of de tegenpartij) = al bekeken, niet opnieuw melden.
    if (t.confidence?.level === "override") continue;
    const naam = t.counterparty || t.description || "onbekend";
    const key = `uitOmzet|${t.counterpartyIban ? String(t.counterpartyIban).replace(/\s/g, "").toUpperCase() : counterpartyKey(naam, 1)}`;
    if (bevestigd[key]) continue;
    if (!per.has(key)) per.set(key, { key, naam, bedrag: 0, ids: [], jaren: new Set(), voorbeeld: kortVan(t).slice(0, 80), categorie: t.category, boekingen: [] });
    const g = per.get(key);
    g.bedrag += -t.amount; g.ids.push(t.id); g.jaren.add(t.year);
    g.boekingen.push({ id: t.id, date: t.date, bedrag: t.amount, omschrijving: String(t.fullDescription || t.description || "").replace(/\s+/g, " ").trim() });
  }
  return [...per.values()].filter((g) => g.bedrag >= minBedrag)
    .map((g) => ({ ...g, bedrag: r2(g.bedrag), aantal: g.ids.length, jaren: [...g.jaren].sort() }))
    .sort((a, b) => b.bedrag - a.bedrag);
}

// C6 — dubbele betalingen: zelfde rekening, dag, bedrag, tegenpartij en omschrijving, maar los geboekt door de bank.
export function vindDubbeleBetalingen({ classified = [], bevestigd = {}, minBedrag = 25 }) {
  const groepen = new Map();
  for (const t of classified) {
    if (t.isMirror || !(t.amount < 0) || -t.amount < minBedrag || !t.date) continue;
    const k = [t.ownAccount || t.source, dagVan(t.date), Math.round(t.amount * 100), (t.counterparty || "").toLowerCase().trim(), tekstVan(t).toLowerCase().replace(/\s+/g, " ").trim()].join("|");
    if (!groepen.has(k)) groepen.set(k, []);
    groepen.get(k).push(t);
  }
  const uit = [];
  const gebruikt = new Set(); // V4R0 — terugboekingen die al bij een factuur horen
  for (const lijst of groepen.values()) {
    if (lijst.length < 2) continue;
    const t = lijst[0];
    const key = `dubbel|${lijst.map((x) => x.id).sort((a, b) => a - b).join(",")}`;
    if (bevestigd[key]) continue;
    const zelfdeSaldo = lijst.every((x) => x.balance != null && x.balance === t.balance);
    // V3R9 — Boska 23-12: verschilt het saldo na elke boeking, dan heeft de bank echt zo vaak afgeschreven en klopt de
    // boekhouding: geen vraag meer. Alleen bij een factuurnummer in de omschrijving een tip (mogelijk te veel betaald).
    const saldoKlopt = lijst.every((x) => x.balance != null) && new Set(lijst.map((x) => x.balance)).size === lijst.length;
    const fm = tekstVan(t).match(FACTUUR_RE);
    const factuur = !!fm;
    if (saldoKlopt && !factuur) continue;
    // V4R0 — Boska 23-12: is het te veel betaalde al teruggeboekt? Zoek latere bijschrijvingen van dezelfde tegenpartij (180 dagen).
    let terug = null;
    if (saldoKlopt) {
      const teVeel = r2(-t.amount * (lijst.length - 1));
      const nr = fm[fm.length - 1].replace(/\D/g, "");
      const iban = (x) => String(x.counterpartyIban || "").replace(/\s/g, "").toUpperCase();
      const naam = (x) => String(x.counterparty || "").toLowerCase().replace(/\s+/g, " ").trim();
      const zelfde = (x) => (iban(t) && iban(x) === iban(t)) || (naam(t) && naam(x) === naam(t));
      const dag0 = dagVan(t.date), dagEind = dagVan(new Date(new Date(t.date).getTime() + 180 * 864e5));
      const kand = classified.filter((x) => !x.isMirror && x.amount > 0 && x.date && !gebruikt.has(x.id) && zelfde(x)
        && dagVan(x.date) >= dag0 && dagVan(x.date) <= dagEind && x.amount <= teVeel + 0.01);
      // factuurnummer als los nummer (koppeltekens/spaties ertussen toegestaan), niet ergens midden in een IBAN of kenmerk
      const nrRe = nr.length >= 4 ? new RegExp(`(?<!\\d)${nr.split("").join("[-\\s.]?")}(?!\\d)`) : null;
      const metNr = (x) => !!nrRe && nrRe.test(tekstVan(x));
      // een bijschrijving met een ander factuurnummer hoort meestal bij een andere factuur
      const anderNr = (x) => { const m = tekstVan(x).match(FACTUUR_RE); return !!m && m[1].replace(/\D/g, "") !== nr; };
      const zelfdeBedrag = (x) => Math.abs(x.amount + t.amount) < 0.005;
      const zeker = kand.filter((x) => metNr(x) || (zelfdeBedrag(x) && !anderNr(x)));
      // mogelijk: rest, maar niet met een ander factuurnummer (behalve bij precies hetzelfde bedrag)
      const mogelijk = kand.filter((x) => !zeker.includes(x) && (!anderNr(x) || zelfdeBedrag(x)));
      for (const x of zeker) gebruikt.add(x.id); // één terugboeking telt maar bij één factuur
      const bedragZeker = r2(zeker.reduce((n, x) => n + x.amount, 0));
      if (bedragZeker >= teVeel - 0.01) continue; // alles terug: geen tip
      const rij = (x) => ({ id: x.id, date: x.date, bedrag: x.amount, saldo: x.balance ?? null, bestand: x.source || "", omschrijving: tekstVan(x).replace(/\s+/g, " ").trim() });
      terug = { teVeel, bedrag: bedragZeker, open: r2(teVeel - bedragZeker), boekingen: zeker.map(rij), mogelijk: mogelijk.map(rij) };
    }
    uit.push({ key, tip: saldoKlopt, terug, date: t.date, naam: t.counterparty || t.description || "onbekend", omschrijving: kortVan(t).slice(0, 80), bedrag: r2(-t.amount), aantal: lijst.length, ids: lijst.map((x) => x.id), extraIds: lijst.slice(1).map((x) => x.id), categorie: t.category, zelfdeSaldo,
      boekingen: lijst.map((x) => ({ id: x.id, date: x.date, bedrag: x.amount, saldo: x.balance ?? null, bestand: x.source || "", omschrijving: tekstVan(x).replace(/\s+/g, " ").trim() })) });
  }
  return uit.sort((a, b) => b.bedrag * (b.aantal - 1) - a.bedrag * (a.aantal - 1));
}

// C7 — btw-schuld die jaar op jaar oploopt: verschuldigd volgens de app min wat aan de Belastingdienst is betaald (cumulatief).
export function vindGroeiendeBtwSchuld({ yearlyOpenOB = {}, classified = [], bevestigd = {}, korRegeling = false, minSchuld = 5000 }) {
  if (korRegeling) return null;
  const betaald = {};
  const overig = {};
  // een betaling in januari–maart hoort bij het jaar ervoor (btw over het vierde kwartaal)
  const jaarVan = (t) => { const [y, m] = String(t.month || "").split("-").map(Number); return y ? (m <= 3 ? y - 1 : y) : t.year; };
  for (const t of classified) {
    if (t.isMirror) continue;
    if (t.category === "Belastingen: OB") { const y = jaarVan(t); betaald[y] = (betaald[y] || 0) - (t.amount || 0); }
    else if (t.category === "Belastingen: overig") { const y = jaarVan(t); overig[y] = (overig[y] || 0) - (t.amount || 0); }
  }
  const jaren = Object.keys(yearlyOpenOB).map(Number).sort((a, b) => a - b);
  if (jaren.length < 3) return null;
  let cum = 0;
  const rijen = jaren.map((y) => { cum += (yearlyOpenOB[y] || 0) - (betaald[y] || 0); return { jaar: y, verschuldigd: r2(yearlyOpenOB[y] || 0), betaald: r2(betaald[y] || 0), schuld: r2(cum), overig: r2(overig[y] || 0) }; });
  const n = rijen.length;
  const groeit = rijen[n - 1].schuld > rijen[n - 2].schuld && rijen[n - 2].schuld > rijen[n - 3].schuld;
  if (!groeit || rijen[n - 1].schuld < minSchuld) return null;
  const key = `btwSchuld|${rijen[n - 1].jaar}`;
  if (bevestigd[key]) return null;
  return { key, rijen, heeftOverig: rijen.some((r) => Math.abs(r.overig) >= 1) };
}

// C8 — lease en auto nakijken: contractgegevens die niet passen bij de betalingen.
const KENTEKEN_RE = /\b([A-Z0-9]{1,3}-[A-Z0-9]{2,3}-[A-Z0-9]{1,3})\b/gi;
const normKenteken = (k) => String(k || "").toUpperCase().replace(/[\s-]/g, "");
const kentekensIn = (txs) => {
  const s = new Map();
  for (const t of txs) for (const m of tekstVan(t).matchAll(KENTEKEN_RE)) {
    const n = normKenteken(m[1]);
    if (/[A-Z]/.test(n) && /\d/.test(n) && n.length === 6) s.set(n, m[1].toUpperCase());
  }
  return s;
};
const VERZEKERING_RE = /\b(premie|polis|verzeker\w*|assuradeur\w*|assurantie\w*)\b/i;
const BTW_AUTO_RE = /\bbtw\b[^.]{0,20}\bauto\b|\bauto\b[^.]{0,20}\bbtw\b/i;
const segmentenVan = (d) => (Array.isArray(d?.contracts) && d.contracts.length ? d.contracts : d ? [d] : []).filter(Boolean);
const fmtD = (s) => { const d = new Date(s); return Number.isNaN(d.getTime()) ? String(s) : d.toLocaleDateString("nl-NL"); };

export function vindLeaseSignalen({ leaseSummary = [], leaseDetails = {}, classified = [], bevestigd = {} }) {
  const uit = [];
  const add = (key, leaseKey, naam, tekst, extra = {}) => { if (!bevestigd[key] && !uit.some((x) => x.key === key)) uit.push({ key, leaseKey, naam, tekst, ...extra }); };
  const laatsteDatum = classified.reduce((m, t) => (t.date && t.date > m ? t.date : m), new Date(0));
  const leaseTxIds = new Set(leaseSummary.flatMap((l) => l.transactions.map((t) => t.id)));
  const contractKentekens = new Map();
  for (const l of leaseSummary) for (const sg of segmentenVan(leaseDetails[l.key])) if (sg.kenteken) contractKentekens.set(normKenteken(sg.kenteken), l);
  for (const l of leaseSummary) {
    const d = leaseDetails[l.key];
    const segs = segmentenVan(d);
    const txs = l.transactions || [];
    const naam = l.name || l.key;
    const inTx = kentekensIn(txs);
    for (const sg of segs) {
      const kc = normKenteken(sg.kenteken);
      if (kc && inTx.size && !inTx.has(kc)) {
        const anderen = [...inTx.values()];
        const ander = [...inTx.keys()].map((k) => contractKentekens.get(k)).find((x) => x && x.key !== l.key);
        add(`lease|kenteken|${l.key}`, l.key, naam, `Kenteken in het contract (${String(sg.kenteken).toUpperCase()}) staat niet in de betalingen; daar staat ${anderen.join(", ")}${ander ? `, het kenteken van "${ander.name}"` : ""}.`);
      }
      if (sg.startdatum && sg.datumEersteTermijn && new Date(sg.datumEersteTermijn) < new Date(sg.startdatum)) {
        add(`lease|eerste|${l.key}`, l.key, naam, `Eerste termijn (${fmtD(sg.datumEersteTermijn)}) ligt vóór de startdatum (${fmtD(sg.startdatum)}).`);
      }
      const looptijd = Number(sg.looptijd) || 0;
      const afTx = txs.filter((t) => t.amount < 0);
      if (looptijd >= 12 && afTx.length === 1 && laatsteDatum - afTx[0].date > 90 * 86400000) {
        const t = afTx[0];
        add(`lease|een|${l.key}`, l.key, naam, `Contract van ${looptijd} maanden, 1 betaling (${fmtD(t.date)}, € ${Math.abs(t.amount).toLocaleString("nl-NL", { minimumFractionDigits: 2 })}). Aanbetaling of factuur van een ander contract?`);
      }
      // aanbetaling: staat er rond de startdatum een betaling van ongeveer dat bedrag, buiten deze lease?
      const aanb = Number(sg.aanbetaling) || 0;
      if (aanb > 0 && sg.startdatum) {
        const start = new Date(sg.startdatum).getTime();
        // V2R6 — melding Boska 14-12: een betaling aan de Belastingdienst (of in een belastingcategorie) is nooit de aanbetaling.
        const geenBelasting = (t) => !/^Belastingen/i.test(t.category || "") && !/belastingdienst/i.test(t.counterparty || "");
        const binnen = (t) => Math.abs(t.date - start) <= 45 * 86400000 && Math.abs(-t.amount - aanb) <= aanb * 0.05 && geenBelasting(t);
        if (!txs.some(binnen)) {
          const kand = classified.find((t) => !t.isMirror && t.amount < 0 && !txs.includes(t) && t.accountType === "Zakelijk" && binnen(t))
            || classified.find((t) => !t.isMirror && t.amount < 0 && leaseTxIds.has(t.id) && !txs.includes(t) && binnen(t));
          if (kand) add(`lease|aanbetaling|${l.key}`, l.key, naam, `Aanbetaling € ${aanb.toLocaleString("nl-NL")} in het contract; op ${fmtD(kand.date)} is € ${Math.abs(kand.amount).toLocaleString("nl-NL", { minimumFractionDigits: 2 })} betaald aan ${kand.counterparty || "onbekend"} (nu: ${kand.category}).`, { txIds: [kand.id] });
        }
      }
    }
    // lijkt verzekering of inkoop, geen lease
    const af = txs.filter((t) => t.amount < 0);
    const heeftContract = segs.some((sg) => Number(sg.koopprijs) || Number(sg.maandbedrag) || Number(sg.looptijd));
    if (!heeftContract && af.length && (af.some((t) => VERZEKERING_RE.test(`${t.counterparty || ""} ${tekstVan(t)}`)))) {
      add(`lease|verzekering|${l.key}`, l.key, naam, "Lijkt een verzekering (premie/polis/assuradeur), geen lease.", { txIds: txs.map((t) => t.id), voorstel: "Verzekering: Zakelijk" });
    } else if (!heeftContract && af.length === 1) {
      add(`lease|los|${l.key}`, l.key, naam, "Eén losse betaling zonder contract: lijkt inkoop of een factuur, geen lease.", { txIds: txs.map((t) => t.id) });
    }
  }
  // "btw voor auto" bij de autokosten: hoort bij de aanschaf (voorbelasting), geen kosten
  for (const t of classified) {
    if (t.isMirror || !(t.amount < 0) || t.accountType !== "Zakelijk" || fiscalTreatmentOf(t.category, t) !== "kosten" || !BTW_AUTO_RE.test(tekstVan(t))) continue;
    add(`lease|btwauto|${t.id}`, null, t.counterparty || "onbekend", `Betaling "${kortVan(t).slice(0, 60)}" (${fmtD(t.date)}, € ${Math.abs(t.amount).toLocaleString("nl-NL", { minimumFractionDigits: 2 })}) staat op ${t.category}.`, { txIds: [t.id] });
  }
  return uit;
}
