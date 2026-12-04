"use client";

import { useMemo, useState } from "react";
import { optCard, Tick, tx } from "@/components/booking/fields";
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

export function StepPlan() {
  const { prices, plan, cost } = usePlan();
  const setPlan = useBookingStore((s) => s.setPlan);
  const pricingPlan = useBookingStore((s) => s.pricingPlan);
  const planEdit = useBookingStore((s) => s.planEdit);
  const setPlanEdit = useBookingStore((s) => s.setPlanEdit);
  if (!prices || !plan || !cost) return null;

  // Arriving from the pricing page: the plan shows as a summary with a Change plan button; otherwise the choices are open.
  const locked = !!pricingPlan && !planEdit;
  const medBands = prices.bands.filter((b) => b.medicationNgn !== null);
  const medOffered = medBands.length > 0;
  const choose = (patch: Partial<PlanChoice>) => setPlan({ cycles: plan.cycles, egg: plan.egg, med: plan.med, band: plan.band, ...patch });
  const perCycleOf = (egg: string) => planCost(prices, { ...plan, egg, cycles: 1, med: false }).perCycle;
  const showCycles = prices.cycles.length > 1;
  const changed = !!pricingPlan && (pricingPlan.cycles !== plan.cycles || pricingPlan.egg !== plan.egg || !!pricingPlan.med !== plan.med || (plan.med && pricingPlan.band !== plan.band));

  const rows: { k: string; v: string; sub: string; accent?: boolean }[] = [
    { k: "Cycles", v: cycleLabel(cost.cycles) + (cost.cycles === 1 ? " cycle" : " cycles"), sub: cost.discountBps ? `Save ${cost.discountBps / 100}%` : "Single round", accent: !!cost.discountBps },
    ...(prices.eggs.length ? [{ k: "Eggs", v: cost.egg?.name ?? "—", sub: `${ngn(perCycleOf(plan.egg))} per cycle` }] : []),
    ...(medOffered ? [{ k: "Medication", v: plan.med ? "Included" : "Not included", sub: plan.med ? `Age ${cost.band.label} · ${ngn(cost.band.medicationNgn ?? 0)} per cycle` : "You can add it later" }] : []),
  ];

  return (
    <section aria-label="Your plan" className="grid gap-6">
      {locked ? (
        <>
          <div className="flex items-center gap-2.5 rounded-xl bg-tint px-3.5 py-3 text-[13px] leading-normal text-accent">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            <span className="flex-1">We&apos;ve brought over the plan you built on the pricing page.</span>
          </div>
          <div className="overflow-hidden rounded-[18px] border-[1.5px] border-brand bg-tint">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-brand/25 px-5 py-[18px]">
              <span className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-card text-accent">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 4h6v3H9zM6 6h12v15H6zM9 12h6M9 16h4" />
                  </svg>
                </span>
                <span className="grid gap-0.5">
                  <span className={tx.strong}>Full treatment package</span>
                  <span className={tx.small}>IVF + ICSI with embryo testing at IMSA, Abuja</span>
                </span>
              </span>
              <button type="button" onClick={() => setPlanEdit(true)} className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-card px-4 text-[14px] font-semibold text-ink shadow-[inset_0_0_0_1px_var(--line)] transition-colors hover:bg-band">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4" />
                </svg>
                Change plan
              </button>
            </div>
            <dl className="m-0 grid grid-cols-1 gap-x-5 gap-y-3.5 px-5 py-4 bk:grid-cols-2 bd:grid-cols-3">
              {rows.map((r) => (
                <div key={r.k} className="min-w-0">
                  <dt className={tx.small}>{r.k}</dt>
                  <dd className={`${tx.strong} m-0 mt-0.5`}>{r.v}</dd>
                  <dd className={`${tx.small} mt-0.5 ${r.accent ? "font-semibold text-accent" : ""}`}>{r.sub}</dd>
                </div>
              ))}
            </dl>
          </div>
        </>
      ) : (
        <>
          {pricingPlan && (
            <div className="flex items-center gap-2.5 rounded-xl bg-band px-3.5 py-3 text-[13px] leading-normal text-muted">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="shrink-0">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 11v5M12 8h.01" />
              </svg>
              <span className="flex-1">{changed ? "You've changed the plan from the pricing page." : "Same as your pricing plan. Change anything below."}</span>
              <button
                type="button"
                onClick={() => {
                  setPlan(pricingPlan);
                  setPlanEdit(false);
                }}
                className="cursor-pointer text-[13px] font-semibold whitespace-nowrap text-accent underline underline-offset-[3px]"
              >
                Use pricing plan
              </button>
            </div>
          )}
          {showCycles && (
            <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
              <legend className={`${tx.h2} mb-2 p-0`}>Number of cycles</legend>
              <div role="radiogroup" aria-label="Number of cycles" className="grid grid-cols-1 gap-2.5 bk:grid-cols-3">
                {prices.cycles.map((r) => {
                  const on = plan.cycles === r.cycles;
                  return (
                    <button key={r.cycles} type="button" role="radio" aria-checked={on} onClick={() => choose({ cycles: r.cycles })} className={`flex items-center gap-3 px-4 py-3.5 ${optCard(on)}`}>
                      <Tick on={on} />
                      <span className="grid gap-0.5">
                        <span className={tx.strong}>{cycleLabel(r.cycles)} {r.cycles === 1 ? "cycle" : "cycles"}</span>
                        <span className={`text-[13px] ${r.discountBps ? "text-accent" : "text-muted"}`}>{r.discountBps ? `Save ${r.discountBps / 100}%` : "Single round"}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className={tx.small}>A cycle is one full round: genotype test, IVF + ICSI, embryo testing and transfer.</p>
            </fieldset>
          )}

          {prices.eggs.length > 0 && (
            <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
              <legend className={`${tx.h2} mb-2 p-0`}>
                Eggs <span className="text-[13px] font-normal text-muted">· price per cycle, before medication</span>
              </legend>
              <div role="radiogroup" aria-label="Eggs" className="grid grid-cols-1 gap-2.5 bk:grid-cols-3">
                {prices.eggs.map((e) => {
                  const on = plan.egg === e.id;
                  return (
                    <button key={e.id} type="button" role="radio" aria-checked={on} onClick={() => choose({ egg: e.id })} className={`flex items-stretch gap-3 px-4 py-3.5 ${optCard(on)}`}>
                      <span className="mt-px self-start">
                        <Tick on={on} />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className={tx.strong}>{e.name}</span>
                        <span className={`${tx.strong} mt-auto pt-1.5 tabular-nums`}>{ngn(perCycleOf(e.id))}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}

          {medOffered && (
            <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
              <legend className={`${tx.h2} mb-2 p-0`}>Medication</legend>
              <div className={`grid gap-2.5 ${plan.med ? "bk:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]" : ""}`}>
                <button type="button" role="switch" aria-checked={plan.med} onClick={() => choose({ med: !plan.med })} className={`flex items-center justify-between gap-3 px-4 py-3.5 ${optCard(plan.med)}`}>
                  <span className="grid min-w-0 gap-0.5">
                    <span className={tx.strong}>Add fertility medication</span>
                    <span className="text-[13px] text-muted">Priced by the female partner&apos;s age, per cycle</span>
                  </span>
                  <span aria-hidden="true" className={`relative h-[26px] w-11 shrink-0 rounded-full transition-colors ${plan.med ? "bg-brand" : "bg-ink/20"}`}>
                    <span className={`absolute top-[3px] left-[3px] size-5 rounded-full bg-white shadow-sm transition-transform ${plan.med ? "translate-x-[18px]" : ""}`} />
                  </span>
                </button>
                {plan.med && (
                  <div role="radiogroup" aria-label="Female partner's age" className="grid grid-cols-3 gap-2">
                    {medBands.map((b) => {
                      const on = cost.band.id === b.id;
                      return (
                        <button key={b.id} type="button" role="radio" aria-checked={on} onClick={() => choose({ band: b.id })} className={`grid content-center gap-0.5 px-3 py-2.5 ${optCard(on)}`}>
                          <span className={tx.strong}>Age {b.label}</span>
                          <span className="text-[13px] text-muted tabular-nums">{ngn(b.medicationNgn ?? 0)}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </fieldset>
          )}
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-band px-5 py-[18px]">
        <span className="grid min-w-0 gap-0.5">
          <span className={tx.strong}>{locked ? "Your total" : "Estimated total"}</span>
          <span className={tx.small}>{cost.cycles > 1 ? `${ngn(cost.perCycle)} per cycle · one payment` : "One payment"}</span>
        </span>
        <span className="grid shrink-0 justify-items-end gap-0.5 text-right">
          <span className={tx.num}>{ngn(cost.total)}</span>
          {cost.saving > 0 && <span className="text-[13px] font-semibold text-accent">You save {ngn(cost.saving)}</span>}
        </span>
      </div>
      {locked && <p className={tx.small}>Medication is priced by the female partner&apos;s age. If her age doesn&apos;t match, we&apos;ll update the price before you pay.</p>}
    </section>
  );
}
