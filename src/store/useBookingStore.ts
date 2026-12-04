import { create } from "zustand";
import type { ImsaConfig, PaymentStatus, Receipt } from "@/lib/imsa/types";

export type Genotype = "AS" | "AC" | "SS" | "SC" | "?";
/** The two things the booking service sells: a virtual consultation in a published slot, or the full package. */
export type Product = "virtual" | "package";

/** The plan choices carried into the booking. `band` is the age package chosen to preview the price; the service itself picks the package from the birth years. */
export interface StoredPlan {
  cycles: number;
  egg: string;
  med: boolean;
  band?: string;
}

export const TOTAL_STEPS = 12;

/** The email check: a code is sent, then entered. `id` is the verification the API gave us. */
export interface EmailProof {
  /** The email address the code was sent to. */
  email: string;
  /** Set once a code has been sent. */
  id: string;
  sentAt: number;
  /** Set once the code was accepted. The proof then lasts 15 minutes. */
  verifiedAt: number | null;
}

export const PROOF_MS = 15 * 60 * 1000;

export interface BookingData {
  // Who the booking is for: yourself, or someone else (a dependent) whose care you arrange
  who: "self" | "dependent";
  dependentRel: string;
  patientFirst: string;
  patientLast: string;
  // You (the patient and the booker)
  first1: string;
  last1: string;
  email: string;
  dial: string;
  phone: string;
  relationship: string;
  gender1: string;
  yob1: string;
  geno1: Genotype | "";
  lab: string;
  ivf: string;
  children: string;
  // Your partner
  first2: string;
  last2: string;
  /** Optional: the partner joins a virtual consultation video call. */
  email2: string;
  gender2: string;
  yob2: string;
  geno2: Genotype | "";
  // Where you live
  country: string;
  state: string;
  street: string;
  city: string;
  postal: string;
  // What you are booking
  product: Product | "";
  slotId: string; // the chosen consultation slot
  slotStartsAt: string; // that slot's start (UTC), to show it back
  date: string; // package preference, YYYY-MM-DD (WAT)
  hour: number | null; // 1-12
  ampm: "AM" | "PM";
  minute: 0 | 30;
  /** Each person ticks their own agreement box. The text is when they ticked it ("" until then), shown back as "Agreed · 4 Dec, 7:36 AM". */
  agreeSelf: string;
  agreePartner: string;
  // Optional genotype reports
  report1: File | null;
  report2: File | null;
}

const EMPTY: BookingData = {
  who: "self",
  dependentRel: "",
  patientFirst: "",
  patientLast: "",
  first1: "",
  last1: "",
  email: "",
  dial: "+234",
  phone: "",
  relationship: "",
  gender1: "",
  yob1: "",
  geno1: "",
  lab: "",
  ivf: "",
  children: "None",
  first2: "",
  last2: "",
  email2: "",
  gender2: "",
  yob2: "",
  geno2: "",
  country: "",
  state: "",
  street: "",
  city: "",
  postal: "",
  product: "",
  slotId: "",
  slotStartsAt: "",
  date: "",
  hour: null,
  ampm: "AM",
  minute: 0,
  agreeSelf: "",
  agreePartner: "",
  report1: null,
  report2: null,
};

interface BookingState {
  step: number; // 1..10, 11 = finished
  /** Which way the last step change went, so the page slides in from the right side. */
  dir: "forward" | "back";
  data: BookingData;
  /** The service's settings: null until loaded. */
  config: ImsaConfig | null;
  configState: "loading" | "ready" | "unavailable";
  /** A short, harmless code saying why the booking is unavailable (shown under the message so a problem can be traced). */
  configIssue: string | null;
  proof: EmailProof | null;
  /** One key per logical booking submission, so a retry after a lost answer never creates a second booking. */
  idem: { key: string; fingerprint: string } | null;
  /** The saved booking (and its authoritative price) once it has been created. */
  receipt: Receipt | null;
  payment: PaymentStatus | null;
  /** The plan built on the pricing page (cycles, egg source, medication), used for a package booking. null: the defaults (one cycle, own eggs, no medication). */
  plan: StoredPlan | null;
  setPlan: (plan: StoredPlan | null) => void;
  /** The plan the visitor arrived with from the pricing page (kept so they can go back to it after changing the plan). null: they did not come from pricing. */
  pricingPlan: StoredPlan | null;
  /** Sets the plan and remembers it as the pricing page's plan. */
  setPricingPlan: (plan: StoredPlan) => void;
  /** True once the visitor opened the plan's choices (Change plan) instead of the pricing summary. */
  planEdit: boolean;
  setPlanEdit: (v: boolean) => void;
  /** The six digits typed on the email check step (the footer's Verify email button checks them). */
  emailCode: string;
  setEmailCode: (code: string) => void;
  /** True while the booking is being saved or the payment page is being opened (so the Pay button on the payment screen can show it). */
  working: boolean;
  setWorking: (working: boolean) => void;
  set: (patch: Partial<BookingData>) => void;
  setConfig: (config: ImsaConfig | null, state: "ready" | "unavailable", issue?: string) => void;
  setProof: (proof: EmailProof | null) => void;
  setIdem: (idem: { key: string; fingerprint: string } | null) => void;
  setReceipt: (receipt: Receipt | null) => void;
  setPayment: (payment: PaymentStatus | null) => void;
  next: () => void;
  back: () => void;
  goTo: (step: number) => void;
  reset: () => void;
}

export const useBookingStore = create<BookingState>((set) => ({
  step: 1,
  dir: "forward",
  data: EMPTY,
  config: null,
  configState: "loading",
  configIssue: null,
  proof: null,
  idem: null,
  receipt: null,
  payment: null,
  plan: null,
  setPlan: (plan) => set({ plan }),
  pricingPlan: null,
  setPricingPlan: (plan) => set({ plan, pricingPlan: plan, planEdit: false }),
  planEdit: false,
  setPlanEdit: (planEdit) => set({ planEdit }),
  emailCode: "",
  setEmailCode: (emailCode) => set({ emailCode }),
  working: false,
  setWorking: (working) => set({ working }),
  set: (patch) =>
    set((s) => {
      const data = { ...s.data, ...patch };
      // A different email address needs a new verification.
      const proof = s.proof && patch.email !== undefined && patch.email.trim().toLowerCase() !== s.proof.email ? null : s.proof;
      return { data, proof };
    }),
  setConfig: (config, state, issue) => set({ config, configState: state, configIssue: state === "ready" ? null : (issue ?? null) }),
  setProof: (proof) => set({ proof }),
  setIdem: (idem) => set({ idem }),
  setReceipt: (receipt) => set({ receipt }),
  setPayment: (payment) => set({ payment }),
  next: () => set((s) => ({ step: Math.min(s.step + 1, TOTAL_STEPS + 1), dir: "forward" })),
  back: () => set((s) => ({ step: Math.max(s.step - 1, 1), dir: "back" })),
  goTo: (step) => set((s) => ({ step, dir: step < s.step ? "back" : "forward" })),
  reset: () => set({ step: 1, dir: "forward", data: EMPTY, proof: null, idem: null, receipt: null, payment: null, plan: null, pricingPlan: null, planEdit: false, emailCode: "" }),
}));

/** True while the email proof is still good: the code was accepted, and less than 15 minutes ago. */
export const proofIsFresh = (proof: EmailProof | null, email: string) =>
  !!proof && proof.verifiedAt !== null && proof.email === email.trim().toLowerCase() && Date.now() - proof.verifiedAt < PROOF_MS;
