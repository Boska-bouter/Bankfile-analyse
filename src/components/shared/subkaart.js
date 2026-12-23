import { createContext, useContext } from "react";

// V4R4 — Boska 23-12: "als ik controle open alle onderliggende kaarten openen (dat wil ik niet)". Binnen een uitgeklapte
// kaart (SectionCardGrid) staan de panelen dicht tot je er zelf een opent; een gerichte sprong ("Ga", een link) opent het
// paneel wel (useOpenOnJump). Buiten een kaart blijft het oude gedrag (open als er punten zijn).
export const SubkaartDicht = createContext(false);
export const useSubkaartDicht = () => useContext(SubkaartDicht);
