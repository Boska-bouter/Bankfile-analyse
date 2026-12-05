// nieuw-V11R0 — verliesverrekening (regressietest 5-12, akkoord Boska "Alle").
// Vpb (BV): verlies 1 jaar terug (carry back) en daarna onbeperkt vooruit; per jaar maximaal € 1 mln + 50% van de winst daarboven (sinds 2022).
// Box 1 (IB): verlies uit werk en woning 3 jaar terug en 9 jaar vooruit (oudste jaar eerst). Alleen binnen de geladen jaren.

// De limiet geldt vanaf 2022; daarvoor gold geen limiet.
const LIMIET_VPB = (winst, year) => (year < 2022 || winst <= 1000000 ? winst : 1000000 + 0.5 * (winst - 1000000));

// jaren: [{ year, grondslag }] (grondslag = belastbaar bedrag vóór verrekening, negatief = verlies).
// → { perJaar: { [year]: { verrekend, naVerrekening, verliesNaarAndereJaren } }, restVerlies }
function verreken(jaren, { terug, vooruit, limiet }) {
  const lijst = [...jaren].sort((a, b) => a.year - b.year);
  const rest = new Map(lijst.map((j) => [j.year, Math.max(0, j.grondslag)])); // nog te belasten per jaar
  const perJaar = Object.fromEntries(lijst.map((j) => [j.year, { verrekend: 0, naVerrekening: Math.max(0, j.grondslag), verlies: Math.max(0, -j.grondslag), verliesTerug: 0, verliesVooruit: 0 }]));
  const pool = []; // { year, bedrag }
  const ruimte = (y) => {
    const g = Math.max(0, lijst.find((j) => j.year === y)?.grondslag || 0);
    const max = limiet ? limiet(g, y) : g;
    return Math.max(0, Math.min(rest.get(y), max - perJaar[y].verrekend));
  };
  const zet = (y, bedrag, bronJaar, soort) => {
    perJaar[y].verrekend += bedrag;
    perJaar[y].naVerrekening = Math.max(0, perJaar[y].naVerrekening - bedrag);
    rest.set(y, rest.get(y) - bedrag);
    perJaar[bronJaar][soort] += bedrag;
  };
  for (const j of lijst) {
    if (j.grondslag > 0) {
      for (const p of pool) {
        if (p.bedrag <= 0 || j.year - p.year > vooruit) continue;
        const v = Math.min(p.bedrag, ruimte(j.year));
        if (v > 0) { zet(j.year, v, p.year, "verliesVooruit"); p.bedrag -= v; }
      }
    } else if (j.grondslag < 0) {
      let verlies = -j.grondslag;
      for (let y = j.year - terug; y < j.year && verlies > 0; y++) {
        if (!rest.has(y)) continue;
        const v = Math.min(verlies, ruimte(y));
        if (v > 0) { zet(y, v, j.year, "verliesTerug"); verlies -= v; }
      }
      pool.push({ year: j.year, bedrag: verlies });
    }
  }
  const r2 = (x) => Math.round(x * 100) / 100;
  for (const p of Object.values(perJaar)) for (const k of Object.keys(p)) p[k] = r2(p[k]);
  return { perJaar, restVerlies: r2(pool.reduce((a, p) => a + p.bedrag, 0)), heeftVerlies: lijst.some((j) => j.grondslag < 0) };
}

export const verliesverrekeningVpb = (jaren) => verreken(jaren, { terug: 1, vooruit: Infinity, limiet: LIMIET_VPB });
export const verliesverrekeningBox1 = (jaren) => verreken(jaren, { terug: 3, vooruit: 9, limiet: null });

// nieuw-V11R0 — wens Boska 5-12: geen aanname. Alleen verrekenen wat de gebruiker opgeeft per verliesjaar:
// tariefOverrides[verliesjaar].verlies = { vastgesteld: "ja"|"nee", alGebruikt: "ja"|"nee", alVerrekend, verrekenJaar }.
export function verliesKeuze(tariefOverrides, jaar) {
  const v = tariefOverrides?.[jaar]?.verlies;
  return v && typeof v === "object" ? v : {};
}
export const verrekenJarenVoor = (jaar, isBv) => {
  const uit = [];
  for (let y = jaar - (isBv ? 1 : 3); y <= jaar + 9; y++) if (y !== jaar) uit.push(y);
  return uit;
};
// jaren: [{ year, grondslag }]; keuzeVan(jaar) → verliesKeuze. → { perJaar, perVerlies, heeftVerlies }
export function verrekenVolgensKeuze(jaren, keuzeVan, isBv) {
  const r2 = (x) => Math.round(x * 100) / 100;
  const lijst = [...jaren].sort((a, b) => a.year - b.year);
  const perJaar = Object.fromEntries(lijst.map((j) => [j.year, { verrekend: 0, naVerrekening: j.onbekend ? 0 : Math.max(0, j.grondslag), verlies: r2(Math.max(0, -j.grondslag)) }]));
  const perVerlies = {};
  for (const j of lijst) {
    if (!(j.grondslag < 0)) continue;
    const verlies = -j.grondslag;
    const k = keuzeVan(j.year) || {};
    const al = k.alGebruikt === "ja" ? Math.max(0, Number(k.alVerrekend) || 0) : 0;
    const rest = Math.max(0, verlies - al);
    const uit = { verlies: r2(verlies), alVerrekend: r2(al), rest: r2(rest), verrekenJaar: k.verrekenJaar || null, verrekend: 0 };
    perVerlies[j.year] = uit;
    if (k.vastgesteld !== "ja") { uit.status = k.vastgesteld === "nee" ? "niet vastgesteld" : "vraag open"; continue; }
    if (!k.alGebruikt || (k.alGebruikt === "ja" && !(Number(k.alVerrekend) > 0))) { uit.status = "vraag open"; continue; }
    if (rest <= 0) { uit.status = "al verrekend"; continue; }
    const doel = Number(k.verrekenJaar);
    if (!doel) { uit.status = "jaar niet gekozen"; continue; }
    if (!verrekenJarenVoor(j.year, isBv).includes(doel)) { uit.status = "jaar niet toegestaan"; continue; }
    const pj = perJaar[doel];
    if (!pj) { uit.status = "jaar niet in rapport"; continue; }
    if (lijst.find((x) => x.year === doel).onbekend) { uit.status = "doeljaar onbekend"; continue; }
    // wettelijke volgorde: eerst terug (oudste eerst), dan vooruit — meld een eerder toegestaan jaar met winst in dit rapport
    const toegestaan = verrekenJarenVoor(j.year, isBv);
    const eerder = toegestaan.slice(0, toegestaan.indexOf(doel)).find((y) => perJaar[y] && !lijst.find((x) => x.year === y).onbekend && perJaar[y].naVerrekening > 0);
    if (eerder) uit.eerder = eerder;
    const g = lijst.find((x) => x.year === doel).grondslag;
    const max = isBv && doel >= 2022 && g > 1000000 ? 1000000 + 0.5 * (g - 1000000) : g;
    const v = Math.max(0, Math.min(rest, pj.naVerrekening, max - pj.verrekend));
    pj.verrekend = r2(pj.verrekend + v); pj.naVerrekening = r2(pj.naVerrekening - v);
    if (!(v > 0)) { uit.status = "geen winst in doeljaar"; continue; }
    uit.verrekend = r2(v); uit.rest = r2(rest - v);
    uit.status = "verrekend";
  }
  return { perJaar, perVerlies, heeftVerlies: Object.keys(perVerlies).length > 0 };
}
