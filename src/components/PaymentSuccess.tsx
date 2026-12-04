"use client";

import Link from "next/link";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import type { PaymentStatus } from "@/lib/imsa/types";
import { watLabel } from "@/lib/imsa/map";

// Shown on our own page once the payment has gone through (the payment page itself opens in another tab).
// Every size is in em from one font size that follows the screen height (and the width on phones), so the whole page fits without scrolling.
export default function PaymentSuccess({ status, reference, email, onHome }: { status: PaymentStatus; reference: string; firstName?: string; email: string; onHome: () => void }) {
  const virtual = status.purchaseType !== "full_package";
  const confirmed = virtual && !!status.confirmedFor;
  const title = confirmed ? `You're booked for ${watLabel(status.confirmedFor as string)}.` : "Payment received. Our team will confirm your appointment.";
  const body = confirmed
    ? "Your consultation is confirmed. The doctor will send a joining link before the session."
    : virtual
      ? "We'll email you shortly to confirm your consultation time."
      : "We'll email you to confirm your first visit at IMSA, Abuja, based on the date you suggested.";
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
    <div className="booking-scope book-fade flex h-dvh flex-col overflow-hidden bg-band font-sans text-[min(1.5rem,calc((100dvh-6.5rem)/38))] text-muted max-md:text-[min(1.1rem,calc((100dvh-6.5rem)/52),3.7vw)]">
      {/* The same header as the booking page. */}
      <header className="shrink-0 px-6 pt-4 max-sm:px-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 rounded-full bg-card py-[clamp(0.375rem,0.25rem+0.4vw,0.625rem)] pr-[clamp(0.375rem,0.3rem+0.3vw,0.75rem)] pl-6 [--icon-btn:clamp(2.25rem,1.95rem+0.9vw,2.75rem)] shadow-[0_1px_2px_rgba(16,24,40,0.04)] ring-1 ring-line/60 max-sm:pl-4">
          <Link
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onHome();
            }}
            aria-label="AwaDoc home"
            className="flex items-center gap-3"
          >
            <Logo className="h-7 w-auto max-sm:h-5" />
            <span aria-hidden="true" className="h-5 w-px bg-line" />
            <span className="text-fl-small font-semibold text-muted max-sm:hidden">Genomics booking</span>
          </Link>
          <div className="flex items-center gap-2">
            <a
              href="mailto:genomics@awadoc.com"
              className="inline-flex h-(--icon-btn) items-center rounded-full border border-line px-[clamp(0.75rem,0.6rem+0.5vw,1.25rem)] text-fl-small font-semibold text-ink no-underline transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              Help
            </a>
            <button
              type="button"
              onClick={onHome}
              aria-label="Back to the home page"
              className="grid size-(--icon-btn) cursor-pointer place-items-center rounded-full border border-line transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4.5" aria-hidden="true">
                <path d="M3 10.5 12 3l9 7.5" />
                <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
              </svg>
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 items-stretch px-6 pt-4 pb-4 max-sm:px-3">
        <div role="status" aria-live="polite" className="mx-auto grid h-full w-full max-w-5xl grid-cols-[minmax(0,1fr)] content-center justify-items-center gap-[1.5em] text-center overflow-hidden rounded-[1.4em] bg-card p-[1.6em] max-md:p-[1.2em]">
          <div className="relative size-[4.6em]">
            <span aria-hidden="true" className="ps-ring absolute inset-0 rounded-full border-2 border-brand" />
            <span aria-hidden="true" className="ps-ring two absolute inset-0 rounded-full border-2 border-[#d4f15a]" />
            <span aria-hidden="true" className="ps-badge absolute inset-0 grid place-items-center rounded-full bg-brand text-[#0a0d12] shadow-[0_0_0_0.5em_var(--color-tint)]">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="size-[52%]">
                <path className="ps-tick" d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
          </div>
          <div className="grid justify-items-center gap-[0.8em]">
            <h1 className="m-0 max-w-[26em] font-heading text-[2.4em] leading-[1.1] font-bold tracking-tight text-ink">{title}</h1>
            <p className="m-0 max-w-[40em] text-[1.05em] leading-[1.55] font-medium">{body}</p>
          </div>

          <div className="flex w-full items-center justify-between gap-[1em] rounded-[1em] bg-band px-[1.1em] py-[0.9em] text-left">
            <span className="text-[0.9em] font-semibold">Booking number</span>
            <span className="font-mono text-[1em] font-bold text-ink">{reference}</span>
          </div>

          <div className="grid w-full gap-[0.8em]">
            <h2 className="m-0 font-heading text-[1.25em] font-bold tracking-[-0.02em] text-ink">What happens next</h2>
            <ol className="m-0 grid list-none grid-cols-3 gap-[0.6em] p-0 max-md:grid-cols-1 max-md:gap-[0.4em]">
              {steps.map((s, i) => (
                <li key={s.n} className="flex items-start gap-[0.7em] rounded-[1.1em] border border-line p-[0.9em] text-left max-md:p-[0.6em]">
                  <span className={`inline-flex size-[1.9em] flex-none items-center justify-center rounded-full text-[0.8em] font-bold ${i === 0 ? "bg-brand text-[#0a0d12]" : "bg-band text-ink"}`}>{s.n}</span>
                  <span className="leading-tight">
                    <b className="block text-[0.95em] font-bold text-ink">{s.t}</b>
                    <span className="text-[0.8em] leading-snug">{s.d}</span>
                  </span>
                </li>
              ))}
            </ol>
          </div>

          {email && (
            <p className="m-0 text-[0.85em] font-medium">
              We&apos;ve emailed your confirmation to <b className="font-semibold text-ink">{email}</b>, with a link back to this booking.
            </p>
          )}
          <div>
            <button
              type="button"
              onClick={onHome}
              className="inline-flex h-[3em] cursor-pointer items-center rounded-full border border-line px-[1.6em] text-[0.95em] font-semibold text-ink transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              Back to home
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
