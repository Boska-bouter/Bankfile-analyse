import { tochTegenhanger } from "../../classification/categories.js";

// V3R4 — controle 22-12 punt 3.3 (besluit Boska 22-12): "Toch privé" / "Toch zakelijk" bij een boeking. Zet de boeking op de
// tegenhanger van de categorie; daarna vraagt de app zoals altijd voor welke boekingen (alleen deze, of alle van de tegenpartij).
export default function TochKnop({ tx, onKies, className = "" }) {
  const t = tochTegenhanger(tx);
  if (!t || !onKies) return null;
  return (
    <button
      type="button"
      onClick={() => onKies(tx, { category: t.category, type: t.type })}
      title={`Wordt ${t.category}`}
      className={`shrink-0 rounded-md border border-teal-600 px-2 py-0.5 text-[11px] font-semibold text-teal-700 hover:bg-teal-50 whitespace-nowrap ${className}`}
    >
      {t.label}
    </button>
  );
}
