// The plan options on the pricing page, shared with the consultation page so "Talk to us first" carries the chosen plan over.
// The counselling fee and the package price come from the booking service's config. The figures here are the options the config does not carry yet
// (donor eggs, medication by age, the multi cycle discounts), in naira: replace them when the service sends them.

export const EGG_DELTA = { own: 0, known: -50_000, unknown: 250_000 } as const;
export const MEDICATION = { "18-24": 2_000_000, "25-30": 3_000_000, "31-35": 4_000_000 } as const;
export const AGE_LABEL = { "18-24": "18 to 24", "25-30": "25 to 30", "31-35": "31 to 35" } as const;
export const CYCLES = [
  { n: 1, discount: 0, name: "One-cycle plan", label: "One", sub: "" },
  { n: 2, discount: 0.1, name: "Two-cycle plan", label: "Two", sub: "Save 10%" },
  { n: 3, discount: 0.15, name: "Three-cycle plan", label: "Three", sub: "Save 15%" },
] as const;
export const EGGS = [
  { id: "own", title: "Own eggs", sub: "" },
  { id: "known", title: "Donor eggs", sub: "Known recipient" },
  { id: "unknown", title: "Donor eggs", sub: "Unknown recipient" },
] as const;

export type EggId = (typeof EGGS)[number]["id"];
export type Age = keyof typeof MEDICATION;

export interface PlanChoice {
  cycle: number;
  egg: EggId;
  med: boolean;
  age: Age;
}

export const DEFAULT_PLAN: PlanChoice = { cycle: 0, egg: "own", med: false, age: "25-30" };

/** A plan from the page's query string, falling back to the default for anything missing or unknown. */
export function planFromParams(p: Record<string, string | string[] | undefined>): PlanChoice {
  const one = (k: string) => (Array.isArray(p[k]) ? p[k]?.[0] : (p[k] as string | undefined));
  const cycle = Number(one("c"));
  const egg = one("e") as EggId;
  const age = one("a") as Age;
  return {
    cycle: Number.isInteger(cycle) && cycle >= 0 && cycle < CYCLES.length ? cycle : DEFAULT_PLAN.cycle,
    egg: EGGS.some((e) => e.id === egg) ? egg : DEFAULT_PLAN.egg,
    med: one("m") === "1",
    age: age in MEDICATION ? age : DEFAULT_PLAN.age,
  };
}

export const planQuery = (c: PlanChoice) => `c=${c.cycle}&e=${c.egg}&m=${c.med ? 1 : 0}&a=${c.age}`;

/** What the plan costs in naira: the total, the amount per cycle and the saving. */
export function planCost(packageNgn: number, c: PlanChoice) {
  const plan = CYCLES[c.cycle];
  const perCycle = packageNgn + EGG_DELTA[c.egg] + (c.med ? MEDICATION[c.age] : 0);
  const full = perCycle * plan.n;
  const total = full * (1 - plan.discount);
  return { plan, perCycle, full, total, saving: full - total, egg: EGGS.find((e) => e.id === c.egg)! };
}
