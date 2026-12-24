// V4R8 — onderhoud (Boska 23-12): Eenvoudig: basisvragen en de eenvoudige weergave. Letterlijk uit App.jsx gehaald; alle waarden komen als props binnen.
import BasisvragenEenvoudig from "../../components/eenvoudig/BasisvragenEenvoudig.jsx";
import { werkruimteSoorten, WERKRUIMTE_CATEGORIEEN, werkruimteUitWizard } from "../../tax/werkruimte.js";
import { autoJaren, leaseWaarschuwingen } from "../../tax/eenvoudigLease.js";
import { MOBIEL_CATS, MOBIEL_LABEL, NIET_IN_EENVOUDIG, BASISVRAGEN_EENVOUDIG_KEYS } from "../constanten.js";
import { PRIVE_EENVOUDIG } from "../../modus/prive/eenvoudig.js";
import PriveUitkomstEenvoudig from "../../components/prive/PriveUitkomstEenvoudig.jsx";
import { uitloggen } from "../../dossier/useRol.js";
import YearDropdown from "../../components/dashboard/YearDropdown.jsx";
import EenvoudigeApp from "../../components/eenvoudig/EenvoudigeApp.jsx";

export default function EenvoudigDeel({ abonnement, accountTypeByFile, activeYear, autoExactIngevuld, autoStatus, basisEenvoudigOpen, basisvragenNietGestart, categoryZakelijkPercentage, changesSinceExport, classified, clearAllData, eenvoudigActief, eenvoudigAntwoordenLijst, eenvoudigGezien, eenvoudigLease, eigenKandidaten, eigenNamen, fiscaalVoorJaar, gesplitst, ingelogdAls, jaarKeuzelijsten, keuzeSleutel, korPeriode, korRegeling, lastExportAt, leaseDetails, leaseGroepenEenv, magUitgebreid, mobielOpenJarenVan, modus, naarAbonnementen, naarUitgebreidVanuitEenvoudig, openBasisvragen, overigeDelen, parsedFiles, priveEigenRekeningen, priveOverzicht, priveRekeningGeladen, priveYearsCount, rechtsvorm, requestPercentageScope, reviewedOverigKeys, reviewedPersonKeys, rijAntwoord, rolStatus, setActiveTab, setActiveYear, setBasisEenvoudigOpen, setCategoryZakelijkPercentage, setCounterpartyOverride, setEenvoudigGezien, setEenvoudigUitlegOpen, setEigenKandidatenOpen, setEigenNamen, setKorRegelingWithUndo, setManualWizardOpen, setOpenVragenWizard, setRechtsvormWithUndo, setRekeningKeuzeOpSleutel, setShowAangifteMeerdereJaren, setShowAangifteYearPicker, setShowInkomenPerMaand, setWerkruimteStatusState, snapshotBeforeAction, splitsRekening, startAanvraagUitgebreid, startBankbestandToevoegen, startKlantSamenvatting, startLoadProject, startOpslaan, uitlegVerzoek, werkruimteStatus, wijzigAntwoord, wisAntwoord, yearPeriod, yearlyProgress, yearlySummaries, years, zakelijkYearsCount, zetEenvoudigLease, zetKorPeriodeWithUndo, zetRekeningPercentageVoorJaren }) {
  return (
    <>
    {basisEenvoudigOpen && eenvoudigActief && (
      <BasisvragenEenvoudig
        jaar={activeYear} eigenNamen={eigenNamen} setEigenNamen={(v) => { snapshotBeforeAction("Eigen naam ingevuld"); setEigenNamen(v); }}
        rechtsvorm={rechtsvorm} setRechtsvorm={setRechtsvormWithUndo} korRegeling={korRegeling} setKorRegeling={setKorRegelingWithUndo} korPeriode={korPeriode} setKorPeriode={zetKorPeriodeWithUndo} jaren={years}
        jaarKeuzes={activeYear ? jaarKeuzelijsten({ title: `Persoonlijke keuzes ${activeYear}`, tone: "neutral" }) : null}
        onOpenVragen={() => { setBasisEenvoudigOpen(false); setManualWizardOpen(true); }}
        werkruimte={activeYear ? (() => {
          // beide-V9R8 — werkplek ook in Eenvoudig aan te passen (wens Boska 28-10); zelfde vertaling als de wizard (werkruimteUitWizard).
          const s = werkruimteSoorten(werkruimteStatus, String(activeYear));
          const waarde = s.zakelijk === "bedrijfsruimte" ? (s.prive === "zelfstandig" ? "pand_zelfstandig" : "pand") : s.zakelijk === "prive" ? "geen" : s.zakelijk || "";
          const open = years.map(String).filter((y) => { const x = werkruimteSoorten(werkruimteStatus, y); return !x.zakelijk && !x.prive; });
          // beide-V10R3 — percentage van de woning (wens Boska 28-10): per rekening op alle huisvestingscategorieën. Bij alleen
          // een zelfstandige werkruimte ook voor woonlasten vanaf de zakelijke rekening; naast een bedrijfspand alleen privé.
          const reks = waarde === "zelfstandig" ? ["prive", "zakelijk"] : waarde === "pand_zelfstandig" ? ["prive"] : [];
          const y0 = String(activeYear);
          const pctWaarde = WERKRUIMTE_CATEGORIEEN.map((c) => categoryZakelijkPercentage?.[c]?.[`${y0}:prive`] ?? categoryZakelijkPercentage?.[c]?.[y0]).find((v) => v != null) ?? null;
          const pct = reks.length === 0 ? null : {
            waarde: pctWaarde,
            onZet: (n) => requestPercentageScope({
              category: "deel van de woning (huur, energie-water, gemeentelijke kosten)", percentage: n, activeYear,
              apply: (jaren) => { snapshotBeforeAction("Deel van de woning zakelijk aangepast (Eenvoudig)"); zetRekeningPercentageVoorJaren(WERKRUIMTE_CATEGORIEEN, reks, jaren, n); },
            }),
          };
          return {
            pct, waarde, open: open.filter((y) => y !== String(activeYear)),
            onKies: (k) => {
              const std = werkruimteUitWizard({ pand: k.startsWith("pand"), woning: k === "pand_zelfstandig" ? "zelfstandig" : k === "zelfstandig" || k === "niet_zelfstandig" ? k : null });
              snapshotBeforeAction("Werkplek aangepast (Eenvoudig)");
              setWerkruimteStatusState((prev) => { const next = { ...prev }; for (const y of new Set([String(activeYear), ...open])) next[y] = { ...std }; return next; });
            },
          };
        })() : null}
        lease={(() => {
          const jaren = autoJaren(leaseGroepenEenv, autoStatus);
          const ditJaar = activeYear && jaren.includes(String(activeYear));
          const open = jaren.filter((j) => eenvoudigLease?.prive500?.[j] == null);
          const p500 = autoExactIngevuld || (!ditJaar && !open.length) ? null : {
            jaren: ditJaar ? null : open,
            waarde: ditJaar ? eenvoudigLease?.prive500?.[String(activeYear)] ?? null : null,
            onKies: (v) => { for (const j of new Set([...(ditJaar ? [String(activeYear)] : []), ...open])) zetEenvoudigLease("prive500", j, v); },
          };
          if (p500) p500.auto = { catalogus: eenvoudigLease?.auto?.catalogus ?? "", sinds: eenvoudigLease?.auto?.sinds ?? "", onZet: (veld, v) => zetEenvoudigLease("auto", veld, v) };
          // beide-V10R5 — rente financiële lease voor dit jaar (Eenvoudig kent het contract niet).
          const y0 = String(activeYear);
          const rente = !autoExactIngevuld && activeYear && leaseGroepenEenv.some((g) => g.category === "Lease (financieel)" && g.jaren.includes(y0))
            ? { waarde: eenvoudigLease?.rente?.[y0] ?? "", onZet: (v) => zetEenvoudigLease("rente", y0, v) } : null;
          return { soorten: leaseGroepenEenv.map((g) => ({ key: g.key, name: g.name, soort: g.soort, herkend: g.herkend, onSoort: (v) => zetEenvoudigLease("soort", g.key, v) })), prive500: p500, rente };
        })()}
        mobiel={activeYear ? MOBIEL_CATS.map((cat) => {
          // beide-V9R5 — ook tonen als alleen ándere jaren nog open staan (anders opende "Nu beantwoorden" een scherm zonder de vraag).
          const ditJaar = classified.some((tx) => !tx.isMirror && tx.year === activeYear && tx.category === cat);
          const open = mobielOpenJarenVan(cat);
          if (!ditJaar && open.length === 0) return null;
          return {
            cat, label: ditJaar ? MOBIEL_LABEL[cat] : `${MOBIEL_LABEL[cat]} (${open.join(", ")})`,
            waarde: ditJaar ? categoryZakelijkPercentage?.[cat]?.[activeYear] ?? null : null,
            onKies: (v) => { for (const y of new Set([...(ditJaar ? [activeYear] : []), ...open])) setCategoryZakelijkPercentage(cat, y, v); },
          };
        }).filter(Boolean) : []}
        onUitgebreid={magUitgebreid ? () => naarUitgebreidVanuitEenvoudig(() => { setBasisEenvoudigOpen(false); setActiveTab("instellingen"); }) : null}
        onClose={() => setBasisEenvoudigOpen(false)}
      />
    )}
    {eenvoudigActief && (
      <EenvoudigeApp
        klantNaam={eigenNamen?.ondernemer} jaar={activeYear} jaren={years} onJaar={setActiveYear}
        bestanden={parsedFiles.map((f) => ({ naam: f.fileName, type: accountTypeByFile[f.fileName] }))}
        classified={classified} reviewedOverigKeys={reviewedOverigKeys} reviewedPersonKeys={reviewedPersonKeys}
        onAntwoord={(naam, bedrag, patch) => setCounterpartyOverride(naam, bedrag, patch)}
        onRekeningAntwoord={(tx, soort, patch) => setRekeningKeuzeOpSleutel(keuzeSleutel(tx), soort, patch, tx.counterparty || tx.description, tx.amount)}
        gesplitst={gesplitst} onSplitsVraag={(tx, aan = true) => splitsRekening({ voorbeeldTx: tx, name: tx.counterparty || tx.description, amount: tx.amount }, aan)}
        onBestandToevoegen={startBankbestandToevoegen} onBasisvragen={() => (modus.wizard ? setManualWizardOpen(true) : setBasisEenvoudigOpen(true))}
        onAangifte={magUitgebreid ? () => { setShowAangifteMeerdereJaren(false); setShowAangifteYearPicker(true); } : null} onSamenvatting={activeYear ? startKlantSamenvatting : null}
        onMaandoverzicht={magUitgebreid && activeYear && !priveOverzicht ? () => setShowInkomenPerMaand(true) : null}
        teksten={modus.berekening === "prive" ? PRIVE_EENVOUDIG : null}
        extraGegevens={modus.berekening === "prive" ? priveEigenRekeningen : null}
        uitkomst={priveOverzicht ? ({ bruikbaar, naarNakijken }) => <PriveUitkomstEenvoudig overzicht={priveOverzicht} jaar={activeYear} jaren={years} onSelectYear={setActiveYear} bruikbaar={bruikbaar} onNakijken={naarNakijken} onVragen={() => setManualWizardOpen(true)} onUitgebreid={magUitgebreid ? naarUitgebreidVanuitEenvoudig : null} /> : null}
        opgeslagen={changesSinceExport === 0 && !!lastExportAt}
        onDossierLaden={startLoadProject} onNieuwDossier={clearAllData}
        waarschuwingen={activeYear ? leaseWaarschuwingen(leaseGroepenEenv.filter((g) => !(leaseDetails?.[g.key] && !leaseDetails[g.key].onbekend) && !(autoExactIngevuld && g.soort === "auto")), autoExactIngevuld ? {} : autoStatus, activeYear, eenvoudigLease) : []}
        openVragen={[...(eigenKandidaten.length ? [{ key: "eigenKandidaten", label: `Mogelijke eigen rekeningen (${eigenKandidaten.length})` }] : []), ...(basisvragenNietGestart ? [] : openBasisvragen.filter((v) => !NIET_IN_EENVOUDIG.includes(v.key)))]}
        onOpenVragen={() => (eigenKandidaten.length ? setEigenKandidatenOpen(true) : modus.wizard ? setManualWizardOpen(true) : openBasisvragen.some((v) => !BASISVRAGEN_EENVOUDIG_KEYS.includes(v.key) && !NIET_IN_EENVOUDIG.includes(v.key)) ? setOpenVragenWizard(true) : setBasisEenvoudigOpen(true))}
        antwoordenLijst={eenvoudigAntwoordenLijst} onWijzigAntwoord={wijzigAntwoord} onWisAntwoord={wisAntwoord} onRijAntwoord={rijAntwoord}
        toegangInfo={{ email: ingelogdAls, status: rolStatus }} onUitloggen={uitloggen} abonnement={ingelogdAls || import.meta.env?.DEV ? abonnement : null} onAbonnementen={ingelogdAls ? naarAbonnementen : null} onUitlegZichtbaar={setEenvoudigUitlegOpen} uitlegVerzoek={uitlegVerzoek}
        onToegangAanvragen={startAanvraagUitgebreid}
        jaarKeuze={<YearDropdown yearPeriod={yearPeriod} years={years} activeYear={activeYear} onSelectYear={setActiveYear} yearlyProgress={yearlyProgress} zakelijkYears={zakelijkYearsCount} priveYears={priveYearsCount} showBreakdown={priveRekeningGeladen} />}
        onOpslaan={startOpslaan} onUitgebreid={magUitgebreid ? naarUitgebreidVanuitEenvoudig : null}
        gezien={activeYear ? eenvoudigGezien[activeYear] || null : null} onGezien={() => setEenvoudigGezien((p) => { const n = { ...p }; delete n[activeYear]; return n; })}
        overigeDelen={overigeDelen}
        fiscaal={activeYear ? fiscaalVoorJaar(activeYear) : null} jaarSummary={activeYear ? yearlySummaries[activeYear] : null} isBV={rechtsvorm === "bv"}
      />
    )}
    </>
  );
}
