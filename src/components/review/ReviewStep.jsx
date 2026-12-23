import { useState, useMemo, useRef } from "react";
import { CATEGORY_ORDER, sortNl, displayCategory, storedCategoryForChoice, soortenVoor, getCategorieProfiel, keuzeLabel } from "../../classification/categories.js";

// V76 — privé-categorieën samengevoegd in de keuzelijst (zie displayCategory in categories.js).
import { eur } from "../../utils/amounts.js";
import SearchInput from "../shared/SearchInput.jsx";
import ExpandableDescription from "../shared/ExpandableDescription.jsx";
import BoekingenLijst from "../shared/BoekingenLijst.jsx";
import CategorieSelect from "../shared/CategorieSelect.jsx";
import RekeningLabels from "../shared/RekeningLabels.jsx";
import { vergelijkbareItems } from "../../review/vergelijkbaar.js";
import { vraagBevestiging } from "../shared/bevestig.jsx"; // V3R6

function ReviewRow({ item, defaultCategory, onMark, onConfirm, confirmButtonClass, onSplits, klaar = false }) {
  const [category, setCategory] = useState(item.category || defaultCategory);
  const [type, setType] = useState(item.type || "Prive");

  const apply = (nextCategory, nextType) => {
    setCategory(nextCategory);
    setType(nextType);
    onMark(item, nextCategory, nextType);
  };
  const isDefault = category === defaultCategory && type === (item.type || "Prive");

  return (
    <div className={`flex flex-wrap items-center gap-2 p-3 ${klaar ? "bg-emerald-50/60" : ""}`}>
      <div className="flex-1 min-w-[10rem]">
        <p className="text-sm font-medium truncate">
          {klaar && <span className="mr-1 inline-block rounded-md bg-emerald-100 px-1.5 py-0.5 text-xs font-semibold text-emerald-800 align-middle">✓ Gecontroleerd</span>}
          {item.name}{" "}
          <span className={`ml-1 inline-block rounded-md px-1.5 py-0.5 text-xs font-semibold align-middle ${item.amount >= 0 ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
            {item.amount >= 0 ? "ontvangen" : "betaald"}
          </span>
        </p>
        <p className="text-xs text-slate-400">{item.count}x · totaal {eur(item.total)} <RekeningLabels rekeningen={item.rekeningen} />
          {/* beide-V11R3 — van beide rekeningen betaald: per rekening apart indelen (wens Boska 30-10) */}
          {onSplits && !item.rekeningSoort && item.beideRekeningen && (
            <button type="button" onClick={() => onSplits(item, true)} className="ml-2 text-xs font-medium text-sky-700 underline hover:text-sky-900">Splitsen per rekening</button>
          )}
          {onSplits && item.rekeningSoort && (
            <button type="button" onClick={async () => { if (await vraagBevestiging({ titel: `${item.name}: weer samenvoegen?`, tekst: "De keuzes per rekening vervallen; daarna geldt één keuze voor beide rekeningen.", bevestig: "Samenvoegen" })) onSplits(item, false); }} className="ml-2 text-xs text-slate-500 underline hover:text-slate-700">Samenvoegen</button>
          )}
        </p>
        {item.description && <ExpandableDescription tx={item} prefix="Omschrijving bank: " className="text-xs text-slate-400" />}
        <BoekingenLijst txs={item.txs} className="mt-1" />
      </div>
      {/* release30V6 — één gegroepeerde keuzelijst (groep → soort) i.p.v. eerst groep, dan soort */}
      <CategorieSelect value={category} rekening={item.rekeningSoort || null} onChange={(c) => apply(c, type)} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs max-w-[16rem]" />
      {/* beide-V3R0 — in een privédossier is alles privé: geen keuze zakelijk/privé */}
      {!getCategorieProfiel() && <select value={type} onChange={(e) => apply(category, e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs">
        <option value="Prive">Privé</option>
        <option value="Zakelijk">Zakelijk</option>
      </select>}
      <button
        onClick={() => onConfirm(item)}
        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${isDefault ? confirmButtonClass : "border-slate-200 text-slate-400 hover:bg-slate-50"}`}
      >
        Categorie klopt
      </button>
    </div>
  );
}

// title/accentClasses/defaultCategory laten dit component hergebruiken voor zowel "Overboekingen
// aan personen" als "Overig opruimen" — zelfde werkstroom, andere brontabel en kleuraccent.
//
// v226: `items` (nog te bevestigen) en `allItems` (dossierbreed, inclusief al bevestigde
// tegenpartijen) komen nu apart binnen. Vóór deze wijziging viel de lijst, zodra alles bevestigd
// was, terug op `allItems` en toonde die ONVOORWAARDELIJK — dus precies de tegenpartijen die net
// met "Klopt zo" bevestigd waren, bleven met een even actieve "Klopt zo"-knop in beeld staan. Dat
// was zo bedoeld (verder kunnen aanpassen blijft mogelijk), maar zag er voor de gebruiker uit alsof
// de bevestiging niet had gewerkt: "ik heb 'm als klopt zo aangegeven, dus hoeft hij niet meer in
// het overzicht te staan". Nu toont de lijst standaard ALLEEN de nog te bevestigen tegenpartijen
// (dus leeg zodra alles bevestigd is) — bevestigde tegenpartijen zijn alleen nog zichtbaar via de
// expliciete "Toon ook bevestigde tegenpartijen"-schakelaar hieronder.
export default function ReviewStep({ items, allItems, allDone, search, onSearch, onMark, onConfirm, defaultCategory, confirmButtonClass, explanation, bulkAction, onSplits }) {
  const [showAll, setShowAll] = useState(false);
  // beide-V15R5 — na een keuze: andere (nog open) tegenpartijen die erop lijken, in één keer mee laten zetten (wens Boska 5-11).
  const [voorstel, setVoorstel] = useState(null);
  // nieuw-V5R3 — een tegenpartij die je net hebt ingedeeld of bevestigd, blijft op zijn plek staan met
  // "✓ Gecontroleerd" tot je het venster sluit (Boska 15-11: regels verdwenen meteen en de lijst schoof op).
  const gezien = useRef([]);
  const bron = useMemo(() => {
    if (showAll) return allItems;
    const keys = new Set(gezien.current);
    gezien.current = [...gezien.current, ...items.map((i) => i.key).filter((k) => !keys.has(k))];
    const open = new Map(items.map((i) => [i.key, i]));
    const alle = new Map((allItems || []).map((i) => [i.key, i]));
    return gezien.current.map((k) => open.get(k) || (alle.has(k) ? { ...alle.get(k), klaar: true } : null)).filter(Boolean);
  }, [showAll, items, allItems]);
  const markMetVoorstel = (item, category, type) => {
    onMark(item, category, type);
    const andere = vergelijkbareItems(item, items).filter((i) => i.category !== category || (i.type || "Prive") !== type);
    setVoorstel(andere.length ? { naam: item.name, category, type, items: andere } : null);
  };
  const voorstelToepassen = () => {
    for (const i of voorstel.items) onMark(i, voorstel.category, voorstel.type);
    setVoorstel(null);
  };
  const filtered = useMemo(() => {
    if (!search.trim()) return bron;
    const q = search.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return bron.filter((i) => i.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(q) || (i.description && i.description.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(q)));
  }, [bron, search]);
  const aantalBevestigd = (allItems?.length || 0) - items.length;
  const aantalNetKlaar = bron.filter((i) => i.klaar).length;
  // huishoudboekje-V6R6 — hoeveel van de open boekingen zitten bij de 20 tegenpartijen bovenaan? (lijst staat op aantal, zie reviewSummaries.js)
  const top = useMemo(() => {
    if (search.trim() || items.length <= 20) return null;
    const alle = items.reduce((a, i) => a + (i.count || 0), 0);
    const twintig = items.slice(0, 20).reduce((a, i) => a + (i.count || 0), 0);
    return alle > 0 ? { twintig, alle, pct: Math.round((100 * twintig) / alle) } : null;
  }, [items, search]);

  return (
    <div className="p-5">
      <p className="text-xs text-slate-500 mb-3 max-w-2xl">{explanation}</p>
      {allDone && !showAll && aantalNetKlaar === 0 && (
        <p className="mb-3 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
          Alles gecontroleerd — niets meer openstaand.
          {aantalBevestigd > 0 && (
            <> <button onClick={() => setShowAll(true)} className="underline font-medium hover:text-emerald-900">Toon alle {aantalBevestigd} bevestigde tegenpartijen</button> als je alsnog iets wilt aanpassen.</>
          )}
        </p>
      )}
      {!showAll && aantalNetKlaar > 0 && (
        <p className="mb-3 text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
          {aantalNetKlaar} {aantalNetKlaar === 1 ? "tegenpartij" : "tegenpartijen"} net gecontroleerd. Ze blijven hier staan tot je dit onderdeel sluit; je kunt ze nog aanpassen.{allDone ? " Verder staat er niets meer open." : ""}
        </p>
      )}
      {!allDone && !showAll && aantalBevestigd - aantalNetKlaar > 0 && (
        <p className="mb-3 text-xs text-slate-400">
          {aantalBevestigd - aantalNetKlaar} tegenpartij(en) eerder al gecontroleerd (niet getoond).{" "}
          <button onClick={() => setShowAll(true)} className="underline hover:text-slate-600">Toon ook bevestigde tegenpartijen</button>.
        </p>
      )}
      {showAll && (
        <p className="mb-3 text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
          Je ziet nu ook de al bevestigde tegenpartijen — die passen bij een wijziging net zo goed direct alle transacties aan.
          {" "}<button onClick={() => setShowAll(false)} className="underline font-medium hover:text-slate-700">Verberg bevestigde tegenpartijen weer</button>.
        </p>
      )}
      {top && !showAll && (
        <p className="mb-3 text-xs text-sky-800 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2">
          De bovenste 20 tegenpartijen zijn samen {top.twintig} van de {top.alle} boekingen ({top.pct}%). Begin daar: één keuze geldt voor alle boekingen van die tegenpartij.
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <SearchInput value={search} onChange={onSearch} placeholder="Zoeken op naam of bankomschrijving…" className="w-72" />
        {!allDone && (Array.isArray(bulkAction) ? bulkAction : bulkAction ? [bulkAction] : []).map((ba) => (
          <button
            key={ba.label}
            onClick={async () => {
              if (await vraagBevestiging({ titel: ba.label, tekst: ba.confirmText || "Weet je het zeker?", bevestig: ba.label })) ba.onApply();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-700 px-3 py-1.5 text-xs font-medium hover:bg-amber-100"
          >
            {ba.label}
          </button>
        ))}
      </div>
      {voorstel && (
        <div className="mb-3 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs text-sky-900" role="status">
          <p>
            <strong>{voorstel.items.length}</strong> {voorstel.items.length === 1 ? "tegenpartij lijkt" : "tegenpartijen lijken"} op <strong>{voorstel.naam}</strong>:{" "}
            {voorstel.items.slice(0, 5).map((i) => i.name).join(", ")}{voorstel.items.length > 5 ? ` en nog ${voorstel.items.length - 5}` : ""}.
            {" "}Ook op <strong>{keuzeLabel(voorstel.category)}</strong>{getCategorieProfiel() ? "" : ` (${voorstel.type === "Zakelijk" ? "zakelijk" : "privé"})`} zetten?
          </p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={voorstelToepassen} className="rounded-lg bg-sky-700 px-3 py-1.5 font-semibold text-white hover:bg-sky-800">
              Ja, {voorstel.items.length === 1 ? "die ook" : `alle ${voorstel.items.length}`}
            </button>
            <button type="button" onClick={() => setVoorstel(null)} className="rounded-lg border border-sky-300 px-3 py-1.5 hover:bg-sky-100">Nee</button>
          </div>
        </div>
      )}
      <div className="max-h-[32rem] overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-lg">
        {filtered.map((item) => (
          <ReviewRow key={item.key} item={item} klaar={!!item.klaar} defaultCategory={defaultCategory} onMark={markMetVoorstel} onConfirm={onConfirm} confirmButtonClass={confirmButtonClass} onSplits={onSplits} />
        ))}
        {filtered.length === 0 && !(allDone && !showAll && !search.trim()) && (
          <p className="p-4 text-sm text-slate-400 text-center">
            {search.trim() ? `Geen tegenpartijen gevonden voor "${search}"` : "Niets (meer) te tonen."}
          </p>
        )}
      </div>
    </div>
  );
}
