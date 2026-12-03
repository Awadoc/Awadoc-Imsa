"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { LandingPrices } from "@/lib/imsa/landingPrices";

const PricesContext = createContext<LandingPrices | null>(null);

/** Hands the landing page prices (read on the server from the booking config) to every component below it. null = they could not be read. */
export function PricesProvider({ prices, children }: { prices: LandingPrices | null; children: ReactNode }) {
  return <PricesContext.Provider value={prices}>{children}</PricesContext.Provider>;
}

export const useLandingPrices = () => useContext(PricesContext);
