// The prices shown on the site. None of them are written in the code: they come from the booking service's public config (GET /web/imsa/config), which gives
// money in kobo (minor NGN units). Here they are turned into naira (divide by 100).
//
// How the service prices a package: the procedure lines of the package that matches the female partner's age, plus the chosen egg source and, if chosen,
// the age package's medication price, all per cycle; that is multiplied by the number of cycles, and the cycle's discount (basis points) comes off the whole
// subtotal. The package lines do not include IVF: it is inside the egg source's price.

export interface PriceLine {
  name: string;
  ngn: number;
}

/** One package of the catalogue: the default one, or one for an age range. */
export interface PackageBand {
  id: string;
  name: string;
  /** "18 to 25", "26 and over", or "Any other age" for the default. */
  label: string;
  minAge: number | null;
  maxAge: number | null;
  isDefault: boolean;
  items: PriceLine[];
  /** The sum of the procedure lines, per cycle, in naira. */
  baseNgn: number;
  /** The medication price for this package, or null when it is not offered. */
  medicationNgn: number | null;
}

export interface EggOption {
  id: string;
  name: string;
  ngn: number;
}

export interface CycleRule {
  cycles: number;
  discountBps: number;
}

export interface LandingPrices {
  /** The virtual counselling fee, in naira. */
  virtualNgn: number;
  /** What the treatment package costs per cycle with the first (own eggs) egg option: the default package plus that egg price. */
  packageNgn: number;
  /** The lines that make up `packageNgn`. */
  items: PriceLine[];
  /** True when other age packages have their own price, so the featured price can vary. */
  hasAgeBands: boolean;
  bands: PackageBand[];
  defaultBandId: string;
  /** Empty when the service has no egg choices (the older, simpler pricing). */
  eggs: EggOption[];
  cycles: CycleRule[];
  pricingRevision: number | null;
  /** True when treatment packages can be booked now (enabled, ready and packageEnabled). Prices are shown either way, as a preview. */
  bookable: boolean;
}

interface RawItem {
  id?: unknown;
  name?: unknown;
  priceMinor?: unknown;
}
interface RawPackage {
  id?: unknown;
  name?: unknown;
  minAge?: unknown;
  maxAge?: unknown;
  medicationPriceMinor?: unknown;
  items?: RawItem[];
  totalMinor?: unknown;
}
interface ConfigShape {
  enabled?: unknown;
  ready?: unknown;
  packageEnabled?: unknown;
  virtualFeeMinor?: unknown;
  fullPackageFeeMinor?: unknown;
  packageItems?: RawItem[];
  packages?: RawPackage[];
  defaultPackageId?: unknown;
  eggOptions?: { id?: unknown; name?: unknown; priceMinor?: unknown }[];
  cycleDiscounts?: { cycles?: unknown; discountBps?: unknown }[];
  pricingRevision?: unknown;
}

const isMinor = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n >= 0;
const naira = (minor: number) => minor / 100;

function lines(items: RawItem[] | undefined): PriceLine[] {
  return (items ?? []).filter((i): i is { name: string; priceMinor: number } => typeof i?.name === "string" && isMinor(i.priceMinor)).map((i) => ({ name: i.name, ngn: naira(i.priceMinor) }));
}

function ageLabel(min: number | null, max: number | null) {
  if (min !== null && max !== null) return `${min} to ${max}`;
  if (min !== null) return `${min} and over`;
  if (max !== null) return `Up to ${max}`;
  return "Any other age";
}

/** The site's prices from the config's data, or null when it does not carry usable prices. */
export function landingPricesFrom(c: ConfigShape | null | undefined): LandingPrices | null {
  if (!c || !isMinor(c.virtualFeeMinor)) return null;

  let bands: PackageBand[] = (c.packages ?? [])
    .filter((p): p is RawPackage & { id: string; name: string } => typeof p?.id === "string" && typeof p?.name === "string")
    .map((p) => {
      const items = lines(p.items);
      const min = typeof p.minAge === "number" ? p.minAge : null;
      const max = typeof p.maxAge === "number" ? p.maxAge : null;
      return {
        id: p.id,
        name: p.name,
        label: ageLabel(min, max),
        minAge: min,
        maxAge: max,
        isDefault: false,
        items,
        baseNgn: isMinor(p.totalMinor) ? naira(p.totalMinor) : items.reduce((s, i) => s + i.ngn, 0),
        medicationNgn: isMinor(p.medicationPriceMinor) ? naira(p.medicationPriceMinor) : null,
      };
    });
  // An older config has no catalogue, only the default package's lines.
  if (bands.length === 0 && isMinor(c.fullPackageFeeMinor)) {
    const items = lines(c.packageItems);
    bands = [{ id: "default", name: "Package", label: "Any other age", minAge: null, maxAge: null, isDefault: true, items, baseNgn: naira(c.fullPackageFeeMinor), medicationNgn: null }];
  }
  if (bands.length === 0) return null;

  const defaultId = typeof c.defaultPackageId === "string" && bands.some((b) => b.id === c.defaultPackageId) ? c.defaultPackageId : (bands.find((b) => b.minAge === null && b.maxAge === null) ?? bands[0]).id;
  bands = bands.map((b) => ({ ...b, isDefault: b.id === defaultId }));
  const def = bands.find((b) => b.isDefault)!;

  const eggs: EggOption[] = (c.eggOptions ?? [])
    .filter((e): e is { id: string; name: string; priceMinor: number } => typeof e?.id === "string" && typeof e?.name === "string" && isMinor(e.priceMinor))
    .map((e) => ({ id: e.id, name: e.name, ngn: naira(e.priceMinor) }));
  const cycles: CycleRule[] = (c.cycleDiscounts ?? [])
    .filter((r): r is { cycles: number; discountBps: number } => typeof r?.cycles === "number" && typeof r?.discountBps === "number")
    .sort((a, b) => a.cycles - b.cycles);
  if (!cycles.some((r) => r.cycles === 1)) cycles.unshift({ cycles: 1, discountBps: 0 });

  // The headline package price: the default package with the first egg choice (own eggs), as the service would quote it for one cycle.
  const ownEgg = eggs.find((e) => e.id === "own") ?? eggs[0];
  const items = ownEgg ? [...def.items, { name: def.items.some((i) => /ivf/i.test(i.name)) ? ownEgg.name : "IVF + ICSI cycle", ngn: ownEgg.ngn }] : def.items;

  return {
    virtualNgn: naira(c.virtualFeeMinor),
    packageNgn: def.baseNgn + (ownEgg?.ngn ?? 0),
    items,
    hasAgeBands: bands.length > 1,
    bands,
    defaultBandId: defaultId,
    eggs,
    cycles,
    pricingRevision: typeof c.pricingRevision === "number" ? c.pricingRevision : null,
    bookable: c.enabled === true && c.ready === true && c.packageEnabled === true,
  };
}
