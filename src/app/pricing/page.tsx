import type { Metadata } from "next";
import Footer from "@/components/Footer";
import PageNav from "@/components/PageNav";
import { PricesProvider } from "@/components/PricesProvider";
import PricingPage from "@/components/PricingPage";
import { getLandingPrices } from "@/lib/imsa/server";

export const metadata: Metadata = {
  title: "Pricing | AwaDoc Genomics",
  description: "See every cost before you pay: virtual counselling and the full PGT-M treatment package.",
};

// Prices come from the booking service and are kept for two minutes, like the home page.
export const revalidate = 120;

export default async function Pricing() {
  const prices = await getLandingPrices();
  return (
    <PricesProvider prices={prices}>
      <div data-page className="home-nohemi book-fade bg-bg font-sans text-muted">
        <PageNav />
        <PricingPage />
        <Footer />
      </div>
    </PricesProvider>
  );
}
