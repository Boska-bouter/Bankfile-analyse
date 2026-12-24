// V3R7 — aantal open punten in Aanvullende controles. Eén telling voor de kaart Import & kwaliteit, de badge in het
// menu, de kop Dossiercontrole en de stap Controleren in de stappenbalk (mockup V3R7, akkoord Boska 23-12).
export function telAanvullend(ac) {
  if (!ac) return 0;
  return (ac.dekking?.aantalVerdacht > 0 ? 1 : 0) + (ac.terugkerend?.length || 0) + (ac.kostenIn?.length || 0)
    + (ac.uitgavenAlsOmzet?.length || 0) + (ac.dubbeleBetalingen || []).filter((d) => !d.tip).length + (ac.leaseSignalen?.length || 0)
    + (ac.kiaVragen || []).reduce((n, j) => n + (j.open?.length || 0), 0) + (ac.btwSchuld ? 1 : 0)
    + (ac.activaInclBtw?.length || 0) + (ac.buitenlandVerlegd?.length || 0) + (ac.korVerlegd?.length || 0)
    + (ac.korGrens?.length || 0) + (ac.grooteTeruggaven?.length || 0) + (ac.belastingJaar?.length || 0) + (ac.teruggaafOverb?.length || 0) + (ac.kentekens || []).filter((k) => !k.keuze).length; // zelfde telling als het paneel zelf
}
