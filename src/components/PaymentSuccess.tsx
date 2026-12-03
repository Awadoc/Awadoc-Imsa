"use client";

import Link from "next/link";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import type { PaymentStatus } from "@/lib/imsa/types";
import { watLabel } from "@/lib/imsa/map";

const EMAIL = "genomics@awadoc.com";
const BIT_COLOURS = ["#21ba9b", "#d4f15a", "#9aa6f0", "#f4a27e"];
// Twelve specks that fly out from the badge: their direction and spin are fixed, so the burst looks the same every time.
const BITS = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  const d = 70 + (i % 3) * 16;
  return { dx: `${Math.round(Math.cos(a) * d)}px`, dy: `${Math.round(Math.sin(a) * d)}px`, r: `${(i * 47) % 360}deg`, bg: BIT_COLOURS[i % 4], round: i % 2 === 1 };
});

const APPOINTMENT: Record<PaymentStatus["appointmentStatus"], string> = {
  awaiting_payment: "Waiting for payment",
  confirmed: "Confirmed",
  awaiting_confirmation: "Our care team will confirm it",
  scheduling_required: "Please choose another time",
  awaiting_scheduling: "Our care team will arrange it",
};

const link = "font-semibold text-[#21ba9b] underline decoration-[1.5px] underline-offset-4 transition-colors hover:text-brand-hover";

// Shown on our own page once the payment has gone through (the payment page itself opens in another tab).
export default function PaymentSuccess({ status, reference, firstName, email, onHome }: { status: PaymentStatus; reference: string; firstName: string; email: string; onHome: () => void }) {
  const virtual = status.purchaseType !== "full_package";
  const amount = status.pricing.amountMinor / 100;
  const when = status.confirmedFor ?? status.preferredAt;
  const rows: [string, string][] = [
    ["Booking", virtual ? "Virtual consultation" : "Full treatment package"],
    ["Appointment", APPOINTMENT[status.appointmentStatus] ?? status.appointmentStatus],
    [status.confirmedFor ? "Confirmed for" : "Preferred time", when ? watLabel(when) : "To be agreed"],
    ["Date paid", new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })],
  ];
  const steps = virtual
    ? [
        { n: "1", t: "Check your email", d: "Your receipt and next steps." },
        { n: "2", t: "We confirm your time", d: "Your consultation slot, by email." },
        { n: "3", t: "Meet your specialist", d: "Online, from wherever you are." },
      ]
    : [
        { n: "1", t: "Check your email", d: "Your receipt and next steps." },
        { n: "2", t: "We contact you", d: "To book your genotype test." },
        { n: "3", t: "Treatment", d: "We book and guide you in Abuja." },
      ];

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
          <div className="relative mx-auto size-24">
            <span aria-hidden="true" className="ps-ring absolute inset-0 rounded-full border-2 border-[#21ba9b]" />
            <span aria-hidden="true" className="ps-ring two absolute inset-0 rounded-full border-2 border-[#d4f15a]" />
            {BITS.map((b, i) => (
              <span key={i} aria-hidden="true" className="ps-bit" style={{ "--dx": b.dx, "--dy": b.dy, "--r": b.r, background: b.bg, borderRadius: b.round ? "999px" : "2px" } as React.CSSProperties} />
            ))}
            <span className="ps-badge absolute inset-0 grid place-items-center rounded-full bg-[#21ba9b] shadow-[0_0_0_10px_var(--color-tint)]">
              <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#0a0d12" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path className="ps-tick" d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
          </div>

          <span className="ps-up mt-[30px] inline-flex h-7 items-center rounded-full bg-tint px-3 text-xs font-semibold tracking-[0.08em] text-accent uppercase" style={{ animationDelay: "0.35s" }}>
            Payment received
          </span>
          <h1 className="ps-up m-0 mt-4 font-heading text-fl-h2 leading-[1.1] font-semibold tracking-tight text-ink" style={{ animationDelay: "0.35s" }}>
            Success! You&apos;re all set.
          </h1>
          <p className="ps-up m-0 mx-auto mt-4 max-w-[46ch] text-fl-lead leading-[1.6]" style={{ animationDelay: "0.48s" }}>
            Thank you{firstName ? `, ${firstName}` : ""}. {virtual ? "We'll email you shortly to confirm your consultation time." : "We'll contact you by email right away to book your genotype test."}
            {email && (
              <>
                {" "}
                Your receipt is on its way to <b className="font-semibold text-ink">{email}</b>.
              </>
            )}
          </p>

          <div className="ps-up mt-8 rounded-3xl bg-band p-6 text-left max-md:px-[18px] max-md:py-5" style={{ animationDelay: "0.6s" }}>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b-[1.5px] border-ink pb-[18px]">
              <span>
                <span className="block text-[13px] text-muted">Amount paid</span>
                <b className="font-heading text-[clamp(1.875rem,1.6rem+1.2vw,2.25rem)] leading-[1.1] font-bold tracking-[-0.04em] text-ink tabular-nums">
                  <span className="font-sans">₦</span>
                  {amount.toLocaleString("en-US")}
                </b>
              </span>
              {reference && (
                <span className="inline-flex h-[34px] items-center gap-2 rounded-full border border-line bg-card px-3.5 text-[13px] font-semibold text-ink tabular-nums">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="text-accent">
                    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6" />
                  </svg>
                  {reference}
                </span>
              )}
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
            <h2 className="m-0 mb-3.5 font-heading text-xl font-semibold tracking-[-0.02em] text-ink">What happens next</h2>
            <ol className="m-0 grid list-none grid-cols-3 gap-2.5 p-0 max-md:grid-cols-1">
              {steps.map((s, i) => (
                <li key={s.n} className="flex items-start gap-3 rounded-[18px] border border-line p-4">
                  <span className={`inline-flex size-[30px] flex-none items-center justify-center rounded-full text-[13px] font-bold ${i === 0 ? "bg-[#21ba9b] text-[#0a0d12]" : "bg-band text-ink"}`}>{s.n}</span>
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
              onClick={onHome}
              className="inline-flex h-[52px] cursor-pointer items-center rounded-full bg-[#0a0d12] px-7 text-[15px] font-semibold text-white transition-[background-color,transform] duration-200 hover:bg-black active:scale-[0.97] in-data-[theme=dark]:bg-[#f2f4f7] in-data-[theme=dark]:text-[#0a0d12]"
            >
              Back to home
            </button>
            <a href={`mailto:${EMAIL}`} className="inline-flex h-[52px] items-center rounded-full px-7 text-[15px] font-semibold text-ink no-underline shadow-[inset_0_0_0_1.5px_var(--color-ink)] transition-colors duration-200 hover:bg-ink hover:text-bg">
              Email us
            </a>
          </div>
          <p className="ps-up m-0 mt-[18px] text-[13.5px] text-muted" style={{ animationDelay: "0.72s" }}>
            No email within a few minutes? Check your spam folder or write to{" "}
            <a href={`mailto:${EMAIL}`} className={link}>
              {EMAIL}
            </a>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
