"use client";

import Link from "next/link";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";

const EMAIL = "genomics@awadoc.com";
const link = "font-semibold text-[#21ba9b] underline decoration-[1.5px] underline-offset-4 transition-colors hover:text-brand-hover";
const STEPS = [
  { n: "1", t: "Check your card", d: "Card details, balance and limit." },
  { n: "2", t: "Pay another way", d: "Another card, bank transfer or USSD." },
  { n: "3", t: "Call your bank", d: "Ask them to allow the payment." },
];

// Shown on our own page when the payment did not go through (the payment tab was closed and nothing arrived). The plan is still saved, so "Try again"
// opens the payment page again. If the payment turns out to have gone through after all, the page swaps to the success screen by itself.
export default function PaymentFailed({
  amountMinor,
  reference,
  firstName,
  rows,
  busy,
  onRetry,
  onHome,
}: {
  amountMinor: number;
  reference: string;
  firstName: string;
  rows: [string, string][];
  busy: boolean;
  onRetry: () => void;
  onHome: () => void;
}) {
  const amount = amountMinor / 100;
  return (
    <div data-page className="home-nohemi book-fade flex min-h-dvh flex-col bg-tint font-sans text-muted">
      <header className="px-6 pt-4 max-sm:px-3">
        <div className="mx-auto flex h-16 max-w-[1180px] items-center justify-between rounded-full bg-card px-[22px] ring-1 ring-line/60">
          <Link href="/" onClick={(e) => { e.preventDefault(); onHome(); }} aria-label="AwaDoc home">
            <Logo className="h-8 w-auto max-sm:h-7" />
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <main className="px-6 pt-10 pb-24 max-md:px-4 max-md:pt-6 max-md:pb-16">
        <div role="status" aria-live="polite" className="relative mx-auto max-w-[760px] overflow-hidden rounded-[36px] bg-card px-14 pt-14 pb-11 text-center max-md:rounded-[28px] max-md:px-5 max-md:pt-10 max-md:pb-8">
          <div className="ps-shake relative mx-auto size-24">
            <span aria-hidden="true" className="ps-ring absolute inset-0 rounded-full border-2 border-[#d92d20] in-data-[theme=dark]:border-[#f97066]" />
            <span className="ps-badge absolute inset-0 grid place-items-center rounded-full bg-[#d92d20] shadow-[0_0_0_10px_#fef3f2] in-data-[theme=dark]:bg-[#f97066] in-data-[theme=dark]:shadow-[0_0_0_10px_#3a1c1a]">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
                <path className="ps-tick" d="M7 7l10 10M17 7L7 17" />
              </svg>
            </span>
          </div>

          <span className="ps-up mt-[30px] inline-flex h-7 items-center rounded-full bg-[#fef3f2] px-3 text-xs font-semibold tracking-[0.08em] text-[#d92d20] uppercase in-data-[theme=dark]:bg-[#3a1c1a] in-data-[theme=dark]:text-[#f97066]" style={{ animationDelay: "0.35s" }}>
            Payment failed
          </span>
          <h1 className="ps-up m-0 mt-4 font-heading text-fl-h2 leading-[1.1] font-semibold tracking-tight text-ink" style={{ animationDelay: "0.35s" }}>
            Payment didn&apos;t go through
          </h1>
          <p className="ps-up m-0 mx-auto mt-4 max-w-[46ch] text-fl-lead leading-[1.6]" style={{ animationDelay: "0.48s" }}>
            Don&apos;t worry{firstName ? `, ${firstName}` : ""}. Your plan is saved, so you can try again in a moment or pay another way.
          </p>

          <div className="ps-up mt-8 rounded-3xl bg-band p-6 text-left max-md:px-[18px] max-md:py-5" style={{ animationDelay: "0.6s" }}>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b-[1.5px] border-ink pb-[18px]">
              <span>
                <span className="block text-[13px] text-muted">Amount due</span>
                <b className="font-heading text-[clamp(1.875rem,1.6rem+1.2vw,2.25rem)] leading-[1.1] font-bold tracking-[-0.04em] text-ink tabular-nums">
                  <span className="font-sans">₦</span>
                  {amount.toLocaleString("en-US")}
                </b>
              </span>
              {reference && (
                <span className="inline-flex h-[34px] items-center gap-2 rounded-full border border-line bg-card px-3.5 text-[13px] font-semibold text-ink tabular-nums">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-muted">
                    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" />
                  </svg>
                  {reference}
                </span>
              )}
            </div>
            <div className="mt-4 flex items-start gap-3 rounded-2xl bg-[#fef3f2] px-4 py-3.5 text-sm leading-normal text-[#912018] in-data-[theme=dark]:bg-[#3a1c1a] in-data-[theme=dark]:text-[#fecdca]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="mt-0.5 shrink-0">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 7v6M12 16.5v.5" />
              </svg>
              <span>
                <b className="font-semibold">We haven&apos;t received your payment.</b> This often happens when a bank declines a large or international payment.
              </span>
            </div>
            <dl className="m-0 grid grid-cols-2 gap-x-6 max-md:grid-cols-1">
              {rows.map(([k, v]) => (
                <div key={k} className="border-b border-line py-3.5">
                  <dt className="text-[13px] text-muted">{k}</dt>
                  <dd className="m-0 mt-[3px] font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="ps-up mt-7 text-left" style={{ animationDelay: "0.72s" }}>
            <h2 className="m-0 mb-3.5 font-heading text-xl font-semibold tracking-[-0.02em] text-ink">Things to try</h2>
            <ol className="m-0 grid list-none grid-cols-3 gap-2.5 p-0 max-md:grid-cols-1">
              {STEPS.map((s, i) => (
                <li key={s.n} className="flex items-start gap-3 rounded-[18px] border border-line p-4">
                  <span className={`inline-flex size-[30px] flex-none items-center justify-center rounded-full text-[13px] font-bold ${i === 0 ? "bg-[#0a0d12] text-white in-data-[theme=dark]:bg-[#f2f4f7] in-data-[theme=dark]:text-[#0a0d12]" : "bg-band text-ink"}`}>{s.n}</span>
                  <span>
                    <b className="block text-[14.5px] text-ink">{s.t}</b>
                    <span className="text-[13px] leading-normal">{s.d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>

          <div className="ps-up mt-8 flex flex-wrap justify-center gap-3" style={{ animationDelay: "0.72s" }}>
            <button
              type="button"
              onClick={onRetry}
              disabled={busy}
              className="inline-flex h-[52px] cursor-pointer items-center gap-2 rounded-full bg-[#0a0d12] px-7 text-[15px] font-semibold text-white transition-[background-color,transform] duration-200 hover:bg-black active:scale-[0.97] disabled:cursor-wait disabled:opacity-60 in-data-[theme=dark]:bg-[#f2f4f7] in-data-[theme=dark]:text-[#0a0d12]"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 103-6.7L3 8M3 3v5h5" />
              </svg>
              {busy ? "Opening payment..." : "Try again"}
            </button>
            <Link href="/pricing" className="inline-flex h-[52px] items-center rounded-full px-7 text-[15px] font-semibold text-ink no-underline shadow-[inset_0_0_0_1.5px_var(--color-ink)] transition-colors duration-200 hover:bg-ink hover:text-bg">
              Back to pricing
            </Link>
          </div>
          <p className="ps-up m-0 mt-[18px] text-[13.5px] text-muted" style={{ animationDelay: "0.72s" }}>
            If money left your account, email{" "}
            <a href={`mailto:${EMAIL}`} className={link}>
              {EMAIL}
            </a>{" "}
            with your reference and we&apos;ll sort it out.
          </p>
        </div>
      </main>
    </div>
  );
}
