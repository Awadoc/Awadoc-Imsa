"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useLandingPrices } from "@/components/PricesProvider";
import Reveal from "@/components/Reveal";
import { formatPrice } from "@/lib/currency";
import { cycleLabel, defaultPlan, planCost, planName, planQuery, type PlanChoice } from "@/lib/pricingPlan";
import { startBooking } from "@/lib/startBooking";
import { currencies, useCurrencyStore } from "@/store/useCurrencyStore";

// The pricing page. The counselling fee, the package lines and the package total come from the booking service's config (via PricesProvider).
// The plan builder's options (cycles, egg sources, age packages, medication) and the discounts come from the same config: see lib/pricingPlan.
const PAY_STEPS = [
  { n: "1", t: "Build your plan", d: "Pick cycles, eggs and medication." },
  { n: "2", t: "Pay once", d: "Or talk to us first." },
  { n: "3", t: "Genotype test", d: "Your first step." },
  { n: "4", t: "Treatment", d: "We book and guide you." },
];
const FAQS = [
  { q: "Can I pay in instalments?", a: "No. Each plan is one payment." },
  {
    q: "Can I pay in a foreign currency?",
    a: (
      <>
        Yes. Email{" "}
        <a href="mailto:genomics@awadoc.com" className="font-semibold text-[#21ba9b] underline decoration-[1.5px] underline-offset-4 transition-colors hover:text-brand-hover">
          genomics@awadoc.com
        </a>{" "}
        for instructions.
      </>
    ),
  },
  { q: "Can someone else help pay?", a: "Yes. Use the Donate link in the site footer." },
];
const HERO_CHIPS = ["Genotype test", "IVF + ICSI", "Embryo testing (PGT-M)", "Embryo transfer"];

const h2 = "m-0 font-heading text-fl-h2 leading-[1.1] font-semibold tracking-tight text-ink";
const pillBase =
  "inline-flex h-[52px] cursor-pointer items-center justify-center rounded-full px-[26px] text-[15px] font-semibold no-underline transition-[background-color,color,transform] duration-200 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-500";
const inkBtn = `${pillBase} bg-[#0a0d12] text-white hover:bg-black in-data-[theme=dark]:bg-[#f2f4f7] in-data-[theme=dark]:text-[#0a0d12] in-data-[theme=dark]:hover:bg-white`;
const lineBtn = `${pillBase} text-ink shadow-[inset_0_0_0_1.5px_var(--color-ink)] hover:bg-ink hover:text-bg`;

export default function PricingPage() {
  const router = useRouter();
  const currency = useCurrencyStore((s) => s.currency);
  const setCurrency = useCurrencyStore((s) => s.setCurrency);
  const prices = useLandingPrices();
  const [choice, setChoice] = useState<PlanChoice | null>(null);
  const [icsi, setIcsi] = useState(false);
  const book = () => void startBooking(router, plan ? { cycles: plan.cycles, egg: plan.egg, med: plan.med, band: plan.band } : undefined);

  const money = (ngn: number) => {
    const p = formatPrice(ngn, currency);
    return (
      <>
        {/* Nohemi's naira sign is malformed (it renders as a dot), so the symbol is drawn in Inter. */}
        <span className="font-sans">{p.symbol}</span>
        {p.digits}
      </>
    );
  };

  // ---- The plan: everything below is worked out from the service's config ----
  const plan: PlanChoice | null = prices ? (choice ?? defaultPlan(prices)) : null;
  const patch = (p: Partial<PlanChoice>) => plan && setChoice({ ...plan, ...p });
  const cost = prices && plan ? planCost(prices, plan) : null;
  // Each egg option's price per cycle with the current package and medication choice, for the Eggs list.
  const withEgg = (eggNgn: number) => (cost ? cost.band.baseNgn + eggNgn + (plan?.med && cost.band.medicationNgn !== null ? cost.band.medicationNgn : 0) : 0);

  const seg = "flex gap-1 rounded-2xl bg-white/7 p-1";
  const segBtn = (on: boolean) =>
    `flex-1 cursor-pointer rounded-xl px-1.5 py-[11px] text-center text-[14.5px] font-semibold transition-[background-color,color] duration-300 ${on ? "bg-white text-[#0a0d12]" : "bg-transparent text-[#c9ced6]"}`;
  const segSub = (on: boolean) => `mt-0.5 block text-xs font-medium ${on ? "text-[#12806a]" : "text-[#d4f15a]"}`;

  return (
    <>
      {/* Hero */}
      <section className="bg-band px-6 pt-14 pb-22 max-md:px-4 max-md:pt-10 max-md:pb-16">
        <div className="mx-auto grid max-w-295 grid-cols-[1.25fr_0.75fr] items-center gap-12 max-md:grid-cols-1 max-md:gap-8">
          <div>
            <h1 className="book-rise m-0 max-w-[14ch] font-heading text-fl-h1 leading-[1.05] font-semibold tracking-[-0.03em] text-ink">Know your costs upfront</h1>
            <p className="book-rise m-0 mt-5.5 max-w-[44ch] text-fl-lead leading-[1.6]" style={{ animationDelay: "140ms" }}>See every cost before you pay.</p>
            <div className="book-rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: "220ms" }}>
              <a href="#builder" className={inkBtn}>
                Build your plan
              </a>
              <a href="#paying" className={lineBtn}>
                Payment
              </a>
            </div>
          </div>
          <div className="book-rise relative w-full max-w-90 justify-self-center max-md:mt-2 max-md:mb-3 max-md:max-w-[calc(100%-14px)] max-md:justify-self-start" style={{ animationDelay: "320ms" }}>
            <div className="absolute inset-[30px_-10px_-10px_30px] -rotate-4 rounded-[28px] bg-[#d4f15a]" />
            <div className="price-receipt relative rounded-[28px] bg-[#0a0d12] p-7.5 text-white">
              <span className="text-[11px] font-semibold tracking-widest text-[#d4f15a] uppercase">In every package</span>
              <div className="mt-2.5 font-heading text-[34px] leading-[1.05] font-bold tracking-[-0.035em]">
                Four steps.
                <br />
                One payment.
              </div>
              <div className="mt-5.5 grid gap-2">
                {HERO_CHIPS.map((h) => (
                  <span key={h} className="flex items-center gap-2.5 text-[13.5px] text-[#e6e8eb]">
                    <span className="inline-flex size-5 items-center justify-center rounded-full bg-brand/18 text-brand">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M5 12l5 5L20 7" />
                      </svg>
                    </span>
                    {h}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Two steps */}
      <section className="bg-bg px-6 py-24 max-md:px-4 max-md:py-16">
        <Reveal className="mx-auto max-w-295">
          <h2 className={h2}>Two steps</h2>
          <div className="mt-12 grid grid-cols-2 gap-5 max-md:grid-cols-1">
            <div className="flex flex-col gap-2.5 rounded-[28px] bg-band p-8">
              <span className="flex size-10 items-center justify-center rounded-full bg-ink text-[15px] font-bold text-bg">1</span>
              <h3 className="m-0 mt-4 font-heading text-[26px] font-semibold tracking-[-0.02em] text-ink">Virtual counselling</h3>
              <p className="m-0 text-[15px]">Optional. Online, from any country.</p>
              <div className="mt-4.5 font-heading text-[40px] leading-none font-bold tracking-[-0.04em] text-ink tabular-nums">
                {prices ? money(prices.virtualNgn) : <span className="font-sans text-base font-medium text-muted">Shown at booking</span>}
              </div>
            </div>
            <div className="relative flex flex-col gap-2.5 rounded-[28px] bg-tint p-8">
              <span className="flex size-10 items-center justify-center rounded-full bg-[#21ba9b] text-[15px] font-bold text-[#0a0d12]">2</span>
              <h3 className="m-0 mt-4 font-heading text-[26px] font-semibold tracking-[-0.02em] text-ink">Treatment package</h3>
              <p className="m-0 text-[15px]">
                Genotype test, IVF + ICSI{" "}
                <button
                  type="button"
                  aria-label="What is ICSI?"
                  aria-expanded={icsi}
                  onClick={() => setIcsi((v) => !v)}
                  className="inline-flex size-4.5 cursor-pointer items-center justify-center rounded-full border-[1.5px] border-accent align-[1px] text-[11px] font-bold text-accent"
                >
                  i
                </button>
                , embryo testing and transfer.
              </p>
              {icsi && (
                <div role="dialog" aria-label="What is ICSI?" className="book-fade absolute inset-x-8 top-42.5 z-10 rounded-[20px] bg-[#0a0d12] p-5 text-white shadow-[0_30px_60px_-20px_rgba(0,0,0,0.5)]">
                  <button type="button" aria-label="Close" onClick={() => setIcsi(false)} className="absolute top-3 right-3 flex size-7.5 cursor-pointer items-center justify-center rounded-full bg-white/8">
                    ×
                  </button>
                  <b className="font-heading text-lg">What is ICSI?</b>
                  <p className="m-0 mt-2 text-sm leading-[1.55] text-[#c9ced6]">An embryologist injects one healthy sperm directly into each mature egg, instead of mixing them in a dish.</p>
                  <p className="m-0 mt-2.5 rounded-xl bg-brand/14 px-3.5 py-3 text-[13.5px] leading-normal text-[#c2f1e5]">Only one sperm reaches each egg, so no extra DNA can affect the sickle cell test.</p>
                </div>
              )}
              <div className="mt-4.5 font-heading text-[40px] leading-none font-bold tracking-[-0.04em] text-ink tabular-nums">
                {prices ? money(prices.packageNgn) : <span className="font-sans text-base font-medium text-muted">Shown at booking</span>}
                <span className="mt-2 block font-sans text-sm font-medium tracking-normal text-muted">per cycle</span>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* Builder */}
      {prices && (
        <section id="builder" className="bg-bg px-6 pb-24 max-md:px-4 max-md:pb-16">
          <Reveal className="mx-auto max-w-295">
            <h2 className={h2}>Build your plan</h2>
            <p className="m-0 mt-3.5 text-lg">Your total updates as you choose. This is a preview: the final price is confirmed when you book.</p>
            <div className="mt-10 grid grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] items-stretch gap-4 rounded-[40px] bg-[#0a0d12] p-4 text-white in-data-[theme=dark]:ring-1 in-data-[theme=dark]:ring-line max-md:grid-cols-1 max-md:gap-2 max-md:rounded-[28px] max-md:p-2">
              {/* Controls */}
              <div className="flex flex-col justify-between gap-7 rounded-[28px] bg-white/[0.035] p-8 max-md:rounded-[22px] max-md:px-4.5 max-md:py-6">
                <div>
                  <div className="mb-3.5 flex items-baseline justify-between gap-3">
                    <h4 className="m-0 font-heading text-xl font-semibold tracking-[-0.02em]">Cycles</h4>
                  </div>
                  <div role="radiogroup" aria-label="Cycles" className={seg}>
                    {prices.cycles.map((r) => (
                      <button key={r.cycles} type="button" role="radio" aria-checked={plan!.cycles === r.cycles} onClick={() => patch({ cycles: r.cycles })} className={segBtn(plan!.cycles === r.cycles)}>
                        {cycleLabel(r.cycles)}
                        <small className={segSub(plan!.cycles === r.cycles)}>{r.discountBps > 0 ? `Save ${r.discountBps / 100}%` : " "}</small>
                      </button>
                    ))}
                  </div>
                  <div className="mt-3 flex gap-2.5 rounded-[14px] bg-[#d4f15a]/10 px-4 py-3.5 text-sm leading-normal text-[#e3f59a]">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d4f15a" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="mt-0.5 shrink-0">
                      <circle cx="12" cy="12" r="10" />
                      <path d="M12 7v6M12 16.5v.5" />
                    </svg>
                    <span>
                      A cycle is one full round of treatment. <b className="text-[#f4fbd6]">IVF is required</b>, because PGT-M can only test embryos made through IVF. Everything is included in your package.
                    </span>
                  </div>
                </div>

                {prices.eggs.length > 0 && (
                <div>
                  <div className="mb-3.5 flex items-baseline justify-between gap-3">
                    <h4 className="m-0 font-heading text-xl font-semibold tracking-[-0.02em]">Eggs</h4>
                    <span className="text-[13.5px] text-[#8a93a0]">Per cycle</span>
                  </div>
                  <div role="radiogroup" aria-label="Eggs" className="grid gap-2">
                    {prices.eggs.map((e) => {
                      const on = plan!.egg === e.id;
                      return (
                        <button
                          key={e.id}
                          type="button"
                          role="radio"
                          aria-checked={on}
                          onClick={() => patch({ egg: e.id })}
                          className={`grid cursor-pointer grid-cols-[22px_1fr_auto] items-center gap-3.5 rounded-2xl px-4.5 py-3.75 text-left transition-[background-color,box-shadow] duration-200 hover:bg-white/9 ${on ? "bg-brand/12 shadow-[inset_0_0_0_1.5px_#1fba9b]" : "bg-white/5"}`}
                        >
                          <span className={`size-5.5 rounded-full ${on ? "shadow-[inset_0_0_0_7px_#1fba9b]" : "shadow-[inset_0_0_0_2px_#4a525e]"}`} />
                          <span>
                            <b className="block text-[15px] font-semibold">{e.name}</b>
                          </span>
                          <span className={`text-sm font-semibold tabular-nums ${on ? "text-white" : "text-[#a8b0bb]"}`}>{money(withEgg(e.ngn))}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
                )}

                {prices.bands.some((b) => b.medicationNgn !== null) && (
                  <div>
                    <div className="mb-3.5 flex items-baseline justify-between gap-3">
                      <h4 className="m-0 font-heading text-xl font-semibold tracking-[-0.02em]">Medication</h4>
                      {prices.hasAgeBands && <span className="text-[13.5px] text-[#8a93a0]">By her age</span>}
                    </div>
                    {prices.hasAgeBands && (
                      <div role="radiogroup" aria-label="Her age" className={`${seg} flex-wrap`}>
                        {prices.bands.map((b) => (
                          <button key={b.id} type="button" role="radio" aria-checked={plan!.band === b.id} onClick={() => patch({ band: b.id, med: plan!.med && b.medicationNgn !== null })} className={segBtn(plan!.band === b.id)}>
                            {b.label}
                            <small className={segSub(plan!.band === b.id)}>{b.medicationNgn !== null ? money(b.medicationNgn) : "Not offered"}</small>
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      role="switch"
                      aria-checked={!!plan!.med}
                      disabled={cost!.band.medicationNgn === null}
                      onClick={() => patch({ med: !plan!.med })}
                      className={`${prices.hasAgeBands ? "mt-2.5 " : ""}flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl bg-white/5 px-4.5 py-3.75 text-left transition-colors duration-200 hover:bg-white/9 disabled:cursor-not-allowed disabled:opacity-50`}
                    >
                      <span>
                        <b className="block text-[15px] font-semibold">Add medication</b>
                        <small className="text-[13px] text-[#8a93a0]">{cost!.band.medicationNgn !== null ? <>+{money(cost!.band.medicationNgn)} per cycle</> : "Not offered for this age"}</small>
                      </span>
                      <span className={`relative h-7.5 w-12.5 flex-none rounded-full transition-colors duration-300 ${plan!.med ? "bg-[#21ba9b]" : "bg-[#3a414c]"}`}>
                        <span className={`absolute top-0.75 left-0.75 size-6 rounded-full bg-white transition-transform duration-300 ease-[cubic-bezier(0.22,0.8,0.2,1)] ${plan!.med ? "translate-x-5" : "translate-x-0"}`} />
                      </span>
                    </button>
                  </div>
                )}

                <div>
                  <div className="mb-3.5 flex items-baseline justify-between gap-3">
                    <h4 className="m-0 font-heading text-xl font-semibold tracking-[-0.02em]">Currency</h4>
                    <span className="text-[13.5px] text-[#8a93a0]">{currency !== "NGN" ? "Approximate rates" : ""}</span>
                  </div>
                  <div role="radiogroup" aria-label="Currency" className={seg}>
                    {currencies.map((c) => (
                      <button key={c.code} type="button" role="radio" aria-checked={currency === c.code} onClick={() => setCurrency(c.code)} className={segBtn(currency === c.code)}>
                        <span className="font-sans">{c.symbol}</span> {c.code}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Statement */}
              <div aria-live="polite" className="flex flex-col rounded-[28px] bg-card p-8 text-ink max-md:rounded-[22px] max-md:px-4.5 max-md:py-6">
                <div className="flex flex-1 flex-col">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b-[1.5px] border-ink pb-5">
                    <div>
                      <h3 className="m-0 font-heading text-[28px] font-bold tracking-[-0.03em]">{planName(cost!.cycles)}</h3>
                      <p className="m-0 mt-1.5 text-[14.5px] text-muted">{cost!.summary}</p>
                    </div>
                    {cost!.saving > 0 && <span className="book-fade rounded-full bg-[#f4fbd6] px-3 py-1.75 text-[13px] font-semibold text-[#3f4d0a]">You save {money(cost!.saving)}</span>}
                  </div>
                  <ul className="m-0 list-none p-0">
                    {cost!.lines.map((l, idx) => (
                      <li key={`${l.name}-${idx}`} className="book-fade grid grid-cols-[1fr_auto] items-baseline gap-4 border-b border-line py-3.5">
                        <span className="font-medium">
                          {l.name}
                          {l.sub && <small className="mt-0.5 block text-[13.5px] font-medium text-accent">{l.sub}</small>}
                          {cost!.cycles > 1 && (
                            <small className="mt-0.5 block text-[13.5px] font-medium text-accent">
                              {money(l.ngn)} × {cost!.cycles} cycles
                            </small>
                          )}
                        </span>
                        <span className="font-heading text-[17px] font-bold tracking-[-0.02em] whitespace-nowrap tabular-nums">{money(l.ngn * cost!.cycles)}</span>
                      </li>
                    ))}
                    {!plan!.med && prices.bands.some((b) => b.medicationNgn !== null) && (
                      <li className="grid grid-cols-[1fr_auto] items-baseline gap-4 border-b border-line py-3.5 text-muted">
                        <span className="font-medium">Medication</span>
                        <span className="text-sm font-medium">Not included</span>
                      </li>
                    )}
                  </ul>
                  {cost!.saving > 0 && (
                    <div className="grid gap-1 pt-3 text-[15px] text-muted">
                      <span className="flex justify-between">
                        Subtotal<b className="font-semibold text-ink tabular-nums">{money(cost!.subtotal)}</b>
                      </span>
                      <span className="flex justify-between">
                        Saving ({cost!.discountBps / 100}%)<b className="font-semibold text-accent tabular-nums">−{money(cost!.saving)}</b>
                      </span>
                    </div>
                  )}
                </div>
                <div className="mt-6 flex flex-wrap items-end justify-between gap-3 border-t-[1.5px] border-ink pt-5">
                  <span className="font-semibold">
                    Total
                    <small className="block text-[13.5px] font-normal text-muted">{cost!.cycles > 1 ? <>{money(cost!.total / cost!.cycles)} per cycle</> : "One payment"}</small>
                  </span>
                  <span className="font-heading text-[clamp(2.5rem,1.9rem+1.6vw,3.125rem)] leading-none font-bold tracking-[-0.045em] tabular-nums">{money(cost!.total)}</span>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-2.5 max-md:grid-cols-1">
                  <button type="button" onClick={book} disabled={!prices.bookable} title={prices.bookable ? undefined : "Treatment packages aren't open for booking yet"} className={`${inkBtn} disabled:cursor-not-allowed disabled:opacity-50`}>
                    Pay for this plan
                  </button>
                  <Link href={`/consultation?${planQuery(plan!)}`} className={lineBtn}>
                    Talk to us first
                  </Link>
                </div>
                {!prices.bookable && <p className="m-0 mt-3 text-[13.5px] text-muted">Treatment packages aren&apos;t open for booking yet. You can still build a plan and talk to us first.</p>}
                <div className="mt-3.5 flex justify-between gap-3 rounded-[14px] bg-tint px-4 py-3.5 text-sm text-muted">
                  <span>Consultation (optional)</span>
                  <b className="font-semibold text-ink tabular-nums">{money(prices.virtualNgn)}</b>
                </div>
              </div>
            </div>
          </Reveal>
        </section>
      )}

      {/* Eligibility */}
      <section className="bg-bg px-6 pb-24 max-md:px-4 max-md:pb-16">
        <Reveal className="mx-auto grid max-w-295 grid-cols-2 gap-16 max-md:grid-cols-1 max-md:gap-10">
          {[
            { t: "Who can apply", dot: "bg-[#21ba9b]", items: ["Both partners carry the sickle cell gene", "Female partner aged 35 or under", "Any country. Treatment in Abuja"] },
            { t: "Quoted separately", dot: "bg-[#d4f15a]", items: ["Travel and accommodation", "Extra procedures", "Extra cycles"] },
          ].map((e) => (
            <div key={e.t}>
              <h3 className="m-0 border-b-[1.5px] border-ink pb-4 font-heading text-[26px] font-bold tracking-[-0.03em] text-ink">{e.t}</h3>
              <ul className="m-0 list-none p-0">
                {e.items.map((i) => (
                  <li key={i} className="flex gap-3.5 border-b border-line py-4">
                    <span className={`mt-2.25 size-2 shrink-0 rounded-full ${e.dot}`} />
                    {i}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Reveal>
      </section>

      {/* Payment steps */}
      <section id="paying" className="bg-band px-6 py-24 max-md:px-4 max-md:py-16">
        <Reveal className="mx-auto max-w-295">
          <h2 className={`${h2} max-w-[16ch]`}>One payment, no instalments</h2>
          <ol className="m-0 mt-12 grid list-none grid-cols-4 gap-4 p-0 max-lg:grid-cols-2 max-md:grid-cols-1">
            {PAY_STEPS.map((s) => (
              <li key={s.n} className="flex flex-col gap-2 rounded-3xl bg-card p-6.5">
                <span className="flex size-10 items-center justify-center rounded-full text-[15px] font-bold text-ink shadow-[inset_0_0_0_1.5px_var(--color-ink)]">{s.n}</span>
                <h3 className="m-0 mt-3.5 font-heading text-[21px] font-semibold tracking-[-0.02em] text-ink">{s.t}</h3>
                <p className="m-0 text-[15px]">{s.d}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </section>

      {/* Questions */}
      <section className="bg-bg px-6 py-24 max-md:px-4 max-md:py-16">
        <Reveal className="mx-auto grid max-w-295 grid-cols-[0.8fr_1.2fr] gap-12 max-lg:grid-cols-1">
          <h2 className={h2}>Payment questions</h2>
          <div className="border-t-[1.5px] border-ink">
            {FAQS.map((f) => (
              <details key={f.q} className="group border-b border-line">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 py-5.5 text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span aria-hidden="true" className="relative size-4 shrink-0">
                    <span className="absolute inset-x-0 top-1.75 h-0.5 rounded-sm bg-ink" />
                    <span className="absolute inset-y-0 left-1.75 w-0.5 rounded-sm bg-ink transition-[transform,opacity] duration-300 group-open:rotate-90 group-open:opacity-0" />
                  </span>
                </summary>
                <p className="m-0 pr-10 pb-5.5">{f.a}</p>
              </details>
            ))}
          </div>
        </Reveal>
      </section>

      {/* Closing */}
      <section className="bg-bg px-6 pb-24 max-md:px-4 max-md:pb-16">
        <Reveal className="mx-auto flex max-w-295 flex-wrap items-center justify-between gap-6 rounded-[40px] bg-[#21ba9b] p-16 max-md:rounded-[28px] max-md:px-6 max-md:py-9">
          <h2 className={`${h2} text-[#0a0d12]`}>Ready to start?</h2>
          <button type="button" onClick={book} className={`${pillBase} bg-[#0a0d12] text-white hover:bg-black`}>
            Book counselling
          </button>
        </Reveal>
      </section>
    </>
  );
}
