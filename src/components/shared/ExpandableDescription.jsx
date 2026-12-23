import { useState } from "react";
import { losKenmerk, toonKenmerk } from "../../utils/kenmerk.js";

// Toont de (korte) omschrijving, met een klik om de volledige bankomschrijving te tonen/verbergen
// — zelfde interactie als in het hoofdoverzicht (GroupView), nu ook in de andere vensters waar een
// transactie-omschrijving voorkomt. Handig om bij twijfel snel te checken of een transactie
// terecht zo is ingedeeld.
export default function ExpandableDescription({ tx, prefix = "", className = "", short }) {
  const [expanded, setExpanded] = useState(false);
  const full = tx.fullDescription || tx.description;
  const kort = short ?? tx.description ?? "";
  // V4R4 — betalingskenmerk altijd zichtbaar (ook ingeklapt), apart van de bankomschrijving.
  const k = losKenmerk(tx);
  const kenmerkRegel = k ? <span className="block font-mono select-all">Betalingskenmerk: {toonKenmerk(k)}</span> : null;
  if (!full) {
    if (!kort) return kenmerkRegel ? <span className={className}>{prefix}{kenmerkRegel}</span> : null;
    return <span className={className}>{prefix}{kort}{kenmerkRegel}</span>;
  }
  if (kenmerkRegel) {
    return (
      <span className={`block ${className}`}>
        <span
          className={`cursor-pointer ${expanded ? "whitespace-normal break-words" : "truncate block"}`}
          onClick={(e) => { e.stopPropagation(); setExpanded((v) => !v); }}
          title="Klik om de volledige bankomschrijving te tonen/verbergen"
        >
          {prefix}{expanded ? full : kort}
        </span>
        {kenmerkRegel}
      </span>
    );
  }
  return (
    <span
      className={`cursor-pointer ${expanded ? "whitespace-normal break-words" : "truncate block"} ${className}`}
      onClick={(e) => { e.stopPropagation(); setExpanded((v) => !v); }}
      title="Klik om de volledige bankomschrijving te tonen/verbergen"
    >
      {prefix}{expanded ? full : kort}
    </span>
  );
}
