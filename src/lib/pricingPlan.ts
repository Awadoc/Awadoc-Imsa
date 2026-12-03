// The plan the visitor builds on the pricing page, shared with the consultation page so "Talk to us first" carries it over. Every amount and option comes
// from the booking service's config (see lib/imsa/landingPrices); nothing is priced here.

import type { LandingPrices, PackageBand, EggOption } from "@/lib/imsa/landingPrices";

export interface PlanChoice {
  /** A cycle count that the service offers (1, 2 or 3). */
  cycles: number;
  /** An egg option id (own, known, unknown), or "" when the service has no egg choices. */
  egg: string;
  med: boolean;
  /** The id of the package (age band) chosen. */
  band: string;
}

/** The plan to start from: one cycle, own eggs, no medication, the default package. */
export function defaultPlan(prices: LandingPrices): PlanChoice {
  return { cycles: 1, egg: prices.eggs.find((e) => e.id === "own")?.id ?? prices.eggs[0]?.id ?? "", med: false, band: prices.defaultBandId };
}

/** A plan from the page's query string; anything missing or not offered falls back to the default. */
export function planFromParams(p: Record<string, string | string[] | undefined>, prices: LandingPrices | null): PlanChoice | null {
  if (!prices) return null;
  const one = (k: string) => (Array.isArray(p[k]) ? p[k]?.[0] : (p[k] as string | undefined));
  const base = defaultPlan(prices);
  const cycles = Number(one("c"));
  const egg = one("e") ?? "";
  const band = one("a") ?? "";
  const chosen = prices.bands.find((b) => b.id === band) ?? prices.bands.find((b) => b.id === base.band)!;
  return {
    cycles: prices.cycles.some((r) => r.cycles === cycles) ? cycles : base.cycles,
    egg: prices.eggs.some((e) => e.id === egg) ? egg : base.egg,
    med: one("m") === "1" && chosen.medicationNgn !== null,
    band: chosen.id,
  };
}

export const planQuery = (c: PlanChoice) => `c=${c.cycles}&e=${encodeURIComponent(c.egg)}&m=${c.med ? 1 : 0}&a=${encodeURIComponent(c.band)}`;

const cycleName = (n: number) => (n === 1 ? "One" : n === 2 ? "Two" : n === 3 ? "Three" : String(n));
export const cycleLabel = (n: number) => cycleName(n);
export const planName = (n: number) => `${cycleName(n)}-cycle plan`;

export interface PlanCost {
  band: PackageBand;
  egg: EggOption | null;
  cycles: number;
  discountBps: number;
  /** Each procedure line of the package, the egg source and the medication, per cycle. */
  lines: { name: string; sub?: string; ngn: number }[];
  perCycle: number;
  /** Before the discount. */
  subtotal: number;
  saving: number;
  total: number;
  /** The text under the plan name, such as "Own eggs, without medication". */
  summary: string;
}

/** What the plan costs, worked out the way the service does: per cycle, times the cycles, less the discount (rounded half up to the kobo). */
export function planCost(prices: LandingPrices, c: PlanChoice): PlanCost {
  const band = prices.bands.find((b) => b.id === c.band) ?? prices.bands.find((b) => b.isDefault)!;
  const egg = prices.eggs.find((e) => e.id === c.egg) ?? null;
  const med = c.med && band.medicationNgn !== null ? band.medicationNgn : null;
  const rule = prices.cycles.find((r) => r.cycles === c.cycles) ?? prices.cycles[0];
  const lines: PlanCost["lines"] = band.items.map((i) => ({ name: i.name, ngn: i.ngn }));
  // The egg source's price carries the IVF + ICSI cycle. If the package still has its own IVF line (old contents), the egg line is named by the egg option instead.
  const ivfName = band.items.some((i) => /ivf/i.test(i.name)) ? egg?.name : "IVF + ICSI cycle";
  if (egg) lines.push({ name: ivfName ?? egg.name, sub: ivfName === egg.name ? undefined : egg.name, ngn: egg.ngn });
  if (med !== null) lines.push({ name: "Medication", ngn: med });
  const perCycleKobo = Math.round(lines.reduce((s, l) => s + l.ngn, 0) * 100);
  const subtotalKobo = perCycleKobo * rule.cycles;
  const savingKobo = Math.floor((subtotalKobo * rule.discountBps) / 10000 + 0.5);
  return {
    band,
    egg,
    cycles: rule.cycles,
    discountBps: rule.discountBps,
    lines,
    perCycle: perCycleKobo / 100,
    subtotal: subtotalKobo / 100,
    saving: savingKobo / 100,
    total: (subtotalKobo - savingKobo) / 100,
    summary: `${egg ? egg.name : band.name}, ${med !== null ? "with" : "without"} medication`,
  };
}
