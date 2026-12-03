"use client";

import Link from "next/link";
import { useState } from "react";
import { useLandingPrices } from "@/components/PricesProvider";
import { formatPrice } from "@/lib/currency";
import { planCost, type PlanChoice } from "@/lib/pricingPlan";
import { useCurrencyStore } from "@/store/useCurrencyStore";

const EMAIL = "genomics@awadoc.com";
const GENOTYPES = ["AS", "SS", "AC", "SC", "AA", "Not sure"];
const SLOTS = ["Morning", "Afternoon", "Evening"];
const PERKS = ["A specialist explains PGT-M and your options", "Online, from any country", "No payment until we confirm your time"];

type Errors = Record<string, string | true>;

const label = "text-sm font-semibold text-ink";
const input =
  "w-full h-[52px] rounded-[14px] border-[1.5px] bg-tint/70 px-4 text-[15.5px] font-medium text-ink outline-none transition-colors duration-200 focus:border-brand focus:bg-card";
const pillInk =
  "inline-flex h-[54px] cursor-pointer items-center rounded-full bg-[#0a0d12] px-[30px] text-[15px] font-semibold text-white no-underline transition-[background-color,transform] duration-200 hover:bg-black active:scale-[0.97] in-data-[theme=dark]:bg-[#f2f4f7] in-data-[theme=dark]:text-[#0a0d12]";

// "Talk to us first": a short form for a consultation with a specialist. It is sent as an email to the care team (the person presses send in their mail
// app), and the plan chosen on the pricing page is shown beside it.
export default function ConsultationPage({ plan }: { plan: PlanChoice }) {
  const currency = useCurrencyStore((s) => s.currency);
  const prices = useLandingPrices();
  const [errors, setErrors] = useState<Errors>({});
  const [consentBad, setConsentBad] = useState(false);
  const [done, setDone] = useState(false);

  const money = (ngn: number) => {
    const p = formatPrice(ngn, currency);
    return (
      <>
        <span className="font-sans">{p.symbol}</span>
        {p.digits}
      </>
    );
  };
  const cost = prices ? planCost(prices.packageNgn, plan) : null;

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const v = (n: string) => String(fd.get(n) ?? "").trim();
    const err: Errors = {};
    for (const n of ["name", "partner", "phone", "country", "genotype1", "genotype2", "date"]) if (!v(n)) err[n] = true;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v("email"))) err.email = "Enter an email like name@example.com";
    const age = parseInt(v("age"), 10);
    if (!v("age")) err.age = true;
    else if (age > 35) err.age = "Only for women 35 or under.";
    else if (age < 18) err.age = "Enter an age of 18 or over.";
    const noConsent = !fd.get("consent");
    if (Object.keys(err).length || noConsent) {
      setErrors(err);
      setConsentBad(noConsent);
      return;
    }
    setErrors({});
    setConsentBad(false);
    const planLine = cost ? `${cost.plan.name}, ${cost.egg.title}${cost.egg.sub ? ` (${cost.egg.sub.toLowerCase()})` : ""}, ${plan.med ? "with" : "without"} medication` : "";
    const body = [
      "Consultation request",
      "",
      `Name: ${v("name")}`,
      `Partner: ${v("partner")}`,
      `Email: ${v("email")}`,
      `WhatsApp: ${v("phone")}`,
      `Country: ${v("country")}`,
      `Genotypes: ${v("genotype1")} and ${v("genotype2")}`,
      `Female partner's age: ${v("age")}`,
      `Preferred date: ${v("date")}, ${v("slot")} (Nigeria time)`,
      v("notes") ? `Notes: ${v("notes")}` : "",
      planLine ? `Plan: ${planLine}` : "",
    ]
      .filter((l, i, a) => l !== "" || a[i - 1] !== "")
      .join("\n");
    window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent("Consultation request")}&body=${encodeURIComponent(body)}`;
    setDone(true);
    window.scrollTo({ top: 0 });
  }

  const field = (id: string, text: string, opts: { type?: string; ac?: string; ph?: string; span?: boolean; hint?: string; optional?: boolean } = {}) => {
    const bad = errors[id];
    return (
      <div className={`grid min-w-0 gap-[7px] ${opts.span ? "sm:col-span-2" : ""}`}>
        <label htmlFor={`f-${id}`} className={label}>
          {text}
          {opts.optional && <span className="font-normal text-muted"> (optional)</span>}
        </label>
        <input id={`f-${id}`} name={id} type={opts.type ?? "text"} autoComplete={opts.ac ?? "off"} placeholder={opts.ph} aria-invalid={!!bad} className={`${input} ${bad ? "border-[#b3261e] bg-[#fff5f4] in-data-[theme=dark]:bg-[#2a1716]" : "border-transparent"}`} />
        {(bad || opts.hint) && <span className={`text-[13px] ${bad ? "text-[#b3261e] in-data-[theme=dark]:text-[#f97066]" : "text-muted"}`}>{bad ? (bad === true ? opts.hint || "Fill this in." : bad) : opts.hint}</span>}
      </div>
    );
  };
  const select = (id: string, text: string) => {
    const bad = errors[id];
    return (
      <div className="grid min-w-0 gap-[7px]">
        <label htmlFor={`f-${id}`} className={label}>
          {text}
        </label>
        <select id={`f-${id}`} name={id} defaultValue="" aria-invalid={!!bad} className={`${input} ${bad ? "border-[#b3261e]" : "border-transparent"}`}>
          <option value="">Choose</option>
          {GENOTYPES.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        {bad && <span className="text-[13px] text-[#b3261e] in-data-[theme=dark]:text-[#f97066]">Fill this in.</span>}
      </div>
    );
  };
  const legend = "m-0 mb-0.5 font-heading text-[clamp(1.125rem,1rem+0.55vw,1.375rem)] font-semibold tracking-[-0.02em] text-ink sm:col-span-2";
  const group = "grid min-w-0 grid-cols-2 gap-x-4 gap-y-[18px] max-sm:grid-cols-1";

  return (
    <main className="px-6 pt-10 pb-24 max-md:px-4 max-md:pt-6 max-md:pb-[72px]">
      <div className="mx-auto grid max-w-[1180px] grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] items-start gap-7 [grid-template-areas:'head_sum''form_sum'] max-lg:grid-cols-1 max-lg:gap-5 max-lg:[grid-template-areas:'head''form''sum']">
        {!done && (
          <div className="book-rise min-w-0 [grid-area:head]">
            <Link
              href="/pricing"
              className="mb-6 inline-flex h-11 items-center gap-2.5 rounded-full bg-card py-1 pr-5 pl-1 text-[15px] font-semibold text-ink no-underline shadow-[0_1px_2px_rgba(16,24,40,0.06)] transition-[box-shadow,transform] duration-200 hover:-translate-y-px hover:shadow-[0_6px_16px_-6px_rgba(16,24,40,0.2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              <span className="grid size-9 place-items-center rounded-full bg-[#21ba9b] text-[#0a0d12]">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M15 6l-6 6 6 6" />
                </svg>
              </span>
              Back to pricing
            </Link>
            <h1 className="m-0 font-heading text-fl-h2 leading-[1.1] font-semibold tracking-tight text-ink">Book your consultation</h1>
            <p className="m-0 mt-3.5 max-w-[46ch] text-fl-lead leading-[1.6]">A short online session with a specialist.</p>
          </div>
        )}

        <div className="min-w-0 [grid-area:form]">
          {!done ? (
            <form onSubmit={submit} noValidate className="book-rise rounded-[32px] bg-card p-9 max-lg:rounded-3xl max-lg:px-[18px] max-lg:py-6" style={{ animationDelay: "140ms" }}>
              <fieldset className={`m-0 border-0 p-0 ${group}`}>
                <h2 className={legend}>About you</h2>
                {field("name", "Your full name", { ac: "name" })}
                {field("partner", "Partner’s full name")}
                {field("email", "Email", { type: "email", ac: "email" })}
                {field("phone", "WhatsApp number", { type: "tel", ac: "tel", ph: "+234" })}
                {field("country", "Country you live in", { ac: "country-name", span: true })}
              </fieldset>

              <fieldset className={`mt-[30px] border-0 border-t border-line p-0 pt-[30px] ${group}`}>
                <h2 className={legend}>Your genotypes</h2>
                {select("genotype1", "Your genotype")}
                {select("genotype2", "Partner’s genotype")}
                {field("age", "Female partner’s age", { type: "number", span: true, hint: "35 or under." })}
              </fieldset>

              <fieldset className={`mt-[30px] border-0 border-t border-line p-0 pt-[30px] ${group}`}>
                <h2 className={legend}>When?</h2>
                {field("date", "Preferred date", { type: "date" })}
                <div className="grid min-w-0 gap-[7px]">
                  <span className={label}>
                    Preferred time<span className="font-normal text-muted"> (Nigeria time)</span>
                  </span>
                  <div role="radiogroup" aria-label="Preferred time" className="flex flex-wrap gap-2">
                    {SLOTS.map((s, i) => (
                      <label key={s} className="relative cursor-pointer">
                        <input type="radio" name="slot" value={s} defaultChecked={i === 0} className="peer sr-only" />
                        <span className="block rounded-xl bg-tint/70 px-4 py-3 text-[14.5px] font-medium text-ink transition-[background-color,box-shadow,color] duration-200 peer-checked:bg-card peer-checked:font-semibold peer-checked:text-accent peer-checked:shadow-[inset_0_0_0_1.5px_#21ba9b] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">{s}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="grid min-w-0 gap-[7px] sm:col-span-2">
                  <label htmlFor="f-notes" className={label}>
                    Notes<span className="font-normal text-muted"> (optional)</span>
                  </label>
                  <textarea id="f-notes" name="notes" className="min-h-[100px] w-full resize-y rounded-[14px] border-[1.5px] border-transparent bg-tint/70 px-4 py-3.5 text-[15.5px] font-medium text-ink outline-none transition-colors duration-200 focus:border-brand focus:bg-card" />
                </div>
                <label className={`flex cursor-pointer items-start gap-3 text-sm sm:col-span-2 ${consentBad ? "text-[#b3261e] in-data-[theme=dark]:text-[#f97066]" : "text-muted"}`}>
                  <input type="checkbox" name="consent" className="mt-[3px] size-[18px] flex-none accent-[#12806a]" />
                  <span>AwaDoc can contact me and keep my details private.</span>
                </label>
              </fieldset>

              {(Object.keys(errors).length > 0 || consentBad) && (
                <div role="alert" className="mt-6 rounded-[14px] bg-[#fef3f2] px-4 py-3.5 text-sm text-[#b3261e] in-data-[theme=dark]:bg-[#3a1c1a] in-data-[theme=dark]:text-[#f97066]">
                  Check the highlighted fields.
                </div>
              )}
              <div className="mt-7 flex flex-wrap items-center gap-[18px]">
                <button type="submit" className={pillInk}>
                  Request booking
                </button>
                <small className="max-w-[34ch] text-[13.5px] text-muted">We’ll confirm your time and send a payment link.</small>
              </div>
            </form>
          ) : (
            <div role="status" className="book-rise rounded-[32px] bg-card p-[44px_36px] max-lg:rounded-3xl max-lg:px-[22px] max-lg:py-8">
              <div className="grid size-[60px] place-items-center rounded-full bg-[#21ba9b]">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0a0d12" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </div>
              <h2 className="m-0 mt-6 font-heading text-fl-h2 leading-[1.1] font-semibold tracking-tight text-ink">Almost done</h2>
              <p className="m-0 mt-3 max-w-[46ch] leading-[1.6]">Press send in your email app. We’ll confirm your time.</p>
              <div className="mt-[30px] flex flex-wrap gap-3">
                <Link href="/pricing" className={`${pillInk} h-[52px]`}>
                  Back to pricing
                </Link>
                <a href={`mailto:${EMAIL}`} className="inline-flex h-[52px] items-center rounded-full px-[26px] text-[15px] font-semibold text-ink no-underline shadow-[inset_0_0_0_1.5px_var(--color-ink)]">
                  Open email again
                </a>
              </div>
            </div>
          )}
        </div>

        {/* The plan */}
        <aside aria-label="Your plan" className="book-rise rounded-[32px] bg-[#0a0d12] p-[30px] text-white [grid-area:sum] in-data-[theme=dark]:ring-1 in-data-[theme=dark]:ring-line lg:sticky lg:top-24 max-lg:static max-lg:rounded-3xl max-lg:p-[22px]" style={{ animationDelay: "220ms" }}>
          <h2 className="m-0 font-heading text-[clamp(1.25rem,1.1rem+0.65vw,1.5rem)] font-semibold tracking-[-0.025em]">Your plan</h2>
          {!done && (
            <Link href="/pricing#builder" className="mt-1.5 inline-block text-sm font-semibold text-[#21ba9b] no-underline">
              Change plan
            </Link>
          )}
          {cost && (
            <div className="mt-[22px] rounded-[20px] bg-white/6 p-5">
              <b className="block font-heading text-xl font-semibold tracking-[-0.02em]">{cost.plan.name}</b>
              <p className="m-0 mt-1 text-sm text-[#a8b0bb]">
                {cost.egg.title}
                {cost.egg.sub ? ` (${cost.egg.sub.toLowerCase()})` : ""}, {plan.med ? "with" : "without"} medication
              </p>
              <div className="mt-4 font-heading text-[34px] leading-none font-bold tracking-[-0.04em] tabular-nums">
                {money(cost.total)}
                <small className="mt-1.5 block font-sans text-[13px] font-medium tracking-normal text-[#8a93a0]">Paid later</small>
              </div>
            </div>
          )}
          {prices && (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-[20px] bg-[#21ba9b] px-5 py-[18px] text-[#0a0d12]">
              <span className="text-[15px] font-semibold">
                Consultation
                <small className="block text-[13px] font-medium opacity-75">Paid after we confirm</small>
              </span>
              <b className="font-heading text-2xl font-semibold tracking-[-0.03em] tabular-nums">{money(prices.virtualNgn)}</b>
            </div>
          )}
          <ul className="m-0 mt-[22px] grid list-none gap-3 p-0 text-[14.5px] text-[#c9ced6]">
            {PERKS.map((p) => (
              <li key={p} className="flex gap-3">
                <span className="mt-2 size-[7px] flex-none rounded-full bg-[#21ba9b]" />
                {p}
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </main>
  );
}
