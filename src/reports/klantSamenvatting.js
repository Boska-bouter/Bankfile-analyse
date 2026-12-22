import { eur } from "../utils/amounts.js";
import { jarenBereik } from "../dossier/dossierProfiel.js";
import { downloadRapport } from "./download.js";

// E2 — één pagina voor de klant: wat is het resultaat, wat is de indicatieve belasting, waar is
// vanuit gegaan en wat staat nog open. Dezelfde cijfers als op het Overzicht (geen nieuwe berekening).
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function buildKlantSamenvattingHtml({ klantNaam, jaren = [], rechtsvorm, profiel, openPunten, meegenomen, zekerheid = null, voorlopig = null, vandaag = new Date() }) {
  const isBV = rechtsvorm === "bv";
  const bedrag = (n) => (n < 0 ? `${eur(Math.abs(n))} terug` : eur(n));
  // nieuw-V3R1 — altijd expliciet "te betalen" of "te ontvangen" bij een saldo (wens Boska 11-11).
  // V2R4 — Boska 10-12: in een tabelcel "te betalen"/"te ontvangen" onder het bedrag, niet erachter.
  const saldo = (n) => (Math.abs(n) < 0.005 ? eur(0) : `${eur(Math.abs(n))}<br><span class="cel-woord">${n < 0 ? "te ontvangen" : "te betalen"}</span>`);
  const meer = jaren.length > 1;
  const jaarTitel = jarenBereik(jaren.map((j) => j.jaar));
  const periode = meer ? "" : jaren[0]?.periode;
  const jaar = jaarTitel;
  const kop = meer ? `<tr><th></th>${jaren.map((j) => `<th class="num">${esc(j.jaar)}</th>`).join("")}</tr>` : "";
  const rij = (l, waarden, sterk) => `<tr${sterk ? ' class="sterk"' : ""}><td>${esc(l)}</td>${waarden.map((v) => `<td class="num">${v}</td>`).join("")}</tr>`;
  const isNum = (n) => n != null && Number.isFinite(n);
  const heeftOmzet = jaren.some((j) => isNum(j.omzetNetto));
  const heeftWinst = jaren.some((j) => isNum(j.winst));
  // nieuw-V3R1 — van winst naar belastbare winst, zodat die bedragen overal hetzelfde verhaal vertellen (wens Boska 11-11).
  const aftrekLabels = [...new Set(jaren.flatMap((j) => (j.aftrekken || []).map((a) => a.label)))];
  const heeftBelastbaar = !isBV && jaren.some((j) => isNum(j.belastbaar));
  const aftrekHtml = heeftBelastbaar
    ? aftrekLabels.map((l) => rij(l, jaren.map((j) => { const a = (j.aftrekken || []).find((x) => x.label === l); return a ? `− ${eur(a.bedrag)}` : "—"; }))).join("")
      + rij("Belastbare winst", jaren.map((j) => (isNum(j.belastbaar) ? eur(j.belastbaar) : "—")), true)
    : "";
  const resultaatHtml = `<table>${kop}${heeftOmzet ? rij("Omzet (excl. BTW)", jaren.map((j) => (isNum(j.omzetNetto) ? eur(j.omzetNetto) : "—"))) : ""}${heeftOmzet && heeftWinst ? rij("Zakelijke kosten", jaren.map((j) => (isNum(j.omzetNetto) && isNum(j.winst) && j.omzetNetto - j.winst >= 0 ? `− ${eur(j.omzetNetto - j.winst)}` : "—"))) : ""}${heeftWinst ? rij(isBV ? "Resultaat vóór Vpb" : "Winst uit onderneming", jaren.map((j) => (isNum(j.winst) ? eur(j.winst) : "—")), true) : ""}${aftrekHtml}</table>`;
  const labels = [...new Set(jaren.flatMap((j) => (j.belasting?.delen || []).map((d) => d.label)))];
  const heeftBelasting = jaren.some((j) => j.belasting);
  const heeftBtw = jaren.some((j) => j.belasting && j.belasting.btw != null);
  const totaalLabel = "Totaal IB en Zvw";
  const deelWaarde = (d) => (d.aftrek ? `− ${eur(Math.abs(d.bedrag))}` : d.bij ? `+ ${eur(Math.abs(d.bedrag))}` : bedrag(d.bedrag));
  const hkNoten = jaren.filter((j) => j.hkNoot);
  const hkNootHtml = hkNoten.length
    ? `<p class="noot">De heffingskorting (${hkNoten.map((j) => `${meer ? `${esc(j.jaar)}: ` : ""}${eur(j.hkNoot.totaal)}`).join(", ")}) is hoger dan de berekende IB. Een heffingskorting verlaagt de IB hooguit tot € 0; het restant wordt niet uitbetaald. Op de Zvw-bijdrage telt de heffingskorting niet.</p>`
    : "";
  // nieuw-V10R1 — Boska 23-11: voorlopige aanslag gaat af van het totaal; daaronder wat bij de definitieve aanslag overblijft.
  const vaWaarde = (n) => (n == null ? "—" : n < 0 ? `+ ${eur(-n)}<br><span class="cel-woord">teruggaaf</span>` : `− ${eur(n)}`);
  const voorlopigHtml = voorlopig && !isBV
    ? (voorlopig.ib.some((x) => x != null) ? rij("Af: voorlopige aanslag inkomstenbelasting", voorlopig.ib.map(vaWaarde)) : "")
      + (voorlopig.zvw.some((x) => x != null) ? rij("Af: voorlopige aanslag Zvw", voorlopig.zvw.map(vaWaarde)) : "")
      + rij("Bij de definitieve aanslag", voorlopig.rest.map((n) => (n == null ? "—" : saldo(n))), true)
      + (voorlopig.open.some((x) => x != null) ? rij("Daarnaast nog open op de voorlopige aanslag", voorlopig.open.map((n) => (n == null ? "—" : saldo(n)))) : "")
    : "";
  const belastingHtml = heeftBelasting
    ? `<table>${kop}${labels.map((l) => rij(l, jaren.map((j) => { const d = (j.belasting?.delen || []).find((x) => x.label === l); return d ? deelWaarde(d) : "—"; }))).join("")}${rij(totaalLabel, jaren.map((j) => (j.belasting ? saldo(j.belasting.totaal) : "—")), true)}${voorlopigHtml}</table>${voorlopig?.noot ? `<p class="noot">${esc(voorlopig.noot)}</p>` : ""}${hkNootHtml}${heeftBtw ? `<h3 class="btw-kop">BTW (per kwartaal aangegeven, niet in het jaarbedrag hierboven)</h3><table>${kop}${rij("BTW-saldo " + (meer ? "" : jaren[0].jaar), jaren.map((j) => (j.belasting && j.belasting.btw != null ? saldo(j.belasting.btw) : "—")))}</table>` : ""}`
    : `<p>Nog niet te berekenen.</p>`;
  const profielHtml = (profiel || []).filter((b) => b.regels?.length && !(meegenomen && b.titel === "Auto, lease en lening")).map((b) =>
    `<div class="blok"><h3>${esc(b.titel)}</h3><ul>${b.regels.map((r) => `<li>${esc(r)}</li>`).join("")}</ul></div>`).join("");
  // Alleen wat er is (zonder details — die staan in de indicatieve aangifteberekening).
  const meegenomenHtml = meegenomen?.length
    ? `<h2>Meegenomen in de berekening</h2>\n<ul>${meegenomen.map((m) => `<li><strong>${esc(m.label)}:</strong> ${m.items.map(esc).join(", ")}</li>`).join("")}</ul>`
    : "";
  const openHtml = openPunten?.length
    ? `<ul>${openPunten.map((o) => `<li>${esc(o.label)}${o.count != null ? ` (${o.count})` : ""}</li>`).join("")}</ul><p class="noot">Zolang deze punten openstaan kunnen de bedragen hierboven nog veranderen.</p>`
    : `<p>Er staan geen open punten meer.</p>`;
  return `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><title>Samenvatting ${esc(jaarTitel)}${klantNaam ? ` — ${esc(klantNaam)}` : ""}</title>
<style>
 *{box-sizing:border-box} body{font-family:Arial,Helvetica,sans-serif;color:#1e293b;margin:0;padding:28px 36px;font-size:12px;line-height:1.4}
 h1{font-size:20px;margin:0 0 2px} .sub{color:#334155;margin-bottom:18px}
 h2{font-size:13px;border-bottom:2px solid #0f172a;padding-bottom:3px;margin:20px 0 8px}
 h3{font-size:10px;color:#334155;text-transform:uppercase;letter-spacing:.03em;margin:0 0 3px} h3.btw-kop{margin-top:10px}
 table{width:100%;border-collapse:collapse} td{padding:5px 6px;border-bottom:1px solid #f1f5f9}
 .num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums} tr.sterk td{font-weight:bold;border-top:2px solid #0f172a;border-bottom:none;font-size:13px;padding-top:8px}
 .blokken{display:grid;grid-template-columns:1fr 1fr;gap:6px 24px} .blok ul,ul{margin:0;padding-left:16px} .blok li,li{margin:1px 0}
 .cel-woord{font-size:10px;font-weight:400;color:#475569;white-space:nowrap} .noot{color:#334155;font-size:10.5px;font-style:italic} .disc{margin-top:22px;padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;color:#475569;font-size:10.5px}
th{font-size:9px;text-transform:uppercase;color:#334155;text-align:left;border-bottom:1px solid #cbd5e1;padding:4px 6px} .klein{color:#334155;font-size:10px}
 .blok{break-inside:avoid;page-break-inside:avoid} @media print{body{padding:0}}
</style></head><body>
<h1>Samenvatting ${esc(jaar)}</h1>
<div class="sub">${klantNaam ? `${esc(klantNaam)} · ` : ""}${esc(periode || "")}${periode ? " · " : ""}${isBV ? "BV" : "Eenmanszaak / zzp"} · opgesteld ${vandaag.toLocaleDateString("nl-NL")}</div>
${zekerheid?.length ? `<p class="noot"><strong>Zekerheid:</strong> ${zekerheid.map((z) => `${zekerheid.length > 1 ? `${esc(z.jaar)}: ` : ""}${esc(z.tekst)}`).join(" · ")}</p>` : ""}

<h2>Resultaat</h2>
${resultaatHtml}

<h2>Indicatieve belasting en premies</h2>
${belastingHtml}

${meegenomenHtml}

<h2>Waarvan is uitgegaan</h2>
<div class="blokken">${profielHtml || "<p>Geen gegevens.</p>"}</div>

<h2>Nog open</h2>
${openHtml}

<div class="disc"><strong>Let op:</strong> dit is een indicatieve reconstructie op basis van de aangeleverde bankgegevens en de antwoorden in dit dossier. Het is geen aangifte en geen fiscaal advies. De daadwerkelijke aangiften (IB, Zvw, BTW) worden buiten deze app gedaan en kunnen afwijken.</div>
</body></html>`;
}

// beide-V4R1 — soort: "pdf" | "excel" | "html" (zie download.js).
export function downloadKlantSamenvatting(html, jaar, soort = "html") {
  return downloadRapport({ soort, html, naam: `Samenvatting_${jaar}` });
}
