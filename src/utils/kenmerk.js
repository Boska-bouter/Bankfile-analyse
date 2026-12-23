// V4R4 — betalingskenmerk (wens Boska 23-12: "vooral bij belastingbetalingen belangrijk"). Rabobank zet het in een eigen kolom
// "Betalingskenmerk", ASN in kolom 17, CAMT in <Strd><CdtrRefInf><Ref>, MT940 in /REMI/STRD/… of "KENMERK:". Het kenmerk staat
// los op de boeking (tx.kenmerk), niet in de omschrijving: vingerafdrukken, zoekwoorden en tegenpartij-sleutels blijven zo gelijk.

const alleenCijfers = (s) => String(s || "").replace(/[^0-9a-z]/gi, "").toLowerCase();

export function schoonKenmerk(v) {
  const s = String(v ?? "").trim().replace(/^'+|'+$/g, "").trim();
  if (!s || /^(-|0+|n\/?a|nvt|notprovided)$/i.test(s)) return "";
  return s;
}

// Het kenmerk als het niet al in de omschrijving staat (Knab/ING zetten het daar zelf al in).
export function losKenmerk(tx) {
  const k = schoonKenmerk(tx?.kenmerk);
  if (!k) return "";
  const tekst = alleenCijfers(`${tx.description || ""} ${tx.fullDescription || ""}`);
  return tekst.includes(alleenCijfers(k)) ? "" : k;
}

// Zoals op een aanslag of acceptgiro: 16 cijfers in groepjes van 4.
export function toonKenmerk(k) {
  const s = schoonKenmerk(k);
  return /^\d{16}$/.test(s) ? s.replace(/(\d{4})(?=\d)/g, "$1 ") : s;
}

// Voor zoekvelden: het kenmerk zoals het is en in groepjes, zodat "0231 3293" en "02313293" allebei vinden.
export function kenmerkZoektekst(tx) {
  const k = schoonKenmerk(tx?.kenmerk);
  return k ? `${k} ${toonKenmerk(k)}` : "";
}
