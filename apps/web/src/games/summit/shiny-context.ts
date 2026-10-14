import { createContext, useContext } from 'react';

/** Team slot drawn shiny today (cosmetic shiny day), or null. */
export const ShinySlotContext = createContext<number | null>(null);

export function useShinySlot(): number | null {
  return useContext(ShinySlotContext);
}
