// V5R2 — iPad, app op het beginscherm (standalone): na het sluiten van het schermtoetsenbord houdt iPadOS soms de
// kleinere schermhoogte vast. De onderbalk (Hulpvraag of feedback / Categorieën) en de zijbalk blijven dan halverwege
// het scherm "hangen" en draaien of naar een ander venster gaan helpt niet; alleen de app afsluiten hielp.
// Bekende WebKit-fout (bugs.webkit.org 254861 en 297779). Herstel: zodra er geen invoerveld meer actief is en het
// scherm lager is dan eerder gemeten bij dezelfde breedte, een eigen onzichtbaar element van schermhoogte even
// verbergen en weer tonen (de iPad rekent de hoogte dan opnieuw uit) en een kleine scroll heen en terug. Geen herladen:
// de app zelf blijft staan zoals hij was.

const MARGE = 8; // px — kleinere verschillen negeren
const MAX_POGINGEN = 3;

// Pure beslisfunctie (getest in tests/v5r2.test.js).
// hoogte = huidige window.innerHeight; hoogsteBijBreedte = hoogste gemeten innerHeight bij deze breedte
// (zonder actief invoerveld); pogingen = aantal herstelpogingen sinds het scherm voor het laatst goed was.
export function moetHerstellen({ hoogte, hoogsteBijBreedte, veldActief, pogingen = 0 }) {
  if (veldActief) return false; // toetsenbord mag dan gewoon ruimte innemen
  if (!(hoogte > 0) || !(hoogsteBijBreedte > 0)) return false;
  if (pogingen >= MAX_POGINGEN) return false; // geen eindeloos knipperen als het niet helpt
  return hoogsteBijBreedte - hoogte > MARGE;
}

function isVeld(el) {
  if (!el || el === document.body) return false;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag !== "INPUT") return false;
  const t = (el.type || "text").toLowerCase();
  return !["button", "submit", "reset", "checkbox", "radio", "range", "color", "file", "image", "hidden"].includes(t);
}

function isStandalone() {
  try {
    return window.navigator.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
  } catch {
    return false;
  }
}

// Volle schermhoogte in deze stand, alleen als de app de hele schermbreedte vult (niet in Split View of Stage Manager).
// Nodig als de app al met de te lage hoogte start of naar een andere stand is gedraaid: dan is er nog geen goede meting.
function schermHoogteVolBreed() {
  const s = window.screen;
  if (!s || !s.width || !s.height) return 0;
  const lang = Math.max(s.width, s.height);
  const kort = Math.min(s.width, s.height);
  const liggend = window.innerWidth > kort + 2;
  if (Math.abs(window.innerWidth - (liggend ? lang : kort)) > 2) return 0;
  return liggend ? kort : lang;
}

export function installeerSchermHerstel() {
  if (typeof window === "undefined" || !isStandalone()) return;
  const hoogste = new Map(); // innerWidth → hoogste innerHeight
  let timers = [];
  let pogingen = 0;

  const meet = () => {
    if (isVeld(document.activeElement)) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const max = hoogste.get(w) || 0;
    if (h > max) hoogste.set(w, h);
    if (h >= Math.max(max, schermHoogteVolBreed()) - MARGE) pogingen = 0; // scherm is weer goed
  };

  // Eigen, onzichtbaar element van schermhoogte: dat wordt even verborgen en weer getoond. De app zelf (#root) wordt
  // niet aangeraakt, dus open vensters, zoektermen, half ingevulde velden en scrollposities blijven zoals ze waren.
  let flip = null;
  const herstel = () => {
    if (!flip) {
      flip = document.createElement("div");
      flip.setAttribute("aria-hidden", "true");
      flip.style.cssText = "position:fixed;left:0;top:0;width:1px;height:100vh;visibility:hidden;pointer-events:none;";
      document.body.appendChild(flip);
    }
    const x = window.scrollX;
    const y = window.scrollY;
    flip.style.display = "none";
    void document.body.offsetHeight; // opbouw afdwingen
    flip.style.display = "block";
    void document.body.offsetHeight;
    // kleine scroll heen en (een beeld later) terug; bovenaan de pagina omlaag, anders omhoog
    window.scrollTo(x, y > 0 ? y - 1 : y + 1);
    requestAnimationFrame(() => window.scrollTo(x, y));
  };

  const controleer = () => {
    const w = window.innerWidth;
    if (moetHerstellen({
      hoogte: window.innerHeight,
      hoogsteBijBreedte: Math.max(hoogste.get(w) || 0, schermHoogteVolBreed()),
      veldActief: isVeld(document.activeElement),
      pogingen,
    })) {
      pogingen += 1;
      herstel();
    }
    meet();
  };

  const plan = () => {
    timers.forEach(clearTimeout);
    // toetsenbord schuift weg in ca. 0,25 s; daarna nog eens voor de zekerheid
    timers = [400, 1200].map((ms) => setTimeout(controleer, ms));
  };

  meet();
  document.addEventListener("focusin", (e) => { if (isVeld(e.target)) pogingen = 0; }, true);
  document.addEventListener("focusout", (e) => { if (isVeld(e.target)) { pogingen = 0; plan(); } }, true);
  window.addEventListener("resize", () => { meet(); plan(); });
  window.addEventListener("orientationchange", plan);
  window.addEventListener("pageshow", plan);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") plan(); });
  if (window.visualViewport) window.visualViewport.addEventListener("resize", plan);
  // Ook bij de eerste tik na het hangen (bijv. als het toetsenbord met de knop is weggehaald zonder focusout).
  // Pas na de tik zelf (en na een eventuele veegbeweging), zodat de tik niet op een verschoven knop terechtkomt.
  let tikTimer = null;
  document.addEventListener("touchend", () => {
    clearTimeout(tikTimer);
    tikTimer = setTimeout(() => { if (!isVeld(document.activeElement)) controleer(); }, 600);
  }, { passive: true });
}
