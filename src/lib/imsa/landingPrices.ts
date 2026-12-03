// The prices shown on the landing page. They are not written in the code: they come from the booking service's public config
// (GET /web/imsa/config), which gives money in kobo (minor NGN units). Here they are turned into naira (divide by 100).

export interface LandingPrices {
  /** The virtual counselling fee, in naira. */
  virtualNgn: number;
  /** The full treatment package (the default package's total), in naira. */
  packageNgn: number;
  /** The default package's procedure lines, in naira. */
  items: { name: string; ngn: number }[];
  /** True when other age bands have their own package price, so the featured price can vary. */
  hasAgeBands: boolean;
}

interface ConfigShape {
  virtualFeeMinor?: unknown;
  fullPackageFeeMinor?: unknown;
  packageItems?: { name?: unknown; priceMinor?: unknown }[];
  packages?: unknown[];
}

const isMinor = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;

/** The landing page prices from the public config's data, or null when it does not carry usable prices. */
export function landingPricesFrom(c: ConfigShape | null | undefined): LandingPrices | null {
  if (!c || !isMinor(c.virtualFeeMinor) || !isMinor(c.fullPackageFeeMinor)) return null;
  const items = (c.packageItems ?? [])
    .filter((i): i is { name: string; priceMinor: number } => typeof i?.name === "string" && isMinor(i.priceMinor))
    .map((i) => ({ name: i.name, ngn: i.priceMinor / 100 }));
  return {
    virtualNgn: c.virtualFeeMinor / 100,
    packageNgn: c.fullPackageFeeMinor / 100,
    items,
    hasAgeBands: Array.isArray(c.packages) && c.packages.length > 1,
  };
}
