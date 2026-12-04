"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ComponentType } from "react";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import { getPaymentStatus, registerBooking, startPayment } from "@/app/actions/imsa";
import PaymentFailed from "@/components/PaymentFailed";
import PaymentSuccess from "@/components/PaymentSuccess";
import PaymentWaiting from "@/components/PaymentWaiting";
import { loadBookingConfig } from "@/lib/imsa/loadConfig";
import { useLoaderStore } from "@/store/useLoaderStore";
import { buildSubmission, COUNTRY_CODES, FIELD_LABELS, fullName, watLabel } from "@/lib/imsa/map";
import type { ActionError, PaymentStatus } from "@/lib/imsa/types";
import { proofIsFresh, TOTAL_STEPS, useBookingStore, type BookingData } from "@/store/useBookingStore";
import {
  formatTime,
  StepBook,
  StepConsent,
  StepService,
  StepPlan,
  StepLabs,
  StepLocation,
  StepPartner,
  StepPay,
  StepVerify,
  runEmailVerify,
  StepWho,
  StepAbout,
  StepHealth,
} from "@/components/booking/steps";
import { dayLabel } from "@/lib/imsa/map";
import { Notice, tx } from "@/components/booking/fields";
import { ngn, usePlan } from "@/components/booking/PlanPicker";
import { landingPricesFrom } from "@/lib/imsa/landingPrices";
import { cycleLabel, planFromParams } from "@/lib/pricingPlan";

const STEPS: { title: string; sub: string; Body: ComponentType; wide?: boolean }[] = [
  { title: "What would you like to book?", sub: "Start with counselling, or book the full treatment package.", Body: StepService },
  { title: "Your plan", sub: "Choose your cycles, eggs and medication. Your total updates as you go.", Body: StepPlan },
  { title: "Who is this booking for?", sub: "You'll be the main contact either way.", Body: StepWho },
  { title: "About you", sub: "We'll use these details to send updates about your booking.", Body: StepAbout },
  { title: "Your health details", sub: "This helps our doctors prepare for your first visit.", Body: StepHealth },
  { title: "Your partner's details", sub: "We need both genotypes to plan embryo testing.", Body: StepPartner },
  { title: "Where do you live?", sub: "We use this for your records and any lab visits.", Body: StepLocation },
  { title: "Confirm your email", sub: "", Body: StepVerify },
  { title: "Pick a time", sub: "Choose when you'd like to be seen. Our team confirms after payment.", Body: StepBook, wide: true },
  { title: "Your agreement", sub: "Please read the agreement. Then you and your partner each tick your own box.", Body: StepConsent },
  { title: "Lab results", sub: "Share your genotype reports so a doctor can check them first.", Body: StepLabs },
  { title: "Review and pay", sub: "Check your details, then pay once to confirm.", Body: StepPay },
];

const PLAN = 2;
const PARTNER = 6;
const LABS = 11;
const filled = (...v: string[]) => v.every((x) => x.trim().length > 0);

function canContinue(step: number, d: BookingData, proof: ReturnType<typeof useBookingStore.getState>["proof"], packageOn: boolean, emailCode: string) {
  switch (step) {
    case 1:
      return d.product === "virtual" || (d.product === "package" && packageOn);
    case 2: // the plan always has a valid default
      return true;
    case 3:
      return d.who === "self" || (d.who === "dependent" && d.dependentRel !== "");
    case 4:
      return fullName(d.first1, d.last1).length >= 3 && filled(d.first1, d.last1) && /^\S+@\S+\.\S+$/.test(d.email.trim()) && d.phone.replace(/\D/g, "").length >= 7;
    case 5:
      return filled(d.gender1, d.yob1, d.lab) && (d.who === "dependent" || filled(d.ivf)) && !!d.geno1 && (d.who === "dependent" ? filled(d.patientFirst, d.patientLast) && fullName(d.patientFirst, d.patientLast).length >= 3 : filled(d.relationship));
    case 6:
      return d.who === "dependent" || (filled(d.first2, d.last2, d.gender2, d.yob2) && !!d.geno2 && fullName(d.first2, d.last2).length >= 3 && (d.product !== "virtual" || d.email2.trim() === "" || /^\S+@\S+\.\S+$/.test(d.email2.trim())));
    case 7:
      return filled(d.country, d.state, d.street, d.city) && !!COUNTRY_CODES[d.country];
    case 8: // verified, or a full code is typed and the footer button will check it
      return proofIsFresh(proof, d.email) || (!!proof && proof.verifiedAt === null && proof.email === d.email.trim().toLowerCase() && emailCode.length === 6);
    case 9:
      return d.product === "virtual" ? !!d.slotId : d.product === "package" && packageOn ? !!d.date && d.hour !== null : false;
    case 10:
      // Each of the two people ticks their own box (a booking for someone else has only the contact's).
      return !!d.agreeSelf && (d.who === "dependent" || !!d.agreePartner);
    default:
      return true;
  }
}

/** Which step a problem with a field belongs to (the API names fields like body.patient.yearOfBirth). */
function stepForField(path: string) {
  const p = path.replace(/^body\./, "");
  if (p.startsWith("booker") || p.startsWith("patient") || p.startsWith("relationship")) return p.startsWith("booker") ? 4 : 5;
  if (p.startsWith("applicationType") || p.startsWith("dependentRelationship")) return 3;
  if (p.startsWith("partner")) return 6;
  if (p.startsWith("location")) return 7;
  if (p.startsWith("emailVerificationId")) return 8;
  if (/^booking\.(eggSource|includeMedication|cycles|pricingRevision)/.test(p)) return 2; // the plan
  if (p.startsWith("consents")) return 10;
  return 9;
}

// The booking flow as a full page (/book), following the design: a floating pill header, then a card with the step count and a segmented progress bar,
// the step, and (on desktop) Back / Continue at the bottom, with a sticky "Your booking" summary beside it. The page scrolls like any other page.
// Below 1080px the summary moves into a bar pinned to the bottom (total, Skip, Continue) that opens up to show it; below 680px the layout is a single narrow column.
export default function BookingFlow() {
  const router = useRouter();
  const { step, dir, data, goTo, config, configState, configIssue, proof, receipt, idem, set, setConfig, setProof, setIdem, setReceipt } = useBookingStore();
  // Leaving for the home page: the page fades down and away first, then the home page loads and fades in.
  const [leaving, setLeaving] = useState(false);
  const goHome = (e?: { preventDefault: () => void }) => {
    e?.preventDefault();
    if (leaving) return;
    setLeaving(true);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => router.push("/"), reduce ? 0 : 300);
  };

  // `busy` is true while the booking is being saved or the payment page is being opened.
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => useBookingStore.getState().setWorking(busy), [busy]);
  // The payment page opens in another tab. While it is open this page waits (and checks by itself); when the payment has gone through, a success screen shows here.
  const [pay, setPay] = useState<{ url: string; opened: boolean } | null>(null);
  const [checking, setChecking] = useState(false);
  // The payment did not arrive: the payment tab was closed and nothing came through. The page keeps looking, so a late payment still turns this into the success screen.
  const [failed, setFailed] = useState(false);
  const payTab = useRef<Window | null>(null);
  const closedAt = useRef<number | null>(null);
  const [paid, setPaid] = useState<{ status: PaymentStatus; firstName: string; email: string; reference: string } | null>(null);

  // The service's settings (which products are open, prices, the consent version, ...) are read once from the server.
  // "Start booking" has normally loaded them already; opening /book directly shows the AwaDoc loader until they are in.
  const loadConfig = loadBookingConfig;
  const { show: showLoader, hide: hideLoader } = useLoaderStore.getState();
  useEffect(() => {
    if (useBookingStore.getState().configState === "ready") return;
    showLoader();
    void loadBookingConfig();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // A plan can also arrive in the address (/book?c=2&e=own&m=1), such as a link from the pricing page. It is checked against the service's own options,
  // and anything not offered falls back to the default. It only presets the plan; the visitor can still change it on the first step.
  useEffect(() => {
    if (configState !== "ready" || !config) return;
    const st = useBookingStore.getState();
    if (st.plan || st.receipt) return;
    const q = new URLSearchParams(window.location.search);
    if (!q.has("c") && !q.has("e")) return;
    const prices = landingPricesFrom(config);
    const p = planFromParams(Object.fromEntries(q.entries()), prices);
    if (!p) return;
    st.setPricingPlan({ cycles: p.cycles, egg: p.egg, med: p.med, band: p.band });
    if (config.packageEnabled) {
      st.set({ product: "package" });
      st.goTo(PLAN);
    }
    // The plan is now in the booking, so the address goes back to plain /book.
    window.history.replaceState(null, "", window.location.pathname);
  }, [configState, config]);
  // Once the options are in (or known to be unavailable) the loader fades away and the page shows.
  useEffect(() => {
    if (configState !== "loading") hideLoader();
  }, [configState, hideLoader]);

  // The page behind the card is the design's grey (the dark page in the dark theme); painted on <html> too, so the area a phone browser tints at the top matches.
  useEffect(() => {
    const root = document.documentElement;
    const paint = () => {
      root.style.background = root.getAttribute("data-theme") === "dark" ? "var(--bg)" : "var(--band)";
      document.body.style.background = "transparent";
    };
    paint();
    const mo = new MutationObserver(paint);
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    return () => {
      mo.disconnect();
      root.style.background = "";
      document.body.style.background = "";
    };
  }, []);

  // Each new step starts at the top of the page, with the summary sheet closed.
  const [sheet, setSheet] = useState(false);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    setSheet(false);
  }, [step]);

  // For someone else's booking the two steps are told apart: the first is about you (the contact), the second about the patient.
  const { prices: planPrices, cost: planCost_ } = usePlan();
  const pricingPlan = useBookingStore((s) => s.pricingPlan);
  const planEdit = useBookingStore((s) => s.planEdit);
  const base = STEPS[step - 1];
  const dep = data.who === "dependent";
  const cfg =
    dep && step === 4
      ? { ...base, title: "Your details", sub: "You are the main contact for this booking. The patient's details come next." }
      : dep && step === 5
        ? { ...base, title: "The patient's details", sub: "Now tell us about the person this booking is for." }
        : step === 8
          ? { ...base, sub: `We'll send a 6-digit code to ${data.email.trim() || "your email"}.` }
          : step === PLAN && pricingPlan && !planEdit
            ? { ...base, sub: "Here's the plan you picked. You can still change it before you pay." }
            : step === PLAN && planPrices?.hasAgeBands
              ? { ...base, sub: `${base.sub} The package and medication are priced by the woman's age. We confirm the exact total when you save your booking, before you pay.` }
              : base;
  const { Body } = cfg;
  const wide = !!cfg.wide;
  const emailCode = useBookingStore((s) => s.emailCode);
  const ok = canContinue(step, data, proof, !!config?.packageEnabled, emailCode);
  const verifying = step === 8 && !proofIsFresh(proof, data.email);
  const locked = !!receipt; // once the booking is saved, the details can't be changed here

  // Steps that are left out (and out of the count): the plan step for a virtual consultation (or when the service has no package prices), and the partner step
  // for a booking for someone else (the patient's step covers the person).
  const skipped = (n: number) => (n === PLAN && (data.product !== "package" || !planPrices)) || (n === PARTNER && data.who === "dependent");
  const next = () => {
    let n = step + 1;
    while (n < TOTAL_STEPS && skipped(n)) n++;
    goTo(n);
  };
  const back = () => {
    let n = step - 1;
    while (n > 1 && skipped(n)) n--;
    goTo(n);
  };
  const visible = STEPS.map((s, i) => ({ s, n: i + 1 })).filter((v) => !skipped(v.n));
  const shownStep = visible.findIndex((v) => v.n === step) + 1;
  const shownTotal = visible.length;
  const label = busy ? (verifying ? "Checking..." : receipt ? "Opening payment..." : "Saving...") : verifying ? "Verify email" : step === TOTAL_STEPS ? (receipt ? `Pay ₦${(receipt.pricing.amountMinor / 100).toLocaleString("en-US")}` : "Confirm booking") : "Continue";

  // What the pill at the bottom left shows: what you chose, with the time or the price.
  const when =
    data.product === "virtual" && data.slotStartsAt
      ? watLabel(data.slotStartsAt).replace(" (West Africa Time)", "")
      : data.product === "package" && data.date && data.hour !== null
        ? `${dayLabel(data.date)} · ${formatTime(data)}`
        : "";
  const summary = receipt
    ? `Total ₦${(receipt.pricing.amountMinor / 100).toLocaleString("en-US")}`
    : data.product
      ? data.product === "virtual"
        ? when || (config ? `Virtual consultation · ₦${(config.virtualFeeMinor / 100).toLocaleString("en-US")}` : "Virtual consultation")
        : when || (planCost_ ? `Full treatment package · about ${ngn(planCost_.total)}` : "Full treatment package")
      : "";

  // A problem from the booking service: say what is wrong and take the visitor to the step that fixes it.
  const handleProblem = async (r: ActionError) => {
    if (r.code === "EMAIL_NOT_VERIFIED" || r.code === "EMAIL_CODE_INVALID") {
      setProof(null);
      goTo(8);
      setError(r.message);
      return;
    }
    if (r.status === 422 && r.fields?.length) {
      const labels = Array.from(new Set(r.fields.map((f) => FIELD_LABELS[f.path.replace(/^body\./, "")]).filter(Boolean)));
      goTo(stepForField(r.fields[0].path));
      setError(labels.length ? `Please check ${labels.join(", ")} and try again.` : `${r.message} ${r.fields[0].message}`);
      return;
    }
    if (r.code === "CONFLICT") {
      // A time was taken, the consent wording changed, or the prices changed: read the settings again.
      const sent = config?.consentVersion;
      const sentRevision = config?.pricingRevision;
      const fresh = await loadConfig();
      if (fresh && data.product === "package" && sentRevision !== undefined && fresh.pricingRevision !== sentRevision) {
        goTo(2);
        setError("Our prices were updated. Please check your plan and the new total, then continue.");
        return;
      }
      if (fresh && sent && fresh.consentVersion !== sent) {
        set({ agreeSelf: "", agreePartner: "" });
        goTo(10);
        setError("Our consent wording has changed. Please read it and agree again.");
        return;
      }
      if (data.product === "virtual") {
        set({ slotId: "", slotStartsAt: "" });
        goTo(9);
        setError("That time was just taken. Please choose another.");
        return;
      }
    }
    setError(r.message);
  };

  const confirmBooking = async () => {
    if (!config) return;
    if (!proofIsFresh(proof, data.email) || !proof) {
      goTo(8);
      setError("Your email check has expired. Please verify your email again.");
      return;
    }
    const submission = buildSubmission(data, proof.id, config.consentVersion, { config, plan: useBookingStore.getState().plan });
    const files: [string, File][] = [];
    if (config.reportsAvailable) {
      if (data.report1) files.push(["patientReport", data.report1]);
      if (data.report2) files.push(["partnerReport", data.report2]);
    }
    // The same booking keeps the same key, so a retry after a lost answer can't create a second booking. Any change gets a new one.
    const fingerprint = JSON.stringify([submission, files.map(([n, f]) => [n, f.name, f.size])]);
    const key = idem && idem.fingerprint === fingerprint ? idem.key : crypto.randomUUID();
    setIdem({ key, fingerprint });

    const form = new FormData();
    form.append("registration", JSON.stringify(submission));
    form.append("idempotencyKey", key);
    for (const [name, f] of files) form.append(name, f, f.name);

    // The AwaDoc loader covers the screen while the booking is saved, for at least a moment so it never just flashes.
    useLoaderStore.getState().show();
    const started = Date.now();
    const r = await registerBooking(form);
    const left = 700 - (Date.now() - started);
    if (left > 0) await new Promise((res) => setTimeout(res, left));
    useLoaderStore.getState().hide();
    if (!r.ok) return handleProblem(r);
    setReceipt(r.data);
  };

  // Reads the payment's state; once it is paid the success screen takes over.
  const checkPaid = useCallback(async () => {
    const rec = useBookingStore.getState().receipt;
    if (!rec) return;
    setChecking(true);
    const r = await getPaymentStatus(rec.registrationId);
    setChecking(false);
    if (r.ok && r.data.paymentStatus === "paid") {
      const d = useBookingStore.getState().data;
      setPaid({ status: r.data, firstName: d.first1.trim(), email: d.email.trim(), reference: r.data.reference ?? rec.reference });
      setPay(null);
    }
  }, []);

  // While the payment tab is open (and after a failure): look every few seconds, and straight away when this tab is shown again. If the payment tab is
  // closed and nothing has arrived after a short wait, the payment is treated as failed.
  useEffect(() => {
    if ((!pay && !failed) || paid) return;
    let tries = 0;
    const id = window.setInterval(() => {
      if (++tries > 600) return window.clearInterval(id);
      void checkPaid();
      if (pay && payTab.current?.closed) {
        closedAt.current ??= Date.now();
        if (Date.now() - closedAt.current > 25_000) {
          setPay(null);
          setFailed(true);
        }
      }
    }, 4000);
    const again = () => document.visibilityState === "visible" && void checkPaid();
    document.addEventListener("visibilitychange", again);
    window.addEventListener("focus", again);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("focus", again);
    };
  }, [pay, failed, paid, checkPaid]);

  // `tab` is a blank tab opened at the moment of the click (browsers only allow a new tab then); the payment address is put into it once we have it.
  const payNow = async (tab: Window | null) => {
    if (!receipt) return;
    const r = await startPayment(receipt.registrationId);
    if (!r.ok) {
      tab?.close();
      setBusy(false);
      return handleProblem(r);
    }
    if (r.data.reconciliationRequired) {
      tab?.close();
      setBusy(false);
      setError("There's a problem with a payment on this booking, so we've stopped new payments. Please email genomics@awadoc.com with your reference " + receipt.reference + ".");
      return;
    }
    // A checkout address means go and pay, in another tab; without one the booking is already paid, so show where it stands.
    const url = r.data.paymentUrl;
    if (url) {
      closedAt.current = null;
      payTab.current = tab;
      setFailed(false);
      let opened = false;
      if (tab && !tab.closed) {
        tab.location.href = url;
        opened = true;
      } else opened = !!window.open(url, "_blank", "noopener,noreferrer");
      setPay({ url, opened });
      setBusy(false);
    } else {
      tab?.close();
      router.push(`/booking/${receipt.registrationId}`);
    }
  };

  // "Try again" on the failed screen: the same as pressing Pay, so the payment tab is opened at the click.
  const retryPay = async () => {
    const tab = window.open("about:blank", "_blank");
    if (tab) tab.opener = null;
    setBusy(true);
    try {
      await payNow(tab);
    } finally {
      setBusy(false);
    }
  };

  const onPrimary = async () => {
    setError("");
    if (verifying) {
      setBusy(true);
      try {
        if (await runEmailVerify()) next();
      } finally {
        setBusy(false);
      }
      return;
    }
    if (step < TOTAL_STEPS) {
      next();
      return;
    }
    // Open the payment tab now, while the click still counts: it is filled in once the payment address arrives.
    let tab: Window | null = null;
    if (receipt) {
      tab = window.open("about:blank", "_blank");
      if (tab) tab.opener = null;
    }
    setBusy(true);
    try {
      if (receipt) await payNow(tab);
      else await confirmBooking();
    } finally {
      if (!receipt) setBusy(false);
    }
  };

  // Enter goes to the next step (like pressing Continue) when the button is available. Enter on a button, link, list or text area keeps its own job,
  // and nothing happens while a pop-up (such as the data protection modal) is open.
  const primaryRef = useRef({ go: onPrimary, can: false });
  useEffect(() => {
    const pay = () => primaryRef.current.can && void primaryRef.current.go();
    window.addEventListener("booking:pay", pay);
    return () => window.removeEventListener("booking:pay", pay);
  }, []);
  primaryRef.current = { go: onPrimary, can: ok && !busy && configState === "ready" };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || e.shiftKey || e.isComposing || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("button, a, select, textarea, [role='dialog'], [role='listbox']")) return;
      if (document.querySelector("[aria-modal='true']")) return;
      if (!primaryRef.current.can) return;
      e.preventDefault();
      void primaryRef.current.go();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const showPlan = data.product === "package" && !!planCost_ && !receipt;

  // What has been chosen so far: the same rows in the side card and in the bottom bar's sheet.
  const totalNgn = receipt ? receipt.pricing.amountMinor / 100 : data.product === "virtual" ? (config ? config.virtualFeeMinor / 100 : null) : showPlan ? planCost_.total : null;
  const price = totalNgn === null ? null : ngn(totalNgn);
  const NOT_YET = "Not chosen yet";
  const summaryRows: [string, string][] = !data.product
    ? []
    : data.product === "virtual"
      ? [
          ["Service", "Virtual counselling"],
          ["Session", when || NOT_YET],
        ]
      : [
          ["Service", "Full treatment"],
          ...(showPlan
            ? ([
                ["Cycles", `${cycleLabel(planCost_.cycles)} ${planCost_.cycles === 1 ? "cycle" : "cycles"}${planCost_.discountBps ? ` · save ${planCost_.discountBps / 100}%` : ""}`],
                ...(planPrices?.eggs.length ? [["Eggs", planCost_.egg?.name ?? "—"]] : []),
                ["Medication", useBookingStore.getState().plan?.med ? `Age ${planCost_.band.label}` : "Not included"],
              ] as [string, string][])
            : []),
          ["Start date", when || NOT_YET],
        ];
  const totalNote = data.product === "package" && !receipt ? "Estimate. Charged once, at the last step." : "Charged once, at the last step.";
  const onReview = step === TOTAL_STEPS;
  const showBack = step > 1 && !locked;
  const showFooter = !(onReview && receipt);

  const btnBase = "inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 disabled:cursor-not-allowed active:scale-[0.98] motion-reduce:transition-none";
  const primaryBtn = `${btnBase} bg-brand text-[#0a0d12] hover:bg-brand-hover disabled:bg-band disabled:text-muted disabled:active:scale-100`;
  const ghostBtn = `${btnBase} text-ink shadow-[inset_0_0_0_1px_var(--line)] hover:bg-band disabled:opacity-40`;
  const textBtn = `${btnBase} px-3.5 text-accent hover:bg-tint disabled:opacity-40`;
  const spinner = busy && <span aria-hidden="true" className="size-[1.1em] animate-spin rounded-full border-2 border-current/30 border-t-current motion-reduce:animate-none" />;
  const rowsList = (gap: string) =>
    summaryRows.map(([k, v]) => (
      <div key={k} className={`flex justify-between gap-3 ${gap}`}>
        <dt className={tx.small}>{k}</dt>
        <dd className={`${tx.label} m-0 text-right font-semibold ${v === NOT_YET ? "text-muted" : ""}`}>{v}</dd>
      </div>
    ));

  // Until the options are in, only the AwaDoc loader (in the layout) is on screen; the page then arrives with its soft fade in.
  if (configState === "loading") return null;
  if (paid)
    return (
      <PaymentSuccess
        status={paid.status}
        reference={paid.reference}
        firstName={paid.firstName}
        email={paid.email}
        onHome={() => {
          useBookingStore.getState().reset();
          router.push("/");
        }}
      />
    );
  if (failed && receipt) {
    const d = useBookingStore.getState().data;
    const rows: [string, string][] = [["Booking", d.product === "virtual" ? "Virtual consultation" : "Full treatment package"]];
    if (when) rows.push(["Preferred time", when]);
    rows.push(["Date", new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })]);
    return (
      <PaymentFailed
        amountMinor={receipt.pricing.amountMinor}
        reference={receipt.reference}
        firstName={d.first1.trim()}
        rows={rows}
        busy={busy}
        onRetry={() => void retryPay()}
        onHome={() => {
          useBookingStore.getState().reset();
          router.push("/");
        }}
      />
    );
  }
  return (
    <div className={`booking-scope flex min-h-dvh flex-col bg-band font-sans text-ink in-data-[theme=dark]:bg-bg ${leaving ? "book-leave" : "book-fade"}`}>
      {/* Floating pill header: logo and "Genomics booking", Help, home and the theme switch. */}
      <header className="sticky top-0 z-30 bg-band px-6 pt-4 pb-3 in-data-[theme=dark]:bg-bg max-bd:px-5 max-bk:px-3 max-bk:pt-3">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-3 rounded-full border border-line/70 bg-card pr-2.5 pl-5 [--icon-btn:2.75rem]">
          <Link href="/" onClick={goHome} aria-label="AwaDoc home" className="flex min-w-0 items-center gap-3">
            <Logo className="h-7 w-auto max-bk:h-6" />
            <span aria-hidden="true" className="h-5 w-px bg-line max-bk:hidden" />
            <span className="text-[14px] font-medium text-muted max-bk:hidden">Genomics booking</span>
          </Link>
          <div className="flex items-center gap-2">
            <a
              href="mailto:genomics@awadoc.com"
              className="inline-flex h-11 items-center rounded-full border border-line px-4 text-[14px] font-semibold text-ink no-underline transition-colors hover:bg-band focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30"
            >
              Help
            </a>
            <Link
              href="/"
              onClick={goHome}
              aria-label="Back to the home page"
              className="grid size-11 place-items-center rounded-full border border-line transition-colors hover:bg-band focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[18px]" aria-hidden="true">
                <path d="M3 10.5 12 3l9 7.5" />
                <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
              </svg>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className={`book-rise mx-auto grid w-full max-w-[1200px] flex-1 items-start gap-5 px-6 pt-1 pb-8 max-bd:px-5 max-bk:px-3 max-bk:pb-4 ${onReview ? "grid-cols-1" : "grid-cols-1 bd:grid-cols-[minmax(0,1fr)_320px]"}`} style={{ animationDelay: "80ms" }}>
        <section className="flex min-w-0 flex-col rounded-3xl border border-line bg-card max-bk:rounded-[20px] bd:min-h-[calc(100dvh-128px)]" aria-labelledby="book-title">
          {/* Step count, what comes next, and the segmented bar: done segments go back when tapped. */}
          <div className="grid gap-3 px-8 pt-6 max-bd:px-6 max-bd:pt-5 max-bk:px-4 max-bk:pt-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {showBack && (
                  <button
                    type="button"
                    onClick={back}
                    disabled={busy}
                    aria-label="Back"
                    className="grid size-9 cursor-pointer place-items-center rounded-full border border-line text-ink transition-colors hover:bg-band disabled:opacity-40 bd:hidden"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      <path d="M15 6l-6 6 6 6" />
                    </svg>
                  </button>
                )}
                <p className={`m-0 ${tx.over} text-accent`}>
                  Step {shownStep} of {shownTotal}
                </p>
              </div>
            </div>
            <ol className="m-0 flex list-none gap-1 p-0" aria-label={`Step ${shownStep} of ${shownTotal}: ${cfg.title}`}>
              {visible.map(({ s, n }) => {
                const state = n < step ? "done" : n === step ? "now" : "todo";
                return (
                  <li key={s.title} className="flex-1">
                    <button
                      type="button"
                      disabled={state !== "done" || busy || locked}
                      onClick={() => goTo(n)}
                      aria-label={state === "done" ? `Go back to ${s.title}` : s.title}
                      aria-current={state === "now" ? "step" : undefined}
                      className="grid h-3 w-full cursor-pointer items-center disabled:cursor-default"
                    >
                      <span className={`block h-1 w-full rounded-full ${state === "todo" ? "bg-line" : "bg-brand"}`} />
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="flex flex-1 flex-col gap-6 px-8 pt-7 pb-7 max-bd:px-6 max-bd:pt-6 max-bd:pb-7 max-bk:px-4 max-bk:pt-5 max-bk:pb-6">
            <div className="grid gap-2">
              <h1 id="book-title" className="m-0 font-heading text-[32px] leading-[1.15] font-semibold tracking-[-0.025em] max-bk:text-[26px]">
                {cfg.title}
              </h1>
              {cfg.sub && <p className="m-0 max-w-[44em] text-[15px] leading-[1.55] text-muted">{cfg.sub}</p>}
            </div>
            <div key={step} className={`book-page flex flex-col gap-6 ${dir === "back" ? "back" : ""}`}>
              {configState === "unavailable" ? (
                <Notice>
                  Booking isn&apos;t available right now. Please try again later, or email genomics@awadoc.com.
                  {configIssue && <span className="mt-1 block text-[12px] opacity-60">Reference: {configIssue}</span>}
                </Notice>
              ) : (
                <Body />
              )}
              {error && (
                <p role="alert" className="m-0 rounded-xl border border-[#b23a3f]/40 bg-[#b23a3f]/8 px-4 py-3 text-[14px] leading-snug text-[#b23a3f]">
                  {error}
                </p>
              )}
            </div>
          </div>

          {/* Desktop actions. Under 1080px they live in the bar pinned to the bottom of the screen. On the last step the dark summary holds the confirm button. */}
          {showFooter && (
            <div className="flex items-center justify-between gap-3 border-t border-line px-8 pt-4 pb-6 max-bd:hidden">
              {showBack ? (
                <button type="button" onClick={back} disabled={busy} className={ghostBtn}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M15 6l-6 6 6 6" />
                  </svg>
                  Back
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                {step === LABS && !data.report1 && !data.report2 && (
                  <button type="button" onClick={next} disabled={busy} className={textBtn}>
                    Skip for now
                  </button>
                )}
                {!onReview && (
                  <button type="button" disabled={!ok || busy || configState !== "ready"} onClick={onPrimary} className={primaryBtn}>
                    {spinner}
                    <span>{label}</span>
                    {!busy && (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                        <path d="M9 6l6 6-6 6" />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Summary beside the step (desktop only): what you have chosen so far and the total. The last step already shows all of it. */}
        {!onReview && (
          <aside aria-label="Booking summary" className="sticky top-28 grid gap-4 rounded-3xl border border-line bg-card p-6 max-bd:hidden">
            <div className="flex items-center justify-between gap-2">
              <span className={tx.over}>Your booking</span>
              {pricingPlan && showPlan && <span className="inline-flex h-[22px] items-center rounded-full bg-tint px-2 text-[12px] font-semibold text-accent">From pricing</span>}
            </div>
            {summaryRows.length === 0 ? (
              <p className={tx.small}>Choose a service to see your total here.</p>
            ) : (
              <>
                <dl className="m-0 grid gap-3">{rowsList("")}</dl>
                {price && (
                  <div className="grid gap-1 border-t border-line pt-4">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className={tx.strong}>Total</span>
                      <span className={`${tx.title} tabular-nums`}>{price}</span>
                    </div>
                    <p className={tx.small}>{totalNote}</p>
                  </div>
                )}
              </>
            )}
          </aside>
        )}
      </main>

      {/* Phone and tablet: the total and the actions stay in view at the bottom; tap the total to see what is in it. */}
      {showFooter && (
        <div className="sticky bottom-0 z-5 border-t border-line bg-card shadow-[0_-8px_24px_rgba(0,0,0,0.06)] bd:hidden">
          {sheet && (
            <div className="book-fade grid gap-2.5 px-4 pt-4 pb-1">
              <span className={tx.over}>Your booking</span>
              {summaryRows.length === 0 ? <p className={tx.small}>Choose a service to see your total here.</p> : <dl className="m-0 grid gap-2.5">{rowsList("")}</dl>}
              <p className={`${tx.small} border-b border-line pb-1.5`}>{totalNote}</p>
            </div>
          )}
          <div className="mx-auto flex max-w-[760px] items-center gap-3 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <button type="button" onClick={() => setSheet((v) => !v)} aria-expanded={sheet} className="grid min-w-0 flex-1 cursor-pointer justify-items-start gap-0.5 text-left">
              <span className={tx.small}>Total</span>
              <span className={`${tx.strong} max-w-full truncate tabular-nums`}>{price ?? "Choose a service"}</span>
            </button>
            {step === LABS && !data.report1 && !data.report2 && (
              <button type="button" onClick={next} disabled={busy} className={`${textBtn} px-2.5`}>
                Skip
              </button>
            )}
            <button type="button" disabled={!ok || busy || configState !== "ready"} onClick={onPrimary} className={primaryBtn}>
              {spinner}
              <span className="truncate">{label}</span>
            </button>
          </div>
        </div>
      )}
      {pay && <PaymentWaiting url={pay.url} opened={pay.opened} checking={checking} onCheck={() => void checkPaid()} onClose={() => setPay(null)} />}
    </div>
  );
}
