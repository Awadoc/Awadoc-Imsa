"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react";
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
import { Notice } from "@/components/booking/fields";
import { ngn, usePlan } from "@/components/booking/PlanPicker";
import { landingPricesFrom } from "@/lib/imsa/landingPrices";
import { planFromParams } from "@/lib/pricingPlan";

const STEPS: { title: string; sub: string; Body: ComponentType; wide?: boolean }[] = [
  { title: "What would you like to book?", sub: "You can start with counselling and book treatment later.", Body: StepService },
  { title: "Your plan", sub: "Your final price depends on these choices.", Body: StepPlan },
  { title: "Who is this booking for?", sub: "You'll always be the main contact for this booking.", Body: StepWho },
  { title: "About you", sub: "Tell us about you first. Your partner is next.", Body: StepAbout },
  { title: "Your health details", sub: "", Body: StepHealth },
  { title: "Your partner's information", sub: "", Body: StepPartner },
  { title: "Where do you live?", sub: "", Body: StepLocation },
  { title: "Confirm your email", sub: "", Body: StepVerify },
  { title: "Pick a time", sub: "Choose when you would like to be seen.", Body: StepBook, wide: true },
  { title: "Before you continue", sub: "Please read and tick each box.", Body: StepConsent },
  { title: "Lab results", sub: "Share your genotype reports so a doctor can check them before anything starts.", Body: StepLabs },
  { title: "Review and pay", sub: "", Body: StepPay },
];

const PLAN = 2;
const ABOUT = 4;
const PARTNER = 6;
/** Steps that never scroll: their content is scaled down to fit the height that is free. */
const BOOK = 9;
const CONSENT = 10;
const LABS = 11;
const FIT_STEPS = [PLAN, ABOUT, PARTNER, BOOK, CONSENT, LABS];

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
      return d.who === "dependent" || (filled(d.first2, d.last2, d.gender2, d.yob2) && !!d.geno2 && fullName(d.first2, d.last2).length >= 3);
    case 7:
      return filled(d.country, d.state, d.street, d.city) && !!COUNTRY_CODES[d.country];
    case 8: // verified, or a full code is typed and the footer button will check it
      return proofIsFresh(proof, d.email) || (!!proof && proof.verifiedAt === null && proof.email === d.email.trim().toLowerCase() && emailCode.length === 6);
    case 9:
      return d.product === "virtual" ? !!d.slotId : d.product === "package" && packageOn ? !!d.date && d.hour !== null : false;
    case 10:
      return d.consentCare && d.consentShare && d.consentAuthority;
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

// The booking flow as a full page (/book): the title, "% completed" and step count on top with a segmented
// progress bar, the step in the middle (the date and time step is a calendar beside the day's time slots),
// and a bar pinned to the bottom with what you have chosen so far, Back, and Continue. Plain pixel sizes
// like the EHR's Enroll patient form (.booking-scope).
// Mixes two #rrggbb colours: `amount` of `a`, the rest of `b`.
function mixHex(a: string, b: string, amount: number) {
  // The page colour can be written as #fff, so short hex colours are widened to #ffffff first.
  const full = (h: string) => (h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h);
  const n = (h: string) => [1, 3, 5].map((i) => parseInt(full(h).slice(i, i + 2), 16));
  const [pa, pb] = [n(a), n(b)];
  return `#${pa.map((v, i) => Math.round(v * amount + pb[i] * (1 - amount)).toString(16).padStart(2, "0")).join("")}`;
}

function setThemeColorMeta(color: string) {
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  meta.content = color;
}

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
    st.setPlan({ cycles: p.cycles, egg: p.egg, med: p.med, band: p.band });
    if (config.packageEnabled) st.set({ product: "package" });
    // The plan is now in the booking, so the address goes back to plain /book.
    window.history.replaceState(null, "", window.location.pathname);
  }, [configState, config]);
  // Once the options are in (or known to be unavailable) the loader fades away and the page shows.
  useEffect(() => {
    if (configState !== "loading") hideLoader();
  }, [configState, hideLoader]);

  // The phone browser colours its status bar / top edge from the page's background. The page's green glow is
  // painted on <html> (not on an inner box), and the browser is told the same top colour, so the whole screen,
  // right up under the clock, is one piece instead of a white strip above the glow.
  useEffect(() => {
    const root = document.documentElement;
    const paint = () => {
      const bg = getComputedStyle(root).getPropertyValue("--bg").trim() || "#ffffff";
      const top = mixHex("#22bb9b", bg, 0.2);
      root.style.background = `radial-gradient(120% 70% at 15% 0%, ${top}, ${bg} 65%) fixed, ${bg}`;
      document.body.style.background = "transparent";
      setThemeColorMeta(top);
    };
    paint();
    const mo = new MutationObserver(paint);
    mo.observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", paint);
    return () => {
      mo.disconnect();
      mq.removeEventListener("change", paint);
      root.style.background = "";
      document.body.style.background = "";
      setThemeColorMeta(getComputedStyle(root).getPropertyValue("--bg").trim() || "#ffffff");
    };
  }, []);

  // Each new step starts at the top of the page.
  useEffect(() => {
    window.scrollTo({ top: 0 });
    scroller.current?.scrollTo({ top: 0 });
  }, [step]);

  const scroller = useRef<HTMLDivElement>(null);
  const fitBox = useRef<HTMLDivElement>(null);
  // A step in FIT_STEPS is scaled down (never up) until all of it fits in the free height, whatever the screen: measured after every render and when the window changes.
  useLayoutEffect(() => {
    const fit = () => {
      const box = fitBox.current;
      const sc = scroller.current;
      if (!box || !sc) return;
      // Scaled with a transform (works in every browser): the box is made wider by the same factor so the text wraps as it would at full size.
      box.style.transform = "";
      box.style.width = "";
      box.style.transformOrigin = "top left";
      if (!FIT_STEPS.includes(step)) return;
      const need = box.offsetHeight;
      const have = sc.clientHeight;
      if (need > have && need > 0) {
        const z = Math.max(0.5, have / need);
        box.style.width = `${100 / z}%`;
        box.style.transform = `scale(${z})`;
      }
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  });
  // For someone else's booking the two steps are told apart: the first is about you (the contact), the second about the patient.
  const { prices: planPrices, cost: planCost_ } = usePlan();
  const base = STEPS[step - 1];
  const dep = data.who === "dependent";
  const cfg =
    dep && step === 4
      ? { ...base, title: "Your details", sub: "You are the main contact for this booking. The patient's details come next." }
      : dep && step === 5
        ? { ...base, title: "The patient's details", sub: "Now tell us about the person this booking is for." }
        : step === 8
          ? { ...base, sub: `We'll send a 6-digit code to ${data.email.trim() || "your email"}.` }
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
        set({ consentCare: false, consentShare: false, consentAuthority: false });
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
      setError("There's a problem with a payment on this booking, so we've stopped new payments. Please email help@awadoc.com with your reference " + receipt.reference + ".");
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

  const pct = Math.round((shownStep / shownTotal) * 100);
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
    <div className={`booking-scope flex h-dvh flex-col overflow-hidden bg-band font-sans text-ink ${leaving ? "book-leave" : "book-fade"}`}>
      {/* Floating pill header: logo and "Genomics booking", Help, home and the theme switch. */}
      <header className="shrink-0 px-6 pt-4 max-sm:px-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 rounded-full bg-card py-[clamp(0.375rem,0.25rem+0.4vw,0.625rem)] pr-[clamp(0.375rem,0.3rem+0.3vw,0.75rem)] pl-6 [--icon-btn:clamp(2.25rem,1.95rem+0.9vw,2.75rem)] shadow-[0_1px_2px_rgba(16,24,40,0.04)] ring-1 ring-line/60 max-sm:pl-4">
          <Link href="/" onClick={goHome} aria-label="AwaDoc home" className="flex items-center gap-3">
            <Logo className="h-7 w-auto max-sm:h-5" />
            <span aria-hidden="true" className="h-5 w-px bg-line" />
            <span className="text-fl-small font-semibold text-muted max-sm:hidden">Genomics booking</span>
          </Link>
          <div className="flex items-center gap-2">
            <a
              href="mailto:help@awadoc.com"
              className="inline-flex h-(--icon-btn) items-center rounded-full border border-line px-[clamp(0.75rem,0.6rem+0.5vw,1.25rem)] text-fl-small font-semibold text-ink no-underline transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              Help
            </a>
            <Link
              href="/"
              onClick={goHome}
              aria-label="Back to the home page"
              className="grid size-(--icon-btn) place-items-center rounded-full border border-line transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4.5" aria-hidden="true">
                <path d="M3 10.5 12 3l9 7.5" />
                <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
              </svg>
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="book-rise min-h-0 flex-1 px-6 pt-4 pb-6 max-sm:px-3 max-sm:pb-3" style={{ animationDelay: "80ms" }}>
      <div className={`mx-auto grid h-full w-full max-w-7xl ${step === TOTAL_STEPS ? "grid-cols-1" : "grid-cols-[minmax(0,1fr)_320px]"} grid-rows-[minmax(0,1fr)] gap-6 max-lg:grid-cols-1`}>
        <section className="flex min-h-0 flex-col rounded-[20px] bg-card p-[clamp(1rem,3.2vh,2rem)] max-sm:p-5" aria-labelledby="book-title">
          {/* Step count and the segmented bar: done segments go back when tapped. */}
          <div className="flex shrink-0 items-baseline justify-between gap-3">
            <p className="m-0 text-fl-kicker font-semibold tracking-[0.08em] text-accent uppercase">
              Step {shownStep} of {shownTotal}
            </p>
          </div>
          <ol className="mt-2 flex shrink-0 gap-1.5" aria-label={`Step ${shownStep} of ${shownTotal}: ${cfg.title}`}>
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
                    className="block h-4 w-full cursor-pointer disabled:cursor-default"
                  >
                    <span className={`block h-1.5 w-full rounded-full ${state === "todo" ? "bg-line" : "bg-brand"}`} />
                  </button>
                </li>
              );
            })}
          </ol>

          {/* Only this middle part scrolls, and only when a step is taller than the screen; the step count and the buttons stay in view. */}
          <div ref={scroller} className={`min-h-0 flex-1 scrollbar-none [&::-webkit-scrollbar]:hidden ${FIT_STEPS.includes(step) ? "overflow-hidden" : "overflow-y-auto"}`}>
          <div ref={fitBox} className="-mx-1 px-1 pb-4">
          <h1 id="book-title" className="mt-[clamp(0.75rem,3vh,2rem)] mb-0 font-heading text-[clamp(1.5rem,min(1.15rem+1.2vw,4.6vh),2.25rem)] leading-[1.1] font-semibold tracking-tight ">
            {cfg.title}
          </h1>
          {/* `@container` lets fields go two-up based on the space they have, not the screen's width. */}
          <div className="@container mt-3">
            <div key={step} className={`book-page flex flex-col gap-2.5 ${dir === "back" ? "back" : ""}`}>
              {cfg.sub && <p className={`m-0 max-w-[44em] leading-relaxed text-muted ${step === PLAN ? "text-[clamp(0.75rem,0.62rem+0.45vw,0.9375rem)] leading-snug" : "text-fl-lead"}`}>{cfg.sub}</p>}
              <div className="mt-1 flex flex-col *:gap-6!">
                {configState === "unavailable" ? (
                  <Notice>
                    Booking isn&apos;t available right now. Please try again later, or email help@awadoc.com.
                    {configIssue && <span className="mt-1 block text-[12px] opacity-60">Reference: {configIssue}</span>}
                  </Notice>
                ) : (
                  <Body />
                )}
              </div>
              {error && (
                <p role="alert" className="rounded-xl border border-[#b23a3f]/40 bg-[#b23a3f]/8 px-4 py-3 text-fl-small leading-snug text-[#b23a3f]">
                  {error}
                </p>
              )}
            </div>
          </div>
          </div>
          </div>

          <div className={`mt-3 shrink-0 items-center justify-between gap-3 border-t border-line pt-3 max-sm:flex-col-reverse max-sm:items-stretch ${step === TOTAL_STEPS && receipt ? "hidden" : "flex"}`}>
            {step > 1 && !locked ? (
              <button
                type="button"
                onClick={back}
                disabled={busy}
                className="h-[clamp(2.5rem,6vh,3rem)] cursor-pointer rounded-full border border-line px-6 max-sm:w-full text-fl-lead font-semibold text-ink transition-colors hover:border-ink disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
              >
                Back
              </button>
            ) : (
              <span className="max-sm:hidden" />
            )}
            <div className="flex items-center gap-5 max-sm:flex-col-reverse max-sm:items-stretch max-sm:gap-2">
              {step === LABS && !data.report1 && !data.report2 && (
                <button type="button" onClick={next} disabled={busy} className="h-[clamp(2.5rem,6vh,3rem)] cursor-pointer px-2 text-fl-lead font-semibold text-accent transition-colors hover:text-brand-hover disabled:opacity-40 max-sm:w-full">
                  Skip for now
                </button>
              )}
              <button
              type="button"
              disabled={!ok || busy || configState !== "ready"}
              onClick={onPrimary}
              className="flex h-[clamp(2.5rem,6vh,3rem)] cursor-pointer items-center justify-center gap-2 rounded-full bg-brand px-7 max-sm:w-full text-fl-lead font-semibold text-white transition-colors duration-200 hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-ink/10 disabled:text-muted/60 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
            >
              {busy && <span aria-hidden="true" className="size-[1.1em] animate-spin rounded-full border-2 border-current/30 border-t-current motion-reduce:animate-none" />}
              <span className="truncate">{label}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Summary aside: what you have chosen so far. The last step (review and pay) shows all of it already, so the aside is left out there. */}
        {step !== TOTAL_STEPS && (
        <aside aria-label="Booking summary" className="min-h-0 overflow-hidden rounded-[20px] bg-card p-6 text-[min(1rem,calc((100dvh-11rem)/27))] max-lg:hidden">
          <p className="m-0 text-[0.75em] font-semibold tracking-[0.08em] text-muted uppercase">Your booking</p>
          {data.product === "package" && planCost_ && !receipt ? (
            <>
              <dl className="mt-[1.2em] mb-0 grid gap-[1em]">
                {[
                  ["Service", "Full treatment package"],
                  ["Cycles", `${planCost_.cycles}${planCost_.discountBps ? ` · save ${planCost_.discountBps / 100}%` : ""}`],
                  ...(planPrices?.eggs.length ? [["Eggs", planCost_.egg?.name ?? "—"]] : []),
                  ["Medication", data.product === "package" && useBookingStore.getState().plan?.med ? `Yes, age ${planCost_.band.label}` : "Not included"],
                  ["Requested date", when || "Suggest a date"],
                ].map(([k, v]) => (
                  <div key={k} className="grid gap-[0.3em]">
                    <dt className="text-[0.8em] text-muted">{k}</dt>
                    <dd className={`m-0 text-[0.95em] font-semibold ${v === "Suggest a date" ? "text-muted" : ""}`}>{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-[1.4em] flex items-baseline justify-between gap-3 border-t border-line pt-[1.2em]">
                <span className="text-[0.95em] font-semibold">Total</span>
                <span className="font-heading text-[1.1em] font-semibold tabular-nums">{ngn(planCost_.total)}</span>
              </div>
              <p className="mt-[0.6em] mb-0 text-[0.8em] text-muted">Estimate. Charged once, at the last step.</p>
            </>
          ) : (
            <p className="mt-[0.9em] mb-0 font-heading text-[1.1em] leading-tight font-semibold">{summary || "Nothing chosen yet"}</p>
          )}
        </aside>
        )}
      </div>
      </div>
      {pay && <PaymentWaiting url={pay.url} opened={pay.opened} checking={checking} onCheck={() => void checkPaid()} onClose={() => setPay(null)} />}
    </div>
  );
}
