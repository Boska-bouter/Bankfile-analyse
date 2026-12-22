// V3R5 — KOR per periode (mockup V3R5, akkoord Boska 22-12).
// korRegeling true/false/null blijft de basisvraag. korPeriode legt vast wanneer de KOR geldt:
//   { vanafJaar, vanafKwartaal, totSoort: "nog" | "afgemeld" | "grens", totJaar, totKwartaal, totDatum: "JJJJ-MM-DD" }
// Aanmelden en afmelden gaan per kwartaal. Bij overschrijding van de omzetgrens (€ 20.000) stopt de KOR direct: de verkoop
// waarmee de grens wordt overschreden (totDatum) en alles daarna rekent met btw.
// Zonder korPeriode (bestaande dossiers) geldt de KOR voor alle jaren, precies zoals vóór V3R5.
// App.jsx zet het register bij elke render (zoals registerActivaBtw).

export const KOR_OMZETGRENS = 20000;

let _kor = false;
let _p = null; // genormaliseerde periode of null (= hele dossier)

const pad = (n) => String(n).padStart(2, "0");
const geldigJaar = (j) => Number.isInteger(Number(j)) && Number(j) > 1990 && Number(j) < 2100;
const geldigKw = (k) => [1, 2, 3, 4].includes(Number(k));

// { alleJaren: true } = bewust gekozen "alle jaren": rekent als geen periode, maar de vraag is beantwoord.
export function normaliseerKorPeriode(p) {
  if (!p || typeof p !== "object" || p.alleJaren || !geldigJaar(p.vanafJaar)) return null;
  const vanafKwartaal = geldigKw(p.vanafKwartaal) ? Number(p.vanafKwartaal) : 1;
  const uit = { vanafJaar: Number(p.vanafJaar), vanafKwartaal, totSoort: "nog", totJaar: null, totKwartaal: null, totDatum: null };
  if (p.totSoort === "afgemeld" && geldigJaar(p.totJaar)) {
    uit.totSoort = "afgemeld"; uit.totJaar = Number(p.totJaar); uit.totKwartaal = geldigKw(p.totKwartaal) ? Number(p.totKwartaal) : 4;
  } else if (p.totSoort === "grens" && /^\d{4}-\d{2}-\d{2}$/.test(String(p.totDatum || ""))) {
    uit.totSoort = "grens"; uit.totDatum = String(p.totDatum);
  }
  return uit;
}

export function registerKorPeriode({ korRegeling, korPeriode } = {}) {
  _kor = korRegeling === true;
  _p = _kor ? normaliseerKorPeriode(korPeriode) : null;
}

export function heeftKorPeriode() { return _kor && !!_p; }
// KOR zonder periode: het hele dossier (gedrag van vóór V3R5).
export function korHeleDossier() { return _kor && !_p; }
export function korPeriodeSleutel() { return _kor ? JSON.stringify(_p) : "geen"; }

// Begin (inclusief) en einde (exclusief) als "JJJJ-MM-DD".
function grenzen(p = _p) {
  const begin = `${p.vanafJaar}-${pad((p.vanafKwartaal - 1) * 3 + 1)}-01`;
  let eind = null;
  if (p.totSoort === "afgemeld") {
    const k = p.totKwartaal === 4 ? { j: p.totJaar + 1, m: 1 } : { j: p.totJaar, m: p.totKwartaal * 3 + 1 };
    eind = `${k.j}-${pad(k.m)}-01`;
  } else if (p.totSoort === "grens") eind = p.totDatum;
  return { begin, eind };
}

// Een boeking die aan een andere maand is toegerekend dan de bankdatum (bijv. een factuur van december die in januari is betaald:
// tx.month "2024-12", datum 2025-01-10) hoort bij die maand; dan telt de 15e van tx.month.
export function dagVan(tx) {
  const d = tx?.date;
  const maand = typeof tx?.month === "string" && /^\d{4}-\d{2}/.test(tx.month) ? tx.month.slice(0, 7) : null;
  if (d instanceof Date && !Number.isNaN(d.getTime())) {
    const eigen = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
    if (maand && maand !== eigen) return `${maand}-15`;
    return `${eigen}-${pad(d.getDate())}`;
  }
  if (typeof d === "string" && /^\d{4}-\d{2}-\d{2}/.test(d)) return maand && maand !== d.slice(0, 7) ? `${maand}-15` : d.slice(0, 10);
  if (tx?.month && /^\d{4}-\d{2}/.test(tx.month)) return `${tx.month.slice(0, 7)}-15`;
  if (tx?.year) return `${tx.year}-07-01`;
  return null;
}

// Valt deze dag onder de KOR?
export function korOpDag(dag) {
  if (!_kor) return false;
  if (!_p) return true;
  if (!dag) return false;
  const { begin, eind } = grenzen();
  return dag >= begin && (eind == null || dag < eind);
}
export function korOpDatum(tx) { return korOpDag(dagVan(tx)); }

// Een betaling van omzetbelasting hoort bij het kwartaal vóór de betaling (aangifte en betaling na afloop van het kwartaal).
// Kosten (KOR) alleen als dat vorige kwartaal helemaal onder de KOR viel; anders een afdracht, ook als hij te laat is betaald.
export function korVoorObBetaling(tx) {
  if (!_kor) return false;
  if (!_p) return true;
  const dag = dagVan(tx);
  if (!dag) return false;
  let j = Number(dag.slice(0, 4)), k = Math.ceil(Number(dag.slice(5, 7)) / 3) - 1;
  if (k === 0) { j -= 1; k = 4; }
  return korInKwartaal(j, k) === "heel";
}

function kwartaalBereik(jaar, kw) {
  const begin = `${jaar}-${pad((kw - 1) * 3 + 1)}-01`;
  const eind = kw === 4 ? `${jaar + 1}-01-01` : `${jaar}-${pad(kw * 3 + 1)}-01`;
  return { begin, eind };
}
// "heel" | "deels" | "geen" voor een kwartaal.
export function korInKwartaal(jaar, kw) {
  if (!_kor) return "geen";
  if (!_p) return "heel";
  const { begin, eind } = grenzen();
  const q = kwartaalBereik(Number(jaar), Number(kw));
  const start = q.begin > begin ? q.begin : begin;
  const stop = eind == null || q.eind < eind ? q.eind : eind;
  if (start >= stop) return "geen";
  return start === q.begin && stop === q.eind ? "heel" : "deels";
}
// Het hele jaar onder de KOR (dan geen btw-aangifte: alles zoals vóór V3R5 met KOR).
export function korHeelJaar(jaar) {
  if (!_kor) return false;
  if (!_p) return true;
  return [1, 2, 3, 4].every((k) => korInKwartaal(jaar, k) === "heel");
}
// Een deel van het jaar onder de KOR.
export function korInJaar(jaar) {
  if (!_kor) return false;
  if (!_p) return true;
  return [1, 2, 3, 4].some((k) => korInKwartaal(jaar, k) !== "geen");
}

// Korte tekst voor rapport en jaaroverzicht, bijv. "KOR vanaf kwartaal 3" of "KOR tot 14-08-2025 (omzetgrens)".
export function korTekstVoorJaar(jaar) {
  if (!korInJaar(jaar)) return "";
  if (korHeelJaar(jaar)) return "KOR (hele jaar)";
  const delen = [];
  const { begin, eind } = grenzen();
  if (begin.startsWith(`${jaar}-`)) delen.push(`vanaf kwartaal ${_p.vanafKwartaal}`);
  if (eind && (_p.totSoort === "grens" ? eind.startsWith(`${jaar}-`) : _p.totJaar === Number(jaar))) {
    if (_p.totSoort === "grens") delen.push(`tot ${eind.slice(8, 10)}-${eind.slice(5, 7)}-${eind.slice(0, 4)} (omzetgrens overschreden)`);
    else delen.push(`tot en met kwartaal ${_p.totKwartaal}`);
  }
  return `KOR ${delen.join(" ")}`.trim();
}

// Omzetgrens: de omzet van het hele kalenderjaar telt (ook het deel vóór de KOR begon, dat exclusief btw via `netto`). De eerste
// boeking binnen de KOR waarmee de som boven € 20.000 komt, is waar de KOR stopt.
const OMZET_CATS = new Set(["Zakelijke inkomsten", "Zakelijke inkomsten 0%", "Zakelijke inkomsten 9%", "Zakelijke inkomsten 21%"]);
export function korGrensOverschrijding(classified, bevestigdeControles = {}, netto = null) {
  if (!_kor) return [];
  const perJaar = {};
  const items = (classified || [])
    .filter((t) => !t.isMirror && OMZET_CATS.has(t.category) && Number(t.amount))
    .map((t) => ({ t, dag: dagVan(t), kor: korOpDatum(t) }))
    .filter((x) => x.dag)
    .sort((a, b) => (a.dag < b.dag ? -1 : a.dag > b.dag ? 1 : 0));
  const uit = [];
  for (const { t, dag, kor } of items) {
    const j = dag.slice(0, 4);
    const voor = perJaar[j] || 0;
    perJaar[j] = voor + (kor || !netto ? t.amount : netto(t));
    if (kor && t.amount > 0 && perJaar[j] > KOR_OMZETGRENS && !uit.some((u) => u.jaar === Number(j))) { // ook als de grens al vóór de KOR-start was bereikt
      uit.push({ jaar: Number(j), datum: dag, tx: t, voor: Math.round(voor * 100) / 100, na: Math.round(perJaar[j] * 100) / 100,
        bevestigd: !!bevestigdeControles?.[`korGrens|${j}`] });
    }
  }
  return uit;
}

// Hele periode in woorden, bijv. "vanaf 2024 kwartaal 1, nog steeds".
export function korPeriodeTekst() {
  if (!_kor) return "";
  if (!_p) return "alle jaren";
  const v = `vanaf ${_p.vanafJaar} kwartaal ${_p.vanafKwartaal}`;
  if (_p.totSoort === "afgemeld") return `${v}, tot en met ${_p.totJaar} kwartaal ${_p.totKwartaal}`;
  if (_p.totSoort === "grens") return `${v}, tot ${_p.totDatum.slice(8, 10)}-${_p.totDatum.slice(5, 7)}-${_p.totDatum.slice(0, 4)} (omzetgrens overschreden)`;
  return `${v}, nog steeds`;
}
