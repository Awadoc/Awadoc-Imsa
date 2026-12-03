import type { Metadata } from "next";
import ConsultationPage from "@/components/ConsultationPage";
import PageNav from "@/components/PageNav";
import { PricesProvider } from "@/components/PricesProvider";
import { planFromParams } from "@/lib/pricingPlan";
import { getLandingPrices } from "@/lib/imsa/server";

export const metadata: Metadata = {
  title: "Book your consultation | AwaDoc Genomics",
  description: "A short online session with a specialist. Tell us about you and when suits you, and we'll confirm your time.",
};

// The plan chosen on the pricing page arrives in the address ("Talk to us first"), so this page shows the same plan beside the form.
export default async function Consultation({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [prices, params] = await Promise.all([getLandingPrices(), searchParams]);
  return (
    <PricesProvider prices={prices}>
      <div data-page className="home-nohemi book-fade min-h-screen bg-tint font-sans text-muted">
        <PageNav />
        <ConsultationPage plan={planFromParams(params, prices)} />
      </div>
    </PricesProvider>
  );
}
