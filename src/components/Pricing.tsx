import Link from "next/link";

// The home page's price card: a dark card that opens the pricing page. The receipt is a placeholder (shimmering lines and a masked total): the real
// amounts, which come from the booking service, are on the pricing page.

// Each row is two hand-drawn looking scribbles standing in for a line item and its price: the number is how many waves long each one is.
const ROWS: [number, number][] = [
  [13, 6],
  [9, 7],
  [15, 6],
  [11, 5],
  [16, 4],
];

function Scribble({ waves }: { waves: number }) {
  const path = `M2 7 q4 -7 8 0${" t8 0".repeat(waves - 1)}`;
  return (
    <svg width={waves * 8 + 4} height="14" viewBox={`0 0 ${waves * 8 + 4} 14`} fill="none" stroke="#c4cad2" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="max-w-[60%] shrink-0">
      <path d={path} />
    </svg>
  );
}

export default function Pricing() {
  return (
    <section id="pricing" aria-label="Pricing" className="bg-tint px-6 py-24 max-md:px-4 max-md:py-16">
      <Link
        href="/pricing"
        className="price-card relative mx-auto grid max-w-5xl grid-cols-[1.2fr_0.8fr] items-center gap-6 overflow-hidden rounded-[40px] bg-[#0a0d12] px-[88px] py-[80px] text-white no-underline focus-visible:outline-[2.5px] focus-visible:outline-offset-4 focus-visible:outline-brand max-md:grid-cols-1 max-md:rounded-[32px] max-md:px-[28px] max-md:py-[48px]"
      >
        <div>
          <h2 className="m-0 font-heading text-fl-h2 leading-[1.1] font-semibold tracking-tight text-white">Our Prices</h2>
          <p className="m-0 mt-[22px] max-w-[30ch] text-[clamp(1.0625rem,0.95rem+0.45vw,1.25rem)] leading-normal text-[#a8b0bb]">Review published prices and see exactly what&apos;s included in your treatment.</p>
          <span className="group/btn mt-[40px] inline-flex items-center gap-3 rounded-full bg-[#21ba9b] py-[14px] pr-[24px] pl-[16px] text-[15px] font-semibold text-[#0a0d12] transition-[background-color,transform,box-shadow] duration-300 ease-out hover:-translate-y-[2px] hover:scale-[1.04] hover:bg-[#2ccfae] hover:shadow-[0_0_0_6px_rgba(33,186,155,0.22),0_12px_28px_-8px_rgba(33,186,155,0.7)] active:scale-[0.98] motion-reduce:transition-none max-md:mt-[32px]">
            <i className="grid size-[28px] place-items-center rounded-full bg-[#0a0d12] text-[#21ba9b] not-italic transition-transform duration-300 ease-out group-hover/btn:scale-110 group-hover/btn:rotate-[360deg] motion-reduce:transition-none">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="transition-transform duration-300 group-hover/btn:translate-x-[1px]">
                <path d="M9 6l6 6-6 6" />
              </svg>
            </i>
            View Pricing
          </span>
        </div>

        <div aria-hidden="true" className="relative w-full max-w-[320px] justify-self-end max-md:mt-[32px] max-md:justify-self-center">
          <div className="absolute inset-[18px_-8px_-8px_18px] -rotate-3 rounded-[22px] bg-[#21ba9b] opacity-90" />
          <div className="price-receipt relative rounded-[22px_22px_6px_6px] bg-white p-[22px] pb-[18px] text-[#1d1d29] shadow-[0_30px_50px_-24px_rgba(0,0,0,0.6)]">
            <div className="flex items-center justify-between">
              <span className="font-heading text-base font-bold">Your plan</span>
              <span className="inline-flex h-[22px] items-center rounded-full bg-[#e8f8f4] px-[9px] text-[11px] font-semibold text-[#12806a]">Itemised</span>
            </div>
            <div className="mt-[10px] border-t-[1.5px] border-[#1d1d29]">
              {ROWS.map(([a, b], i) => (
                <div key={i} className="flex items-center justify-between gap-3 overflow-hidden border-b border-dashed border-[#e6e8eb] py-[8px]">
                  <Scribble waves={a} />
                  <Scribble waves={b} />
                </div>
              ))}
            </div>
            <div className="mt-[14px] flex items-center justify-between gap-[16px]">
              <span className="shrink-0 text-[12.5px] font-semibold">Total</span>
              <span className="inline-flex min-w-0 items-center gap-[6px] font-sans text-[24px] font-bold tracking-[0.08em]">
                ₦<span className="tracking-[0.25em] text-[#b4bac3] max-sm:tracking-[0.12em]">••••••</span>
              </span>
            </div>
            <div className="absolute inset-x-0 -bottom-[9px] h-[10px] bg-[radial-gradient(circle_at_6px_-1px,transparent_6px,#fff_6.5px)] bg-[length:12px_10px] bg-repeat-x" />
          </div>
        </div>
      </Link>
    </section>
  );
}
