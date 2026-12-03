"use client";

import { useMemo, useState } from "react";
import { Tick } from "@/components/booking/fields";
import { landingPricesFrom } from "@/lib/imsa/landingPrices";
import { cycleLabel, defaultPlan, planCost, type PlanChoice } from "@/lib/pricingPlan";
import { useBookingStore } from "@/store/useBookingStore";

// The package choices (cycles, egg source, medication) in the booking. Every option and amount comes from the booking service's config, the same data the pricing
// page uses; nothing is priced here. A plan picked on the pricing page arrives preset; otherwise the visitor chooses it here. The service does the real pricing
// (it picks the age package from the birth years and checks the revision), so the total shown is an estimate until the booking is saved.

export const ngn = (n: number) => `₦${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** The plan in the store (or the defaults), with the config's prices and what it costs. All null when the config has no usable prices. */
export function usePlan() {
  const config = useBookingStore((s) => s.config);
  const stored = useBookingStore((s) => s.plan);
  return useMemo(() => {
    const prices = landingPricesFrom(config);
    if (!prices) return { prices: null, plan: null, cost: null };
    const base = defaultPlan(prices);
    const plan: PlanChoice = {
      ...base,
      cycles: stored && prices.cycles.some((r) => r.cycles === stored.cycles) ? stored.cycles : base.cycles,
      egg: stored && prices.eggs.some((e) => e.id === stored.egg) ? stored.egg : base.egg,
      med: !!stored?.med,
      band: stored?.band && prices.bands.some((b) => b.id === stored.band) ? stored.band : base.band,
    };
    return { prices, plan, cost: planCost(prices, plan) };
  }, [config, stored]);
}

const card = (on: boolean) =>
  `cursor-pointer rounded-[1em] border-2 text-left transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 ${on ? "border-brand bg-tint" : "border-line bg-card hover:border-brand/60"}`;

// Every size here is in em from one font size that follows the screen's height (what is left under the page header and above the buttons), so the whole step,
// text included, shrinks to fit without scrolling. On wide screens the eggs and the medication sit side by side to save height.
export function StepPlan() {
  const { prices, plan, cost } = usePlan();
  const setPlan = useBookingStore((s) => s.setPlan);
  // A plan that came from the pricing page starts as a summary with a Change button; otherwise the choices are open.
  const [editing, setEditing] = useState(() => !useBookingStore.getState().plan);
  if (!prices || !plan || !cost) return null;

  const medBands = prices.bands.filter((b) => b.medicationNgn !== null);
  const medOffered = medBands.length > 0;
  const choose = (patch: Partial<PlanChoice>) => setPlan({ cycles: plan.cycles, egg: plan.egg, med: plan.med, band: plan.band, ...patch });
  const perCycleOf = (egg: string) => planCost(prices, { ...plan, egg, cycles: 1, med: false }).perCycle;
  const showCycles = prices.cycles.length > 1;

  const rows: [string, string][] = [
    ["Cycles", cycleLabel(cost.cycles) + (cost.cycles === 1 ? " cycle" : " cycles") + (cost.discountBps ? ` · save ${cost.discountBps / 100}%` : "")],
    ...(prices.eggs.length ? ([["Eggs", cost.egg?.name ?? "—"]] as [string, string][]) : []),
    ...(medOffered ? ([["Medication", plan.med ? `Yes, age ${cost.band.label}` : "Not included"]] as [string, string][]) : []),
  ];
  const legend = "mb-[0.5em] p-0 text-[0.95em] font-semibold";
  const note = "m-0 text-[0.8em] text-muted";

  return (
    <section aria-label="Your plan" className="grid gap-[0.9em] text-[min(1rem,calc((100dvh-21rem)/25))] max-md:text-[min(1rem,calc((100dvh-24rem)/31))]">
      {!editing ? (
        <div className="grid gap-[0.4em] rounded-[1em] border border-brand/30 bg-tint p-[0.9em]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[0.95em] font-semibold text-accent">Picked on the pricing page</span>
            <button type="button" onClick={() => setEditing(true)} className="h-[2.4em] cursor-pointer rounded-full border border-line bg-card px-[1.1em] text-[0.9em] font-semibold text-ink transition-colors hover:border-ink">
              Change
            </button>
          </div>
          <dl className="m-0 grid divide-y divide-brand/20 text-[0.95em]">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 py-[0.5em]">
                <dt className="text-muted">{k}</dt>
                <dd className="m-0 text-right font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <div className="grid gap-[0.9em]">
          {showCycles && (
            <fieldset className="m-0 grid min-w-0 border-0 p-0">
              <legend className={legend}>Number of cycles</legend>
              <div role="radiogroup" aria-label="Number of cycles" className="grid grid-cols-3 gap-[0.6em] max-md:grid-cols-1 max-md:gap-[0.4em]">
                {prices.cycles.map((r) => {
                  const on = plan.cycles === r.cycles;
                  return (
                    <button key={r.cycles} type="button" role="radio" aria-checked={on} onClick={() => choose({ cycles: r.cycles })} className={`flex items-center gap-[0.7em] px-[1em] py-[0.6em] ${card(on)}`}>
                      <Tick on={on} />
                      <span className="grid gap-[0.1em]">
                        <span className="text-[0.95em] font-semibold">{cycleLabel(r.cycles)} {r.cycles === 1 ? "cycle" : "cycles"}</span>
                        <span className={`text-[0.8em] font-medium ${r.discountBps ? "text-accent" : "text-muted"}`}>{r.discountBps ? `Save ${r.discountBps / 100}%` : "Single round"}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className={`${note} mt-[0.4em]`}>A cycle is one full round of treatment: genotype test, IVF + ICSI, embryo testing and transfer.</p>
            </fieldset>
          )}

          <div className="grid items-start gap-[0.9em] md:grid-cols-2">
            {prices.eggs.length > 0 && (
              <fieldset className="m-0 grid min-w-0 border-0 p-0">
                <legend className={legend}>Eggs</legend>
                <div role="radiogroup" aria-label="Eggs" className="grid gap-[0.4em]">
                  {prices.eggs.map((e) => {
                    const on = plan.egg === e.id;
                    return (
                      <button key={e.id} type="button" role="radio" aria-checked={on} onClick={() => choose({ egg: e.id })} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-[0.7em] px-[1em] py-[0.55em] ${card(on)}`}>
                        <Tick on={on} />
                        <span className="text-[0.95em] font-semibold">{e.name}</span>
                        <span className="text-[0.95em] font-semibold whitespace-nowrap tabular-nums">{ngn(perCycleOf(e.id))}</span>
                      </button>
                    );
                  })}
                </div>
                <p className={`${note} mt-[0.4em]`}>Prices are per cycle, before medication.</p>
              </fieldset>
            )}

            {medOffered && (
              <fieldset className="m-0 grid min-w-0 border-0 p-0">
                <legend className={legend}>Medication</legend>
                <button type="button" role="switch" aria-checked={plan.med} onClick={() => choose({ med: !plan.med })} className={`flex items-center justify-between gap-[1em] px-[1em] py-[0.6em] ${card(plan.med)}`}>
                  <span className="grid gap-[0.1em]">
                    <span className="text-[0.95em] font-semibold">Add fertility medication</span>
                    <span className="text-[0.8em] text-muted">Priced by the female partner&apos;s age, per cycle</span>
                  </span>
                  <span aria-hidden="true" className={`relative h-[1.75em] w-[3em] shrink-0 rounded-full transition-colors ${plan.med ? "bg-brand" : "bg-ink/15"}`}>
                    <span className={`absolute top-[0.19em] left-[0.19em] size-[1.37em] rounded-full bg-white shadow transition-transform ${plan.med ? "translate-x-[1.25em]" : ""}`} />
                  </span>
                </button>
                {plan.med && (
                  <div role="radiogroup" aria-label="Female partner's age" className="mt-[0.5em] grid grid-cols-3 gap-[0.5em]">
                    {medBands.map((b) => {
                      const on = cost.band.id === b.id;
                      return (
                        <button key={b.id} type="button" role="radio" aria-checked={on} onClick={() => choose({ band: b.id })} className={`grid gap-[0.1em] px-[0.5em] py-[0.5em] text-center ${card(on)}`}>
                          <span className="text-[0.9em] font-semibold">{b.label}</span>
                          <span className="text-[0.8em] font-semibold text-accent tabular-nums">+{ngn(b.medicationNgn ?? 0)}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </fieldset>
            )}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-[1em] rounded-[1em] bg-band px-[1.2em] py-[0.8em]">
        <span className="grid min-w-0 gap-[0.2em]">
          <span className="text-[0.95em] font-semibold">Estimated total</span>
          <span className="text-[0.8em] text-muted">{cost.cycles > 1 ? `${ngn(cost.perCycle)} per cycle · one payment` : "One payment"}</span>
        </span>
        <span className="grid shrink-0 justify-items-end gap-[0.3em] text-right">
          {cost.saving > 0 && <span className="rounded-full bg-[#d4f15a] px-[0.7em] py-[0.2em] text-[0.8em] font-semibold text-[#1d1d29]">You save {ngn(cost.saving)}</span>}
          <span className="font-heading text-[1.75em] leading-none font-semibold tabular-nums">{ngn(cost.total)}</span>
        </span>
      </div>
    </section>
  );
}
