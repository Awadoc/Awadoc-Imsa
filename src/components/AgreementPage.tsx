import Link from "next/link";
import ContentsCard from "@/components/ContentsCard";
import Footer from "@/components/Footer";
import PageNav from "@/components/PageNav";
import AgreementText, { AGREEMENT_TOC } from "@/components/agreement/AgreementText";

// The AwaDoc Genomics Master Services Agreement (Client Services Agreement) as a page, laid out like the legal pages (cookie policy, privacy): the shared nav,
// a grey top with the title, the text beside a table of contents, and the footer. When it is opened from the booking (`fromBooking`), "Back to booking"
// brings the visitor back to where they were; opened from the footer or anywhere else, there is no such button.

const btn =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand px-4.5 text-[15px] font-semibold whitespace-nowrap text-[#0a0d12] no-underline transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 active:scale-[0.98]";

const Back = ({ className = "" }: { className?: string }) => (
  <Link href="/book" className={`${btn} ${className}`}>
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M15 6l-6 6 6 6" />
    </svg>
    Back to booking
  </Link>
);

export default function AgreementPage({ fromBooking }: { fromBooking: boolean }) {
  return (
    <div data-page className="book-fade bg-bg font-sans text-muted">
      <PageNav />

      <header className="bg-band px-6 pt-10 pb-14 max-md:px-4 max-md:pt-6 max-md:pb-10">
        <div className="book-rise mx-auto flex max-w-7xl flex-col items-start gap-4" style={{ animationDelay: "80ms" }}>
          <span className="text-fl-kicker font-semibold tracking-[0.08em] text-accent uppercase">AwaDoc Genomics · Master Services Agreement</span>
          <h1 className="m-0 font-heading text-fl-h1 leading-[1.05] font-semibold tracking-[-0.03em] text-ink">Client Services Agreement</h1>
          <p className="m-0 max-w-170 text-fl-small leading-[1.7]">
            The agreement between AwaDoc Limited and both of you as a couple. It covers what we do, what our clinical partner does, payment and refunds, and how we protect your genetic and health data.
          </p>
          {fromBooking && <Back className="mt-2" />}
        </div>
      </header>

      <main className="px-6 py-16 max-md:px-4 max-md:py-10">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-x-16 gap-y-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <article className="ag book-rise min-w-0 max-w-3xl" style={{ animationDelay: "200ms" }}>
            <AgreementText />
            {fromBooking && (
              <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-[20px] bg-band p-6 print:hidden">
                <span className="grid gap-1">
                  <span className="text-[15px] font-semibold text-ink">Finished reading?</span>
                  <span className="text-[13px] text-muted">Go back and tick your box to agree. Your partner ticks theirs too.</span>
                </span>
                <Back />
              </div>
            )}
          </article>

          <ContentsCard items={AGREEMENT_TOC.map((t) => ({ href: `#${t.id}`, label: t.label }))} />
        </div>
      </main>

      <Footer />
    </div>
  );
}
