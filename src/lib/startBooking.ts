"use client";

import type { useRouter } from "next/navigation";
import { loadBookingConfig } from "@/lib/imsa/loadConfig";
import { useBookingStore, type StoredPlan } from "@/store/useBookingStore";
import { useLoaderStore } from "@/store/useLoaderStore";

// Every "Start booking" button does this: the AwaDoc loader covers the screen, the booking options are read, and only then the booking page opens,
// already filled in. The loader stays up for at least a moment so it never just flashes.
export async function startBooking(router: ReturnType<typeof useRouter>, plan?: StoredPlan) {
  const { show } = useLoaderStore.getState();
  show();
  const started = Date.now();
  if (useBookingStore.getState().configState !== "ready") await loadBookingConfig();
  // A plan built on the pricing page carries over: the booking is for the treatment package, with those choices.
  if (plan) {
    const store = useBookingStore.getState();
    store.setPricingPlan(plan);
    if (store.config?.packageEnabled) {
      store.set({ product: "package" });
      store.goTo(2); // straight to the plan, which shows what was picked on the pricing page
    }
  }
  const wait = Math.max(0, 700 - (Date.now() - started));
  if (wait) await new Promise((r) => setTimeout(r, wait));
  router.push("/book");
}
