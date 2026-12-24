// Uit App.jsx gehaald (opsplitsing). Zelfde berekening, alle invoer komt binnen via `p`.
import { useMemo } from "react";
import { korHeelJaar } from "../tax/korPeriode.js";
import { alBetaaldeBelasting } from "../tax/alBetaald.js";


export function useBelastingTotaalJaar(p) {
  const {
    activeYear, dashboardAangifteIndicatie, dashboardVpbIndicatie, korRegeling, quarterlyBtwData,
    rechtsvorm, classified, bevestigdeControles,
  } = p;
  // V4R7 — Boska 23-12: wat volgens de bank al betaald is over dit jaar (IB, Zvw, btw per kwartaal), zie tax/alBetaald.js.
  const alBetaald = useMemo(() => (activeYear ? alBetaaldeBelasting(classified || [], activeYear, bevestigdeControles) : null), [classified, activeYear, bevestigdeControles]);

  return useMemo(() => {
    if (!activeYear) return null;
    const kor = korHeelJaar(activeYear); // V3R5 — KOR per periode (tax/korPeriode.js)
    const btw = kor ? 0 : [1, 2, 3, 4].reduce((acc, k) => {
      const q = quarterlyBtwData.find((item) => item.kwartaal === k);
      return acc + (q ? q.verschuldigdBtw21 + q.verschuldigdBtw9 - q.voorbelasting + (q.btwPrivegebruikAuto || 0) : 0);
    }, 0);
    let delen = [];
    if (rechtsvorm === "bv") {
      if (!dashboardVpbIndicatie) return null;
      delen.push({ label: "Vpb", bedrag: dashboardVpbIndicatie.belasting || 0 });
    } else {
      if (!dashboardAangifteIndicatie) return null;
      const hk = dashboardAangifteIndicatie.heffingskortingen?.totaal || 0;
      delen.push({ label: "IB (na heffingskorting)", bedrag: Math.max(0, (dashboardAangifteIndicatie.ib?.belasting || 0) - hk) });
      delen.push({ label: "Zvw", bedrag: dashboardAangifteIndicatie.zvw?.bijdrage || 0 });
    }
    const totaal = delen.reduce((a, d) => a + d.bedrag, 0);
    // Al betaald: bij zzp IB + Zvw (Vpb staat niet in de kenmerk-herkenning), bij beide de btw van dit jaar.
    const betaaldJaar = rechtsvorm === "bv" || !alBetaald ? 0 : alBetaald.ib.bedrag + alBetaald.zvw.bedrag;
    const betaaldBtw = kor || !alBetaald ? 0 : alBetaald.ob.totaal;
    return {
      jaar: activeYear, delen, totaal, btw: kor ? null : btw, alBetaald,
      betaaldJaar, nogJaar: Math.round((totaal - betaaldJaar) * 100) / 100,
      betaaldBtw, nogBtw: kor ? null : Math.round((btw - betaaldBtw) * 100) / 100,
    };
  }, [activeYear, korRegeling, quarterlyBtwData, rechtsvorm, dashboardVpbIndicatie, dashboardAangifteIndicatie, alBetaald]);
}
