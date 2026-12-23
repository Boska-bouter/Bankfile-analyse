import { cloneElement, isValidElement, useEffect, useRef, useState } from "react";
import ProgressGauge from "./ProgressGauge.jsx";
import { metBolletjes } from "../shared/StatusDot.jsx";

// Kop van het Overzicht-tabblad (fase 1 van de dashboard-restyling) — titel + subtitel links,
// een statuskaart met ringmeter + statusregels rechts. Vervangt de losse "Dossierstatus {jaar}"-
// kaart die voorheen tussen de andere dashboardCards stond: dezelfde data (yearProgress), nu
// prominenter bovenaan i.p.v. als gelijkwaardige tegel tussen de rest.
export default function DashboardHeader({
  title, subtitle, pct: pctIn, gaugeLabel, statusLines, accent = "#0F766E", yearControl, boekingenInfo = null,
  werkelijkAangifteDone, werkelijkAangifteTotal, werkelijkAangifteItems: werkelijkItems, onOpenAangifteItem, aangifteSoorten = "IB · Zvw · BTW", zonderAangifte = false, openPoints, openBreakdown, yearRing, compact = false, dossierInfo, soortLabel = null, verkoopLabel = null, onVerkoop = null,
}) {
  const [toonAangiftes, setToonAangiftes] = useState(false);
  const aangiftesRef = useRef(null);
  // Lijstje "welke aangiftes" sluit bij een klik ernaast of op Escape.
  useEffect(() => {
    if (!toonAangiftes) return;
    const sluit = (e) => { if (e.type === "keydown" ? e.key === "Escape" : !aangiftesRef.current?.contains(e.target)) setToonAangiftes(false); };
    document.addEventListener("mousedown", sluit); document.addEventListener("keydown", sluit);
    return () => { document.removeEventListener("mousedown", sluit); document.removeEventListener("keydown", sluit); };
  }, [toonAangiftes]);
  // V59 — 100% mag nooit getoond worden zolang er open punten zijn (afronding of een andere telbron dan de badges).
  const pct = pctIn != null && openPoints != null && openPoints > 0 ? Math.min(pctIn, 99) : pctIn;
  // v305 (V27) — "Dossiercontrole" toont als hoofdinformatie het aantal CONCRETE open punten (zie
  // openPointsOf in App.jsx), het percentage is secundair: "87%" zegt een professional niet wát er
  // nog moet gebeuren, "4 open punten · 3 controle · 1 instelling" wel. De losse statusregel
  // "Dossiercontrole: Compleet/Nog niet compleet" rechts is daarom vervallen: naast "25 open punten"
  // zou "Compleet" elkaar tegenspreken.
  // v298 — op verzoek: de eerdere waarschuwingsregel ("Dossiercontrole ≠ aangifte gedaan") stond
  // ónder dezelfde kaart als de ring, en voegde daardoor volgens de gebruiker zelf niet genoeg toe
  // ("erg onduidelijk"). In plaats van een tekstregel toe te voegen die uitlegt dat de twee dingen
  // los staan, staan ze nu ook visueel volledig los: twee aparte kaarten naast elkaar. De linker
  // kaart ("Dossiercontrole") bevat alleen nog de ring + de administratieve regels (Dossiercontrole/
  // Indicatieve aangifte); "Werkelijke aangifte" — is de aangifte zelf al gedaan? — heeft nu zijn
  // eigen kaart ernaast, met een eigen kop en een gekleurde stip die direct laat zien of dat nog
  // moet gebeuren, los van hoe vol de ring links staat. statusLines wordt hier gefilterd zodat een
  // eventuele "Werkelijke aangifte"-regel daarin (uit dashboardCards "yearStatus") niet dubbel
  // verschijnt naast de nieuwe rechterkaart.
  const dossierLines = (statusLines || []).filter(
    (l) => l.label !== "Werkelijke aangifte" && !(zonderAangifte && /aangifte|belasting/i.test(String(l.label))) && !(openPoints != null && l.label === "Dossiercontrole")
      // "Geen aannames" zegt niets: alleen tonen als er wél aannames zijn.
      && !(l.label === "Indicatieve aangifte" && /geen aannames/i.test(String(l.value)))
  );
  const heeftOpenPunten = openPoints != null && openPoints > 0;
  const werkelijkTotal = werkelijkAangifteTotal ?? 0;
  const werkelijkDone = werkelijkAangifteDone ?? 0;
  const werkelijkFrac = werkelijkTotal > 0 ? werkelijkDone / werkelijkTotal : 0;
  const werkelijkDotKleur =
    pct == null ? null : werkelijkTotal === 0 ? "#CBD5E1" : werkelijkFrac === 0 ? "#DC2626" : werkelijkFrac < 0.5 ? "#F59E0B" : werkelijkFrac < 1 ? "#EAB308" : "#059669";
  const werkelijkTekst =
    pct == null ? "nog geen data" : werkelijkTotal === 0 ? "Niet van toepassing" : `${werkelijkDone} van ${werkelijkTotal} afgevinkt`;
  if (compact) {
    // ChatGPT-review punt 2 — Controleren/Instellingen: één rustige regel i.p.v. de volledige statuskop.
    return (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          {/* huishoudboekje-V1R5 — soort dossier naast de titel (wens Boska 2-11) */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1"><h1 className="text-2xl font-bold tracking-tight text-slate-900" style={{ fontFamily: "inherit" }}>{title}</h1>{soortLabel && <span data-testid="soort-label" className="rounded-full bg-teal-100 px-2.5 py-0.5 text-sm font-semibold text-teal-800">{soortLabel}</span>}</div>
          <p className="mt-1 text-sm text-slate-500 flex flex-wrap items-center gap-x-2">
            <span>{subtitle}</span>
            {pct != null && openPoints != null && (
              <>
                <span className="text-slate-300">·</span>
                <span className={`inline-flex items-center gap-1.5 font-semibold ${heeftOpenPunten ? "text-slate-800" : "text-emerald-700"}`}>
                  <span className="rounded-full" style={{ background: heeftOpenPunten ? "#F59E0B" : "#059669", width: 8, height: 8 }} />
                  {heeftOpenPunten ? `${openPoints} open punt${openPoints === 1 ? "" : "en"}` : "Alles afgehandeld"}
                </span>
              </>
            )}
          </p>
        </div>
        {yearControl && <div className="shrink-0">{yearControl}</div>}
      </div>
    );
  }
  return (
    <div className="flex flex-col 2xl:flex-row 2xl:items-start 2xl:justify-between gap-4">
      <div className="2xl:max-w-[17rem] shrink-0">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900" style={{ fontFamily: "inherit" }}>
            {title}
          </h1>
          {soortLabel && <span data-testid="soort-label" className="rounded-full bg-teal-100 px-2.5 py-0.5 text-sm font-semibold text-teal-800">{soortLabel}</span>}
          {verkoopLabel && <button type="button" data-testid="verkoop-label" onClick={onVerkoop || undefined} className="rounded-full border border-lime-300 bg-lime-100 px-2.5 py-0.5 text-sm font-semibold text-lime-900 hover:bg-lime-200">{verkoopLabel}</button>}
        </div>
        {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
        {dossierInfo && <p className="mt-0.5 text-xs text-slate-400">{dossierInfo}</p>}
      </div>

      <div className="flex flex-wrap items-start gap-3 min-w-0 max-w-full 2xl:flex-1">
        {/* v272 — deze statuskaart stond volledig verborgen zolang er geen data was (pct/statusLines
            allebei leeg); op verzoek toont hij nu altijd het standaard-dashboard, met een neutrale
            leeg-status i.p.v. helemaal te verdwijnen. */}
        <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl px-4 py-3 shadow-sm min-w-0 max-w-full 2xl:w-full">
          {pct != null ? (
            yearRing ? (() => {
              // V3R7 — één percentage: het deel van de boekingen dat is nagekeken (zeker ingedeeld + kleine bedragen), zoals Boska
              // op 8-11 vroeg. De tweede ring (gekozen jaar) en "x% gecontroleerd" (telde groepen) zijn weg (mockup V3R7).
              // V59 blijft: nooit 100% zolang er open punten zijn.
              const ruw = boekingenInfo ? boekingenInfo.zeker + boekingenInfo.klein : pct;
              const ringPct = ruw != null && heeftOpenPunten ? Math.min(ruw, 99) : ruw;
              return (
              <div className="flex items-center gap-3 min-w-0">
                <ProgressGauge pct={ringPct ?? 0} size={64} strokeWidth={7} accent={accent} label={`${ringPct ?? 0}%`} />
                <div className="flex flex-col gap-1 min-w-0">
                  <span className="text-xs font-semibold text-slate-800">Dossiercontrole</span>
                  <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-xs max-w-[30rem]">
                    <span className="text-slate-500">Hele dossier ·</span>
                    <span className={`text-sm font-bold ${heeftOpenPunten ? "text-slate-900" : "text-emerald-700"}`}>
                      {heeftOpenPunten ? `${openPoints} open punt${openPoints === 1 ? "" : "en"}` : "Alles afgehandeld"}
                    </span>
                    {heeftOpenPunten && openBreakdown && <span className="text-slate-500">· {openBreakdown}</span>}
                  </div>
                  {/* V3R9 — Boska 23-12: het jaartal viel niet op; nu één vette zin "In 2021 zijn er: 63 open punten". */}
                  <div data-testid="jaar-open" className={`text-sm font-bold ${yearRing.open > 0 ? "text-slate-900" : "text-emerald-700"}`}>
                    {yearRing.open > 0
                      ? `In ${yearRing.jaar} ${yearRing.open === 1 ? "is er: 1 open punt" : `zijn er: ${yearRing.open} open punten`}`
                      : `In ${yearRing.jaar}: alles afgehandeld`}
                  </div>
                  {boekingenInfo && (
                    <span className="text-xs leading-snug text-slate-500 max-w-[30rem]" data-testid="boekingen-pct">
                      {boekingenInfo.open > 0
                        ? <>{ruw}% van de boekingen is nagekeken: {boekingenInfo.zeker}% zeker ingedeeld{boekingenInfo.klein > 0 ? ` + ${boekingenInfo.klein}% kleine bedragen (< € ${boekingenInfo.grens ?? 50})` : ""}. Nog {boekingenInfo.open}% te controleren.</>
                        : <>Alle boekingen zijn nagekeken: {boekingenInfo.zeker}% zeker ingedeeld{boekingenInfo.klein > 0 ? ` + ${boekingenInfo.klein}% kleine bedragen (< € ${boekingenInfo.grens ?? 50})` : ""}.</>}
                    </span>
                  )}
                </div>
              </div>
              );
            })() : (
            <div className="flex items-center gap-2.5">
              <ProgressGauge pct={pct} accent={accent} label={gaugeLabel ?? `${pct}%`} />
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-slate-800">Dossiercontrole <span className="font-normal text-slate-400">· hele dossier</span></span>
                {openPoints != null ? (
                  <>
                    <span className={`text-sm font-bold ${heeftOpenPunten ? "text-slate-900" : "text-emerald-700"}`}>
                      {heeftOpenPunten ? `${openPoints} open punt${openPoints === 1 ? "" : "en"}` : "Alles afgehandeld"}
                    </span>
                    <span className="text-xs text-slate-400">{heeftOpenPunten && openBreakdown ? openBreakdown : `${pct}% verwerkt`}</span>
                  </>
                ) : (
                  <span className="text-xs text-slate-400">{pct >= 100 ? "gegevens compleet" : "gegevens nog niet compleet"}</span>
                )}
              </div>
            </div>
            )
          ) : (
            <div className="flex items-center gap-2.5">
              <ProgressGauge pct={0} accent="#CBD5E1" label="–" />
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-slate-800">Dossiercontrole</span>
                <span className="text-xs text-slate-400">nog geen data</span>
              </div>
            </div>
          )}
          {dossierLines.length > 0 ? (
            <>
              <div className="w-px self-stretch bg-slate-200" />
              <div className="flex flex-col gap-1.5 min-w-0 flex-1">
                {dossierLines.map((line) => (
                  // nieuw-V1R2 — waarde onder het label (Boska 9-11): de kolom wordt smaller, de eerste kolom krijgt de ruimte
                  <div key={line.label} className="flex flex-col gap-0.5 text-xs">
                    <span className="text-slate-500">{line.label}</span>
                    <span className="font-semibold text-slate-800">{metBolletjes(line.value)}</span>
                  </div>
                ))}
                {yearControl && <div className="mt-2 shrink-0 whitespace-nowrap">{isValidElement(yearControl) ? cloneElement(yearControl, { gestapeld: true }) : yearControl}</div>}
              </div>
            </>
          ) : pct != null ? (
            yearControl ? (
              <>
                <div className="w-px self-stretch bg-slate-200" />
                <div className="flex flex-col gap-1.5 min-w-0 flex-1">{isValidElement(yearControl) ? cloneElement(yearControl, { gestapeld: true }) : yearControl}</div>
              </>
            ) : null
          ) : (
            <>
              <div className="w-px self-stretch bg-slate-200" />
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">Voeg een bankbestand toe (links) om te beginnen</span>
                </div>
                {yearControl}
              </div>
            </>
          )}
          {/* V81 — "Werkelijke aangifte" staat als derde kolom in dezelfde kaart (zelfde kleurstelling als de rest),
              blijft inhoudelijk los van de Dossiercontrole: eigen kop, eigen stip. */}
          {/* huishoudboekje-V1R0 — een Huishoudboekje kent geen aangifte */}
          {!zonderAangifte && <div className="w-px self-stretch bg-slate-200" />}
          {!zonderAangifte && <div ref={aangiftesRef} className="relative flex flex-col justify-center gap-1 w-[10rem] shrink-0">
            <button
              type="button"
              onClick={() => (werkelijkItems?.length ? setToonAangiftes((v) => !v) : null)}
              className={`flex flex-col items-start gap-1 text-left ${werkelijkItems?.length ? "cursor-pointer" : "cursor-default"}`}
              title={werkelijkItems?.length ? "Klik om te zien welke aangiftes nog open staan" : undefined}
            >
              <span className="text-xs font-medium text-slate-400 leading-snug">Aangifte buiten deze app<br /><span className="font-normal">{aangifteSoorten}</span></span>
              {/* nieuw-V1R1 — mag teruglopen: op de iPad viel "welke?" buiten de kaart */}
              <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                {werkelijkDotKleur && <span className="rounded-full shrink-0" style={{ background: werkelijkDotKleur, width: 8, height: 8 }} />}
                <span className="text-xs text-slate-500 whitespace-nowrap">{werkelijkTekst}</span>
                {werkelijkItems?.length > 0 && <span className="text-xs text-teal-700 underline">welke?</span>}
              </span>
            </button>
            {toonAangiftes && werkelijkItems?.length > 0 && (
              <div className="absolute right-0 top-full z-40 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
                <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">Aangiftes dit jaar</p>
                <ul className="space-y-1">
                  {[...werkelijkItems].sort((a, b) => Number(a.done) - Number(b.done)).map((it, i) => (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => { setToonAangiftes(false); onOpenAangifteItem?.(it.doel); }}
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-[12.5px] hover:bg-slate-50"
                      >
                        <span className={it.done ? "text-slate-500" : "font-semibold text-slate-900"}>
                          {it.done ? "✓" : "○"} {it.label}
                        </span>
                        <span className={`text-xs ${it.done ? "text-emerald-700" : "text-slate-500"}`}>{it.detail} →</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>}
        </div>
      </div>
    </div>
  );
}
