import type { Metadata } from "next";
import AgreementPage from "@/components/AgreementPage";

export const metadata: Metadata = {
  title: "Client Services Agreement | AwaDoc Genomics",
  description: "The AwaDoc Genomics Master Services Agreement: what we do, payment and refunds, and how we protect your genetic and health data.",
};

// /agreement?from=booking adds "Back to booking" (used by the consent step); the footer's link has no such button.
export default async function Page({ searchParams }: { searchParams: Promise<{ from?: string | string[] }> }) {
  const { from } = await searchParams;
  return <AgreementPage fromBooking={from === "booking"} />;
}
