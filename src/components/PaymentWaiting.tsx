"use client";

// Shown over the booking page while the payment page is open in another tab. The page checks by itself, and the buttons check or open it again.
export default function PaymentWaiting({ url, opened, checking, onCheck, onClose }: { url: string; opened: boolean; checking: boolean; onCheck: () => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-60 grid place-items-center bg-black/35 p-4 backdrop-blur-[3px]">
      <div role="dialog" aria-modal="true" aria-labelledby="pay-wait-title" className="book-rise w-full max-w-[460px] rounded-[28px] bg-card p-8 text-center text-ink shadow-[0_24px_80px_-16px_rgba(0,0,0,0.45)] max-sm:p-6">
        <span aria-hidden="true" className="mx-auto block size-12 animate-spin rounded-full border-[3px] border-line border-t-[#21ba9b] motion-reduce:animate-none" />
        <h2 id="pay-wait-title" className="m-0 mt-5 font-heading text-fl-h2 leading-[1.1] font-semibold tracking-tight">
          Complete your payment
        </h2>
        <p className="m-0 mt-3 text-fl-lead leading-[1.6] text-muted">
          {opened ? "The payment page opened in a new tab. Pay there, then come back to this tab: it updates by itself." : "Your browser blocked the new tab. Open the payment page below, pay there, then come back to this tab."}
        </p>
        <div className="mt-6 grid gap-2.5">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center justify-center rounded-full bg-[#21ba9b] px-6 text-[15px] font-semibold text-[#0a0d12] no-underline transition-colors duration-200 hover:bg-[#2ccfae]"
          >
            {opened ? "Open the payment page again" : "Open the payment page"}
          </a>
          <button
            type="button"
            onClick={onCheck}
            disabled={checking}
            className="inline-flex h-12 cursor-pointer items-center justify-center rounded-full px-6 text-[15px] font-semibold text-ink shadow-[inset_0_0_0_1.5px_var(--color-ink)] transition-colors duration-200 hover:bg-ink hover:text-bg disabled:cursor-wait disabled:opacity-60"
          >
            {checking ? "Checking..." : "I've paid, check now"}
          </button>
          <button type="button" onClick={onClose} className="cursor-pointer py-2 text-[14px] font-semibold text-muted underline underline-offset-4 hover:text-ink">
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
