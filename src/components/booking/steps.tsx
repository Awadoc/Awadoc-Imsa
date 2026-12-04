"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LuCheck, LuChevronDown, LuChevronLeft, LuChevronRight, LuClock, LuLock, LuMail, LuShieldCheck, LuTrash2, LuUpload } from "react-icons/lu";
import DataProtectionModal from "@/components/DataProtectionModal";
import { getSlots, sendEmailCode, verifyEmailCode } from "@/app/actions/imsa";
import {
  addDays,
  birthYears,
  CHILDREN,
  COUNTRIES,
  dayLabel,
  GENDERS,
  IVF_OPTIONS,
  LAB_OPTIONS,
  DEPENDENT_RELATIONSHIPS,
  RELATIONSHIPS,
  watLabel,
  watParts,
  watToday,
  weekdayOf,
} from "@/lib/imsa/map";
import type { ImsaConfig, Slot } from "@/lib/imsa/types";
import { appointmentDayOff } from "@/lib/imsa/availability";
import { useLoaderStore } from "@/store/useLoaderStore";
import { proofIsFresh, useBookingStore, type Genotype } from "@/store/useBookingStore";
import { chosen, Field, IconBox, inputBase, Notice, optCard, SelectInput, Tick, TextInput, tx } from "@/components/booking/fields";
import { ngn, StepPlan, usePlan } from "@/components/booking/PlanPicker";
import { cycleLabel } from "@/lib/pricingPlan";

/** An amount from the booking service (kobo, which is 1/100 of a naira) shown as naira. This is the amount actually charged. */
export function Naira({ minor }: { minor: number }) {
  return (
    <>
      <span className="font-sans">₦</span>
      {(minor / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}
    </>
  );
}

const DIAL_CODES = ["+234", "+233", "+254", "+27", "+44", "+1", "+971", "+49", "+33", "+353"];
// Flag files live in /public/flags (two-letter codes). Countries without a file have no flag.
const FLAG: Record<string, string> = {
  Nigeria: "ng", Ghana: "gh", Kenya: "ke", "South Africa": "za", Cameroon: "cm", Senegal: "sn", Egypt: "eg",
  "United Kingdom": "gb", Ireland: "ie", "United States": "us", Canada: "ca", "United Arab Emirates": "ae",
  Germany: "de", France: "fr", Netherlands: "nl", Australia: "au",
};
const flagIcon = (country: string) =>
  FLAG[country] ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/flags/${FLAG[country]}.svg`} alt="" width={20} height={14} className="h-3.5 w-5 shrink-0 rounded-xs object-cover shadow-[0_0_0_1px_rgba(0,0,0,0.12)]" />
  ) : (
    <span aria-hidden="true" className="h-3.5 w-5 shrink-0 rounded-xs bg-ink/10" />
  );
// The same flag files for the country-code list (+1 shows the US flag).
const DIAL_FLAG: Record<string, string> = {
  "+234": "ng", "+233": "gh", "+254": "ke", "+27": "za", "+44": "gb", "+1": "us", "+971": "ae", "+49": "de", "+33": "fr", "+353": "ie",
};
const dialFlagIcon = (code: string) =>
  DIAL_FLAG[code] ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/flags/${DIAL_FLAG[code]}.svg`} alt="" width={20} height={14} className="h-3.5 w-5 shrink-0 rounded-xs object-cover shadow-[0_0_0_1px_rgba(0,0,0,0.12)]" />
  ) : null;

const GENOTYPES: { code: Genotype; caption: string }[] = [
  { code: "AS", caption: "Trait" },
  { code: "AC", caption: "Trait" },
  { code: "SS", caption: "Sickle cell" },
  { code: "SC", caption: "HbSC" },
  { code: "?", caption: "Not sure" },
];

// ---- Step 1: you ---------------------------------------------------------------------------

const GENOTYPE_LABEL = (g: { code: Genotype; caption: string }) => `${g.code} · ${g.caption}`;

// A dropdown of the five genotypes ("AS · Trait", ...). The stored value is just the code.
function GenotypePicker({ label, value, onPick }: { label: string; value: Genotype | ""; onPick: (g: Genotype) => void }) {
  const current = GENOTYPES.find((g) => g.code === value);
  return (
    <Field label={label} required>
      <SelectInput
        aria-label={label}
        value={current ? GENOTYPE_LABEL(current) : ""}
        onChange={(v) => {
          const hit = GENOTYPES.find((g) => GENOTYPE_LABEL(g) === v);
          if (hit) onPick(hit.code);
        }}
        options={GENOTYPES.map(GENOTYPE_LABEL)}
        placeholder="Select a genotype"
        drop="down"
      />
    </Field>
  );
}

// Step 2: who the booking is for. A dependent (for example a child) is booked by a parent or guardian, who stays the contact and pays.
export function StepWho() {
  const { data, set } = useBookingStore();
  const opts = [
    { id: "self" as const, t: "Myself", d: "I am the patient.", icon: "M16 19v-1a4 4 0 00-8 0v1M12 11a3 3 0 100-6 3 3 0 000 6z" },
    { id: "dependent" as const, t: "Someone else", d: "For example, my child.", icon: "M15 19v-1a4 4 0 00-8 0v1M11 11a3 3 0 100-6 3 3 0 000 6zM21 19v-1a4 4 0 00-3-3.9M16 5.1a3 3 0 010 5.8" },
  ];
  return (
    <div className="grid gap-5">
      <div role="radiogroup" aria-label="Who is this booking for?" className="grid grid-cols-1 gap-3 bk:grid-cols-2">
        {opts.map((o) => {
          const on = data.who === o.id;
          return (
            <button key={o.id} type="button" role="radio" aria-checked={on} onClick={() => set({ who: o.id })} className={`flex items-center gap-3 p-4.5 ${optCard(on)}`}>
              <IconBox>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={o.icon} />
                </svg>
              </IconBox>
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className={tx.strong}>{o.t}</span>
                <span className={tx.small}>{o.d}</span>
              </span>
              <Tick on={on} />
            </button>
          );
        })}
      </div>
      {data.who === "dependent" && (
        <div className="max-w-md">
          <Field label="Your relationship to the patient" required>
            <SelectInput value={data.dependentRel} onChange={(v) => set({ dependentRel: v })} options={[...DEPENDENT_RELATIONSHIPS]} placeholder="Select an option" />
          </Field>
        </div>
      )}
    </div>
  );
}

// Step 2: who you are and how to reach you. Step 3: the health details. They are two short steps so neither needs scrolling.
export function StepAbout() {
  const { data, set } = useBookingStore();
  const { prices } = usePlan();
  const mine = data.who === "dependent" ? "Your " : "";
  return (
    <div className="grid gap-6">
      {data.product === "package" && prices?.hasAgeBands && (
        <Notice>
          {data.who === "dependent"
            ? "For the full package, the price depends on the patient's age. You'll add it on the next step, so we can show the right price before you pay."
            : "Medication is priced by the female partner's age. If her age doesn't match the band in your plan, we'll update the price before you pay."}
        </Notice>
      )}
      <div className="grid grid-cols-1 gap-x-4 gap-y-5 bk:grid-cols-2">
        <Field label={`${mine}first name`.replace(/^f/, "F")} required>
          <TextInput value={data.first1} onChange={(e) => set({ first1: e.target.value })} placeholder="e.g. Angel" autoComplete="given-name" maxLength={70} />
        </Field>
        <Field label={`${mine}last name`.replace(/^l/, "L")} required>
          <TextInput value={data.last1} onChange={(e) => set({ last1: e.target.value })} placeholder="e.g. Eche" autoComplete="family-name" maxLength={70} />
        </Field>
        <Field label="Email address" required>
          <TextInput type="email" value={data.email} onChange={(e) => set({ email: e.target.value })} placeholder="you@example.com" autoComplete="email" maxLength={254} />
        </Field>
        <div className="grid min-w-0 gap-2">
          <span className={tx.label}>
            WhatsApp number<span className="ml-0.5 text-[#d92d20]">*</span>
          </span>
          <div className="grid grid-cols-[112px_minmax(0,1fr)] gap-2">
            <SelectInput aria-label="Country code" value={data.dial} onChange={(v) => set({ dial: v })} options={DIAL_CODES} placeholder="+" optionIcon={dialFlagIcon} />
            <TextInput type="tel" inputMode="tel" value={data.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="803 000 0000" autoComplete="tel-national" aria-label="WhatsApp number" maxLength={20} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function StepHealth() {
  const { data, set } = useBookingStore();
  const years = useMemo(() => birthYears(), []);
  const dep = data.who === "dependent";
  const my = dep ? "Patient's" : "Your";
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-5 bk:grid-cols-2 bd:grid-cols-3">
      {dep && (
        <>
          <Field label="Patient's first name" required>
            <TextInput value={data.patientFirst} onChange={(e) => set({ patientFirst: e.target.value })} maxLength={70} />
          </Field>
          <Field label="Patient's last name" required>
            <TextInput value={data.patientLast} onChange={(e) => set({ patientLast: e.target.value })} maxLength={70} />
          </Field>
        </>
      )}
      {!dep && (
        <Field label="Relationship" required>
          <SelectInput value={data.relationship} onChange={(v) => set({ relationship: v })} options={[...RELATIONSHIPS]} placeholder="Select an option" />
        </Field>
      )}
      <Field label={`${my} gender`} required>
        <SelectInput value={data.gender1} onChange={(v) => set({ gender1: v })} options={[...GENDERS]} placeholder="Select an option" />
      </Field>
      <Field label={`${my} year of birth`} required>
        <SelectInput value={data.yob1} onChange={(v) => set({ yob1: v })} options={years} placeholder="Select a year" />
      </Field>
      <GenotypePicker label={`${my} genotype`} value={data.geno1} onPick={(g) => set({ geno1: g })} />
      <Field label="Genotype lab results" required>
        <SelectInput value={data.lab} onChange={(v) => set({ lab: v })} options={[...LAB_OPTIONS]} placeholder="Select an option" />
      </Field>
      {!dep && (
        <>
          <Field label="Tried IVF before?" required>
            <SelectInput value={data.ivf} onChange={(v) => set({ ivf: v })} options={[...IVF_OPTIONS]} placeholder="Select an option" />
          </Field>
          <Field label="Children together already" optional>
            <SelectInput value={data.children} onChange={(v) => set({ children: v })} options={[...CHILDREN]} placeholder="Select an option" />
          </Field>
        </>
      )}
    </div>
  );
}

// ---- Step 2: your partner ------------------------------------------------------------------

const GENO_NAME: Record<string, string> = {
  AA: "No sickle cell, no trait",
  AS: "Trait (carrier)",
  AC: "Trait (carrier)",
  SS: "Sickle cell disease",
  SC: "HbSC disease",
  CC: "HbCC (mild)",
};

function alleles(g: Genotype): string[] | null {
  return g === "?" ? null : g === "SC" ? ["S", "C"] : g === "SS" ? ["S", "S"] : g === "AS" ? ["A", "S"] : ["A", "C"];
}

/** Chance of each genotype in a child, from the two parents' genotypes (one allele from each). */
function odds(g1: Genotype, g2: Genotype) {
  const a = alleles(g1), b = alleles(g2);
  if (!a || !b) return null;
  const order = "ASC";
  const tally: Record<string, number> = {};
  for (const x of a)
    for (const y of b) {
      const key = [x, y].sort((p, q) => order.indexOf(p) - order.indexOf(q)).join("");
      tally[key] = (tally[key] ?? 0) + 25;
    }
  return Object.entries(tally);
}

function OddsModal({ result, geno1, geno2, onClose }: { result: [string, number][]; geno1: string; geno2: string; onClose: () => void }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [onClose]);
  return createPortal(
    <div className="booking-scope fixed inset-0 z-80 grid place-items-center p-4 font-sans text-ink">
      <div aria-hidden="true" onClick={onClose} className="book-fade absolute inset-0 bg-[#07110c]/45 backdrop-blur-[3px]" />
      <div role="dialog" aria-modal="true" aria-labelledby="odds-title" className="odds-pop relative grid max-h-[calc(100dvh-2rem)] w-full max-w-110 gap-4 overflow-y-auto rounded-3xl bg-card p-6 shadow-[0_30px_70px_-20px_rgba(0,40,30,0.55)]">
        <div>
        <p className="m-0 text-[12px] font-semibold tracking-[0.08em] text-accent uppercase">
          {geno1} and {geno2}
        </p>
        <h2 id="odds-title" className={`${tx.title} mt-1`}>
          Odds for each pregnancy
        </h2>
        </div>
        <ul className="m-0 grid list-none gap-2 p-0">
          {result.map(([geno, pct]) => (
            <li key={geno} className="grid gap-2 rounded-[14px] bg-band px-3.5 py-3">
              <span className="flex items-center justify-between gap-3">
                <span className={tx.label}>
                  <strong className="font-bold">{geno}</strong> <span className="text-muted">· {GENO_NAME[geno]}</span>
                </span>
                <span className={`${tx.strong} tabular-nums ${geno === "AA" ? "text-accent" : ""}`}>{pct}%</span>
              </span>
              <span className="block h-1.5 overflow-hidden rounded-full bg-line">
                <span className={`block h-full rounded-full ${geno === "AA" ? "bg-brand" : geno === "AS" || geno === "AC" ? "bg-[#d4a72c]" : "bg-[#d92d20]"}`} style={{ width: `${pct}%` }} />
              </span>
            </li>
          ))}
        </ul>
        <p className={tx.small}>These are the chances for each pregnancy without embryo testing. PGT-M lets us choose embryos without sickle cell disease.</p>
        <button type="button" onClick={onClose} autoFocus className="h-12 w-full cursor-pointer rounded-full bg-brand text-[15px] font-semibold text-[#0a0d12] transition-colors hover:bg-brand-hover">
          Got it
        </button>
      </div>
    </div>,
    document.body,
  );
}

export function StepPartner() {
  const { data, set } = useBookingStore();
  const years = useMemo(() => birthYears(), []);
  const result = data.geno1 && data.geno2 ? odds(data.geno1, data.geno2) : null;
  // The odds pop up as a window as soon as both genotypes are chosen (once for each pair); "See the odds" opens it again.
  const pair = `${data.geno1}-${data.geno2}`;
  const [seen, setSeen] = useState("");
  const [again, setAgain] = useState(false);
  const oddsOpen = !!result && (seen !== pair || again);
  const setOddsOpen = (v: boolean) => (v ? setAgain(true) : closeOdds());
  const closeOdds = () => {
    setSeen(pair);
    setAgain(false);
  };
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-1 gap-x-4 gap-y-5 bk:grid-cols-2">
        <Field label="Partner's first name" required>
          <TextInput value={data.first2} onChange={(e) => set({ first2: e.target.value })} placeholder="e.g. John" maxLength={70} />
        </Field>
        <Field label="Partner's last name" required>
          <TextInput value={data.last2} onChange={(e) => set({ last2: e.target.value })} placeholder="e.g. Doe" maxLength={70} />
        </Field>
        <Field label="Partner's gender" required>
          <SelectInput value={data.gender2} onChange={(v) => set({ gender2: v })} options={[...GENDERS]} placeholder="Select an option" />
        </Field>
        <Field label="Partner's year of birth" required>
          <SelectInput value={data.yob2} onChange={(v) => set({ yob2: v })} options={years} placeholder="Select a year" />
        </Field>
        <div className="bk:col-span-2">
          <GenotypePicker label="Partner's genotype" value={data.geno2} onPick={(g) => set({ geno2: g })} />
        </div>
        {data.product === "virtual" && (
          <div className="bk:col-span-2">
            <Field label="Partner's email address" optional hint="We add your partner to the video call. If you leave this empty, only you can join, but you can share your join link with them.">
              <TextInput type="email" value={data.email2} onChange={(e) => set({ email2: e.target.value })} placeholder="partner@example.com" autoComplete="off" maxLength={254} />
            </Field>
          </div>
        )}
      </div>
      {result && (
        <>
          <button type="button" onClick={() => setOddsOpen(true)} className="flex w-full cursor-pointer items-center gap-3 rounded-[14px] bg-band px-4 py-3.5 text-left transition-colors hover:bg-ink/6 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30">
            <IconBox>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
              </svg>
            </IconBox>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className={tx.strong}>See the odds for each pregnancy</span>
              <span className={tx.small}>
                {data.geno1} and {data.geno2}
              </span>
            </span>
            <LuChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted" />
          </button>
          {oddsOpen && <OddsModal result={result} geno1={data.geno1} geno2={data.geno2} onClose={closeOdds} />}
        </>
      )}
    </div>
  );
}

// ---- Step 3: where you live ----------------------------------------------------------------

export function StepLocation() {
  const { data, set } = useBookingStore();
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-5 bk:grid-cols-2">
      <div className="grid bk:col-span-2">
      <Field label="Street address" required>
        <TextInput value={data.street} onChange={(e) => set({ street: e.target.value })} placeholder="House number and street name" autoComplete="street-address" maxLength={300} />
      </Field>
      </div>
        <Field label="City or town" required>
          <TextInput value={data.city} onChange={(e) => set({ city: e.target.value })} autoComplete="address-level2" maxLength={150} />
        </Field>
        <Field label="Postal code" optional>
          <TextInput value={data.postal} onChange={(e) => set({ postal: e.target.value })} autoComplete="postal-code" maxLength={32} />
        </Field>
        <Field label="Country" required>
          <SelectInput value={data.country} onChange={(v) => set({ country: v })} options={COUNTRIES} placeholder="Choose your country" optionIcon={flagIcon} />
        </Field>
        <Field label="State, province or region" required>
          <TextInput value={data.state} onChange={(e) => set({ state: e.target.value })} placeholder="e.g. Abuja" autoComplete="address-level1" maxLength={150} />
        </Field>
    </div>
  );
}

// ---- Step 4: verify your email -------------------------------------------------------------

const RESEND_SECONDS = 60;

// The footer's "Verify email" button checks the code through this: the step registers its check here while it is on screen.
let verifyNow: (() => Promise<boolean>) | null = null;
export const runEmailVerify = () => (verifyNow ? verifyNow() : Promise.resolve(false));

export function StepVerify() {
  const { data, proof, setProof, goTo, emailCode: code, setEmailCode: setCode } = useBookingStore();
  const email = data.email.trim().toLowerCase();
  const [busy, setBusy] = useState<"send" | "verify" | null>(null);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  const forThisEmail = proof && proof.email === email ? proof : null;
  const verified = proofIsFresh(proof, email);
  const expired = !!forThisEmail && forThisEmail.verifiedAt !== null && !verified;
  const sent = !!forThisEmail && forThisEmail.verifiedAt === null;
  const wait = forThisEmail ? Math.max(0, RESEND_SECONDS - Math.floor((now - forThisEmail.sentAt) / 1000)) : 0;

  // Counts the resend wait down.
  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [wait]);

  async function send() {
    setBusy("send");
    setError("");
    // The AwaDoc loader covers the screen while the code is sent, for at least a moment so it never just flashes.
    useLoaderStore.getState().show();
    const started = Date.now();
    const r = await sendEmailCode(email);
    const wait = 700 - (Date.now() - started);
    if (wait > 0) await new Promise((res) => setTimeout(res, wait));
    useLoaderStore.getState().hide();
    setBusy(null);
    if (!r.ok) {
      setError(r.message);
      return;
    }
    setCode("");
    setNow(Date.now());
    setProof({ email, id: r.data.verificationId, sentAt: Date.now(), verifiedAt: null });
  }

  // Returns true when the code was accepted (the footer button then moves on).
  async function verify(): Promise<boolean> {
    const st = useBookingStore.getState();
    const cur = st.proof && st.proof.email === email ? st.proof : null;
    if (!cur || cur.verifiedAt !== null || st.emailCode.length !== 6) return false;
    setBusy("verify");
    setError("");
    const r = await verifyEmailCode(cur.id, email, st.emailCode);
    setBusy(null);
    if (!r.ok) {
      setError(r.code === "EMAIL_CODE_INVALID" ? "That code doesn't match. Check the latest email and try again." : r.message);
      if (r.code === "EMAIL_CODE_INVALID") setCode("");
      return false;
    }
    if (!r.data.verified) {
      setError("That code doesn't match. Check the latest email and try again.");
      return false;
    }
    setProof({ ...cur, id: r.data.verificationId, verifiedAt: Date.now() });
    return true;
  }
  const verifyRef = useRef(verify);
  verifyRef.current = verify;
  useEffect(() => {
    verifyNow = () => verifyRef.current();
    return () => {
      verifyNow = null;
    };
  }, []);

  if (verified)
    return (
      <div className="grid gap-4">
        <div className={`flex items-center gap-3.5 rounded-[14px] border p-4 text-[15px] ${chosen}`}>
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand text-[#0a0d12]">
            <LuCheck aria-hidden="true" />
          </span>
          <span>
            <strong className="block font-semibold">Email verified</strong>
            <span className="text-muted">{email}</span>
          </span>
        </div>
        <Notice>This check stays valid for 15 minutes.</Notice>
      </div>
    );

  return (
    <div className="grid gap-5">
      {expired && <Notice>Your email check has expired. Please ask for a new code.</Notice>}

      {sent ? (
        <>
          <p className="m-0 flex items-start gap-2.5 rounded-xl bg-tint px-3.5 py-3 text-[13px] leading-normal text-accent">
            <LuMail aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            Code sent. Check your inbox and spam folder.
          </p>
          <label className={`grid gap-2 ${tx.label}`}>
            6-digit code
            <input
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, "").slice(0, 6));
                setError("");
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="••••••"
              aria-invalid={!!error}
              className={`h-14 w-full max-w-80 rounded-xl border bg-bg px-4.5 font-mono text-[24px] font-semibold tracking-[12px] text-ink outline-none transition-[border-color,box-shadow] placeholder:text-muted/50 focus:border-brand focus:ring-[3px] focus:ring-brand/25 ${error ? "border-[#b23a3f]" : "border-ink/20"}`}
            />
          </label>
          {error && (
            <p role="alert" className="m-0 text-[13px] font-medium text-[#b23a3f]">
              {error}
            </p>
          )}
          <p className={tx.small}>
            Didn&apos;t get it?{" "}
            <button type="button" onClick={send} disabled={wait > 0 || busy !== null} className="cursor-pointer text-[13px] font-semibold text-accent underline underline-offset-[3px] disabled:cursor-not-allowed disabled:text-muted disabled:no-underline">
              {busy === "send" ? "Sending..." : wait > 0 ? `Resend code in ${wait}s` : "Resend code"}
            </button>
          </p>
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={send}
              disabled={busy !== null}
              className="inline-flex h-12 cursor-pointer items-center rounded-full bg-brand px-6 text-[15px] font-semibold text-[#0a0d12] transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === "send" ? "Sending..." : "Send code"}
            </button>
            <button type="button" onClick={() => goTo(4)} className="inline-flex h-12 cursor-pointer items-center rounded-full px-4 text-[15px] font-semibold text-accent transition-colors hover:bg-tint">
              Change email
            </button>
          </div>
          {error && (
            <p role="alert" className="m-0 text-[13px] font-medium text-[#b23a3f]">
              {error}
            </p>
          )}
        </>
      )}
    </div>
  );
}

// ---- Step 5: how you want to book ----------------------------------------------------------

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const pad = (n: number) => String(n).padStart(2, "0");

/** A month calendar of WAT days. `isOff` says which days can't be picked. */
function Calendar({ value, onPick, isOff, legend, startDay }: { value: string; onPick: (iso: string) => void; isOff: (iso: string) => boolean; legend: string; startDay: string }) {
  const todayKey = watToday();
  const [ty, tm] = todayKey.split("-").map(Number);
  const first = (value || startDay || todayKey).split("-").map(Number);
  const [view, setView] = useState({ y: first[0], m: first[1] - 1 });
  const [months, setMonths] = useState(false); // the title opens a list of the next 12 months

  const lead = (new Date(Date.UTC(view.y, view.m, 1)).getUTCDay() + 6) % 7; // Monday first
  const count = new Date(Date.UTC(view.y, view.m + 1, 0)).getUTCDate();
  const atCurrent = view.y === ty && view.m === tm - 1;
  const shift = (by: number) => {
    const d = new Date(Date.UTC(view.y, view.m + by, 1));
    setView({ y: d.getUTCFullYear(), m: d.getUTCMonth() });
  };
  const arrow = "flex size-8 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-band disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

  return (
    <div>
      <div className="flex items-center justify-between px-1 pb-2.5">
        <button type="button" aria-expanded={months} onClick={() => setMonths((v) => !v)} className={`${tx.h2} flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg transition-colors hover:text-accent`}>
          {MONTHS[view.m]} {view.y}
          <LuChevronDown aria-hidden="true" className={`size-3.5 transition-transform duration-200 ${months ? "rotate-180" : ""}`} />
        </button>
        <div className="flex gap-1">
          <button type="button" aria-label="Previous month" disabled={atCurrent} onClick={() => shift(-1)} className={arrow}>
            <LuChevronLeft aria-hidden="true" className="size-3.5" />
          </button>
          <button type="button" aria-label="Next month" onClick={() => shift(1)} className={arrow}>
            <LuChevronRight aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      </div>
      {months ? (
        <div className="book-pop grid grid-cols-3 gap-1.5">
          {Array.from({ length: 12 }, (_, i) => {
            const d = new Date(Date.UTC(ty, tm - 1 + i, 1));
            const on = d.getUTCFullYear() === view.y && d.getUTCMonth() === view.m;
            return (
              <button
                key={i}
                type="button"
                onClick={() => {
                  setView({ y: d.getUTCFullYear(), m: d.getUTCMonth() });
                  setMonths(false);
                }}
                className={`min-h-11 cursor-pointer rounded-[10px] text-[14px] font-medium transition-colors ${on ? "bg-brand font-semibold text-[#0a0d12]" : "hover:bg-band"}`}
              >
                {MONTHS[d.getUTCMonth()].slice(0, 3)}
                {d.getUTCFullYear() !== ty && <span className="block text-[12px] font-normal opacity-70">{d.getUTCFullYear()}</span>}
              </button>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-0.5 text-center">
          {DAYS.map((d) => (
            <span key={d} className="py-1 text-[13px] font-semibold text-muted">
              {d}
            </span>
          ))}
          {Array.from({ length: lead }).map((_, i) => (
            <span key={`b${i}`} />
          ))}
          {Array.from({ length: count }).map((_, i) => {
            const key = `${view.y}-${pad(view.m + 1)}-${pad(i + 1)}`;
            const off = key < todayKey || isOff(key);
            const on = value === key;
            return (
              <button
                key={key}
                type="button"
                disabled={off}
                aria-pressed={on}
                aria-label={dayLabel(key)}
                onClick={() => onPick(key)}
                className={`relative grid h-10 cursor-pointer place-items-center rounded-[10px] text-[14px] transition-colors disabled:cursor-default disabled:opacity-45 disabled:hover:bg-transparent ${
                  on ? "bg-brand font-semibold text-[#0a0d12]" : "font-medium text-ink hover:bg-band"
                } ${off ? "text-muted" : ""}`}
              >
                {i + 1}
                {key === todayKey && <span aria-hidden="true" className="absolute bottom-1.25 size-1 rounded-full bg-[#f59e0b]" />}
              </button>
            );
          })}
        </div>
      )}
      <p className="m-0 px-1 pt-2 text-[12px] leading-normal text-muted">{legend}</p>
    </div>
  );
}

/** Morning / Afternoon switch. */
function PeriodTabs({ value, onChange, names }: { value: number; onChange: (i: number) => void; names: string[] }) {
  return (
    <div role="tablist" aria-label="Time of day" className="inline-flex gap-0.5 rounded-full bg-band p-1">
      {names.map((n, i) => (
        <button
          key={n}
          type="button"
          role="tab"
          aria-selected={value === i}
          onClick={() => onChange(i)}
          className={`h-8 cursor-pointer rounded-full px-3.5 text-[13px] font-semibold transition-colors ${value === i ? "bg-card text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]" : "text-muted"}`}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

/** One time button. */
function TimeBtn({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-11 cursor-pointer place-items-center rounded-xl border text-[14px] transition-colors disabled:cursor-default disabled:opacity-50 ${
        on ? "border-brand bg-brand font-semibold text-[#0a0d12]" : "border-line font-medium text-ink hover:border-brand disabled:hover:border-line"
      }`}
    >
      {children}
    </button>
  );
}

/** The right-hand card of the date step: the day's title, the Morning / Afternoon switch and the time buttons. */
function TimeCard({ title, tabs, children, note }: { title: string; tabs?: ReactNode; children: ReactNode; note?: string }) {
  return (
    <div className="grid min-w-0 content-start gap-3.5 rounded-2xl border border-line p-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <span className="grid gap-0.5">
          <span className={tx.h2}>{title}</span>
          <span className={tx.small}>West Africa Time (WAT)</span>
        </span>
        {tabs}
      </div>
      <div className="grid grid-cols-3 gap-2 bd:grid-cols-4">{children}</div>
      {note && <p className="m-0 text-[12px] leading-normal text-muted">{note}</p>}
    </div>
  );
}

// Half hour times for a package preference: morning 8:00 to 12:00, afternoon 12:00 to 5:00 (West Africa Time).
type Half = { hour: number; minute: 0 | 30; ampm: "AM" | "PM" };
const TIME_GROUPS: { name: string; range: string; slots: Half[] }[] = [
  {
    name: "Morning",
    range: "8:00 AM to 12:00 PM",
    slots: [8, 9, 10, 11].flatMap((hour) => ([0, 30] as const).map((minute) => ({ hour, minute, ampm: "AM" as const }))),
  },
  {
    name: "Afternoon",
    range: "12:00 PM to 5:00 PM",
    slots: [12, 1, 2, 3, 4].flatMap((hour) => ([0, 30] as const).map((minute) => ({ hour, minute, ampm: "PM" as const }))),
  },
];

export function formatTime(d: { hour: number | null; minute: number; ampm: string }) {
  return d.hour === null ? "" : `${d.hour}:${pad(d.minute)} ${d.ampm}`;
}

function PreferredTimes() {
  const { data, set } = useBookingStore();
  const hasDate = !!data.date;
  const [period, setPeriod] = useState(data.ampm === "PM" ? 1 : 0);
  const group = TIME_GROUPS[period];
  return (
    <TimeCard
      title={hasDate ? dayLabel(data.date) : "Pick a date first"}
      tabs={<PeriodTabs value={period} onChange={setPeriod} names={TIME_GROUPS.map((g) => g.name)} />}
      note="This is the time you'd like. Our team confirms your appointment after payment."
    >
      {group.slots.map((sl) => {
        const on = data.hour === sl.hour && data.minute === sl.minute && data.ampm === sl.ampm;
        return (
          <TimeBtn key={`${sl.hour}${sl.minute}${sl.ampm}`} on={on} disabled={!hasDate} onClick={() => set({ hour: sl.hour, minute: sl.minute, ampm: sl.ampm })}>
            {sl.hour}:{pad(sl.minute)} {sl.ampm}
          </TimeBtn>
        );
      })}
    </TimeCard>
  );
}

// The slots the service has published, from now to about three months ahead.
export function useSlots() {
  const [state, setState] = useState<{ status: "loading" | "ready" | "error"; items: Slot[]; message: string }>({ status: "loading", items: [], message: "" });
  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: "loading" }));
    const from = new Date();
    const to = new Date(from.getTime() + 90 * 24 * 60 * 60 * 1000);
    const r = await getSlots(from.toISOString(), to.toISOString());
    if (!r.ok) setState({ status: "error", items: [], message: r.message });
    else setState({ status: "ready", items: r.data.items, message: "" });
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  // Times inside the lead days window (for example anything less than 2 days away when the lead is 2), outside the bookable dates or on an excluded weekday
  // would be refused when the booking is submitted, so they are not offered at all. That way nobody gets an error just before paying.
  const config = useBookingStore((st) => st.config);
  const items = useMemo(() => {
    if (!config) return state.items;
    const earliest = addDays(watToday(), config.minLeadDays);
    return state.items.filter((slot) => {
      const day = watParts(slot.startsAt).day;
      if (day < earliest) return false;
      if (config.startDate && day < config.startDate) return false;
      if (config.endDate && day > config.endDate) return false;
      return !config.excludedWeekdays.includes(weekdayOf(day));
    });
  }, [state.items, config]);
  return { ...state, items, reload: load };
}

/** Pick a published consultation slot: a calendar of the days that have one, then that day's times. */
export function SlotPicker({
  slots,
  value,
  onPick,
  day: dayProp,
  onDay,
}: {
  slots: Slot[];
  value: string;
  onPick: (slot: Slot) => void;
  day?: string;
  onDay?: (day: string) => void;
}) {
  const byDay = useMemo(() => {
    const m = new Map<string, Slot[]>();
    for (const s of slots) {
      const day = watParts(s.startsAt).day;
      m.set(day, [...(m.get(day) ?? []), s]);
    }
    return m;
  }, [slots]);
  const chosenSlot = slots.find((s) => s.slotId === value);
  const [dayState, setDayState] = useState(chosenSlot ? watParts(chosenSlot.startsAt).day : "");
  const day = dayProp ?? dayState;
  const setDay = onDay ?? setDayState;
  const firstDay = [...byDay.keys()].sort()[0] ?? "";
  const times = day ? (byDay.get(day) ?? []) : [];
  const isPm = (s: Slot) => watParts(s.startsAt).time.endsWith("PM");
  const [period, setPeriod] = useState<number | null>(null);
  // Which half of the day is open: the one the visitor picked, else the one holding the chosen time, else the first half that has a time.
  const open = period ?? (chosenSlot && times.includes(chosenSlot) ? (isPm(chosenSlot) ? 1 : 0) : times.length && times.every(isPm) ? 1 : 0);
  const shown = times.filter((s) => isPm(s) === (open === 1));

  return (
    <div className="grid grid-cols-1 items-start gap-4 bk:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="min-w-0 rounded-2xl border border-line p-3.5">
        <Calendar value={day} onPick={(d) => { setDay(d); setPeriod(null); }} isOff={(iso) => !byDay.has(iso)} legend="Today · days with a free time are shown in full" startDay={firstDay} />
      </div>
      <TimeCard
        title={day ? dayLabel(day) : "Pick a date first"}
        tabs={<PeriodTabs value={open} onChange={setPeriod} names={["Morning", "Afternoon"]} />}
        note={day && shown.length === 0 ? `No ${open === 1 ? "afternoon" : "morning"} times on this day.` : "Showing a time doesn't hold it. Someone else may take it first; if so, you'll be asked to choose another."}
      >
        {shown.map((s) => (
          <TimeBtn key={s.slotId} on={s.slotId === value} onClick={() => onPick(s)}>
            {watParts(s.startsAt).time}
          </TimeBtn>
        ))}
      </TimeCard>
    </div>
  );
}

/** Whether a package preference can be made on a WAT day (inside the service's window, far enough ahead, not on an excluded weekday). */
export function packageDayOff(iso: string, c: ImsaConfig) {
  return appointmentDayOff(iso, c);
}

export function StepService() {
  const { data, set, config } = useBookingStore();
  const { prices } = usePlan();
  if (!config) return null;
  const pkg = config.packages.find((p) => p.id === config.defaultPackageId) ?? config.packages[0];
  // "From" price: the default package with the first egg option, per cycle (the config's package lines do not include IVF).
  const fromMinor = prices && prices.eggs.length ? Math.round(prices.packageNgn * 100) : config.fullPackageFeeMinor;
  const products = [
    {
      id: "virtual" as const,
      title: "Virtual counselling",
      price: <Naira minor={config.virtualFeeMinor} />,
      sub: `A one-to-one online session of ${config.slotMinutes} minutes with an AwaDoc doctor. Available in any country.`,
      hint: "Pick a time that suits you",
      off: false,
      icon: "M4 5h16v11H4zM8 20h8M12 16v4",
    },
    {
      id: "package" as const,
      title: "Full treatment package",
      price: pkg ? <Naira minor={fromMinor} /> : null,
      sub: "Counselling, IVF and embryo testing (PGT-M) at IMSA, Abuja.",
      hint: "Price depends on your plan",
      off: !config.packageEnabled,
      icon: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
    },
  ];

  return (
    <div role="radiogroup" aria-label="What would you like to book?" className="grid grid-cols-1 gap-3 bk:grid-cols-2">
      {products.map((p) => {
        const on = data.product === p.id;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={p.off}
            onClick={() => set({ product: p.id })}
            className={`grid content-start gap-3.5 p-4.5 ${p.off ? "cursor-not-allowed rounded-[14px] border-[1.5px] border-line bg-bg opacity-45" : optCard(on)}`}
          >
            <span className="flex items-center gap-3">
              <IconBox>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={p.icon} />
                </svg>
              </IconBox>
              <span className={`${tx.strong} flex-1`}>{p.title}</span>
              <Tick on={on} />
            </span>
            <span className={`${tx.small} text-ink/80`}>{p.off ? "Not open for booking right now" : p.sub}</span>
            {p.price && !p.off && (
              <span className="flex items-baseline justify-between gap-2 border-t border-line pt-3">
                <span className={tx.strong}>
                  {p.id === "package" && <span className="mr-1">From</span>}
                  {p.price}
                </span>
                <span className={`${tx.small} text-right`}>{p.hint}</span>
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function StepBook() {
  const { data, set, config } = useBookingStore();
  const slots = useSlots();
  const [vday, setVday] = useState(() => (data.slotStartsAt ? watParts(data.slotStartsAt).day : ""));
  if (!config) return null;

  return (
    <div className="grid gap-4">
      {data.product === "virtual" && (
        <>
          {slots.status === "loading" && <Notice>Loading the free times...</Notice>}
          {slots.status === "error" && (
            <Notice>
              {slots.message}{" "}
              <button type="button" onClick={() => void slots.reload()} className="cursor-pointer font-semibold text-accent underline underline-offset-4">
                Try again
              </button>
            </Notice>
          )}
          {slots.status === "ready" && slots.items.length === 0 && <Notice>There are no free consultation times right now. Please check again soon, or book the full treatment package.</Notice>}
          {slots.status === "ready" && slots.items.length > 0 && (
            <SlotPicker slots={slots.items} value={data.slotId} onPick={(s) => set({ slotId: s.slotId, slotStartsAt: s.startsAt })} day={vday} onDay={setVday} />
          )}
        </>
      )}

      {data.product === "package" && (
        <div className="grid grid-cols-1 items-start gap-4 bk:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="min-w-0 rounded-2xl border border-line p-3.5">
            <Calendar
              value={data.date}
              onPick={(d) => set({ date: d })}
              isOff={(iso) => packageDayOff(iso, config)}
              legend="Today · only days we can take bookings are shown"
              startDay={addDays(watToday(), config.minLeadDays)}
            />
          </div>
          <PreferredTimes />
        </div>
      )}
    </div>
  );
}

// The consents are their own step, after the date and time.
const stampNow = () => new Date().toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// The agreement step: a card that opens the Client Services Agreement page (it brings the visitor back here), then one box for each person to tick.
export function StepConsent() {
  const { data, set } = useBookingStore();
  const dep = data.who === "dependent";
  const signers: { key: "agreeSelf" | "agreePartner"; name: string; role: string }[] = [
    {
      key: "agreeSelf",
      name: `${data.first1.trim()} ${data.last1.trim()}`.trim() || "You",
      role: dep ? "Main contact · you" : `${data.gender1 === "Male" ? "Male" : "Female"} partner · you`,
    },
    ...(dep ? [] : [{ key: "agreePartner" as const, name: `${data.first2.trim()} ${data.last2.trim()}`.trim() || "Your partner", role: `${data.gender2 === "Female" ? "Female" : "Male"} partner` }]),
  ];
  const link = (
    <Link href="/agreement?from=booking" className="font-semibold text-accent underline underline-offset-[3px]">
      AwaDoc Genomics Client Services Agreement
    </Link>
  );
  return (
    <section className="grid gap-6">
      <div className="grid gap-2.5">
        <h2 className={tx.h2}>{dep ? "You need to agree" : "Each of you needs to agree"}</h2>
        {signers.map((o) => {
          const on = !!data[o.key];
          return (
            <label key={o.key} className={`relative flex items-start gap-3 p-4 ${optCard(on)}`}>
              <input
                type="checkbox"
                checked={on}
                onChange={() => set({ [o.key]: on ? "" : stampNow() })}
                aria-label={`${o.name} agrees to the Client Services Agreement`}
                className="pointer-events-none absolute size-px opacity-0"
              />
              <span className="mt-0.5">
                <Tick on={on} square />
              </span>
              <span className="grid min-w-0 flex-1 gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className={tx.strong}>{o.name}</span>
                  <span className="inline-flex h-5.5 items-center rounded-full bg-band px-2 text-[12px] font-semibold text-muted">{o.role}</span>
                </span>
                <span className={tx.body}>
                  I have read and agree to the {link}, including consent to AwaDoc processing my genetic and health data.
                </span>
                {on && <span className="text-[13px] font-semibold text-accent">Agreed · {data[o.key]}</span>}
              </span>
            </label>
          );
        })}
        <Link href="/privacy" target="_blank" className="w-fit text-[14px] font-semibold text-accent underline underline-offset-[3px]">
          Read how we protect your data
        </Link>
      </div>

      <div className="grid gap-2 rounded-[14px] border border-line px-4 py-3.5">
        <span className="text-[13px] leading-[1.4] font-semibold text-ink">By ticking, {dep ? "you confirm" : "each of you confirms"} that you:</span>
        <ul className="m-0 grid list-disc gap-1 pl-5 text-[12px] leading-normal text-muted">
          <li>have read and understood the Agreement and AwaDoc&apos;s privacy notice</li>
          <li>consent to AwaDoc processing your genetic and health data to provide your care</li>
          <li>consent to AwaDoc sharing that data with IMSA, our clinical partner, as the Agreement describes</li>
          <li>understand that IVF and PGT-M can&apos;t guarantee a pregnancy or result (Section 8)</li>
        </ul>
      </div>
    </section>
  );
}

// ---- Step 6: lab reports -------------------------------------------------------------------

const REPORT_TYPES = /\.(pdf|jpe?g|png|gif|webp|heic|heif)$/i;
const MAX_REPORT = 20 * 1024 * 1024;
const fileSize = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`);

function UploadTile({ name, file, onPick }: { name: string; file: File | null; onPick: (f: File | null) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);

  const choose = (f?: File) => {
    if (!f) return;
    if (!REPORT_TYPES.test(f.name)) return setError("Use a PDF or an image (JPEG, PNG, GIF, WebP or HEIC).");
    if (f.size === 0) return setError("That file is empty.");
    if (f.size > MAX_REPORT) return setError("That file is larger than 20 MB.");
    setError("");
    onPick(f);
  };
  const isPdf = !!file && /\.pdf$/i.test(file.name);
  const initial = (name.trim()[0] ?? "?").toUpperCase();

  return (
    <div className={`grid min-w-0 content-start gap-3 rounded-2xl border bg-band p-3.5 ${file ? "border-brand/30" : "border-line"}`}>
      <input
        ref={ref}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.gif,.webp,.heic,.heif,image/*,application/pdf"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          choose(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <div className="flex items-center gap-2.5">
        <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-tint text-[13px] font-bold text-accent">
          {initial}
        </span>
        <span className={`${tx.strong} min-w-0 flex-1 truncate`}>{name}&apos;s report</span>
        <span className={`shrink-0 text-[13px] font-semibold ${file ? "text-accent" : "text-muted"}`}>{file ? "Added" : "Not added"}</span>
      </div>
      {file ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-brand/30 bg-card py-2.5 pr-2.5 pl-3">
          <span className={`grid h-9.5 w-8.5 shrink-0 place-items-center rounded-lg text-[12px] font-bold ${isPdf ? "bg-[#fdecec] text-[#b23a3f]" : "bg-tint text-accent"}`}>{isPdf ? "PDF" : "IMG"}</span>
          <span className="grid min-w-0 flex-1">
            <span className={`${tx.label} truncate`}>{file.name}</span>
            <span className={tx.small}>{fileSize(file.size)}</span>
          </span>
          <button
            type="button"
            onClick={() => onPick(null)}
            aria-label={`Remove ${file.name}`}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-ink transition-colors hover:bg-band"
          >
            <LuTrash2 aria-hidden="true" className="size-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => ref.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            choose(e.dataTransfer.files?.[0]);
          }}
          className={`grid cursor-pointer justify-items-center gap-1.5 rounded-[14px] border-[1.5px] border-dashed px-3.5 py-4.5 text-center transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 ${over ? "border-brand bg-tint" : "border-ink/20 bg-card hover:border-brand hover:bg-tint"}`}
        >
          <IconBox>
            <LuUpload aria-hidden="true" className="size-4.5" />
          </IconBox>
          <span className={tx.strong}>
            <span className="max-bk:hidden">Drop a file or browse</span>
            <span className="hidden max-bk:inline">Tap to add a file</span>
          </span>
          <span className={tx.small}>PDF, JPG or PNG · up to 20 MB</span>
        </button>
      )}
      {error && <em className="text-[13px] not-italic text-[#d92d20]">{error}</em>}
    </div>
  );
}

export function StepLabs() {
  const { data, set, config } = useBookingStore();
  const added = [data.report1, data.report2].filter(Boolean).length;

  return (
    <div className="grid gap-4">
      {config?.reportsAvailable ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <h3 className={tx.h2}>Genotype reports</h3>
              <span className="inline-flex h-5.5 items-center rounded-full bg-tint px-2 text-[12px] font-semibold text-accent">Recommended</span>
            </span>
            <span className="text-[13px] font-semibold text-ink">{added} of 2 added</span>
          </div>
          <div className="grid grid-cols-1 gap-3 bk:grid-cols-2">
            <UploadTile name={data.first1.trim() || "Your"} file={data.report1} onPick={(f) => set({ report1: f })} />
            <UploadTile name={data.first2.trim() || "Partner"} file={data.report2} onPick={(f) => set({ report2: f })} />
          </div>
          <p className="m-0 flex items-start gap-2.5 rounded-xl bg-band px-3.5 py-3 text-[13px] leading-normal text-muted">
            <LuLock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent" />
            <span>
              Only our care team can open your reports. No report yet? Skip this and we&apos;ll arrange your test.{" "}
              <DataProtectionModal className="inline cursor-pointer font-semibold text-accent underline underline-offset-4">How we protect them</DataProtectionModal>
            </span>
          </p>
        </>
      ) : (
        <Notice>Uploading reports isn&apos;t available right now. You can continue without them and share your reports with our team later.</Notice>
      )}
    </div>
  );
}

// ---- Step 7: review and pay ----------------------------------------------------------------

const ICONS = {
  clip: "M9 4h6v3H9zM6 6h12v15H6zM9 12h6M9 16h4",
  users: "M15 19v-1a4 4 0 00-8 0v1M11 11a3 3 0 100-6 3 3 0 000 6zM21 19v-1a4 4 0 00-3-3.9M16 5.1a3 3 0 010 5.8",
  pin: "M12 21s7-6 7-11a7 7 0 10-14 0c0 5 7 11 7 11zM12 12a2 2 0 100-4 2 2 0 000 4z",
  cal: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4",
};

type Group = { title: string; icon: string; onEdit: () => void; rows: [string, string][] };

function ReviewGroups({ groups }: { groups: Group[] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line">
      {groups.map((g, i) => (
        <section key={g.title} className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-4 ${i ? "border-t border-line" : ""}`}>
          <div className="grid min-w-0 gap-2">
            <h3 className={`${tx.h2} leading-9`}>{g.title}</h3>
            <dl className="m-0 flex flex-wrap gap-x-10 gap-y-3">
              {g.rows.map(([k, v]) => (
                <div key={k} className="max-w-full min-w-0">
                  <dt className={tx.small}>{k}</dt>
                  <dd className={`${tx.label} m-0 mt-0.5 font-semibold wrap-anywhere`}>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          <button type="button" onClick={g.onEdit} aria-label={`Edit ${g.title}`} className="h-9 cursor-pointer rounded-full px-3.5 text-[14px] font-semibold text-ink shadow-[inset_0_0_0_1px_var(--line)] transition-colors hover:bg-band">
            Edit
          </button>
        </section>
      ))}
    </div>
  );
}

export function StepPay() {
  const { data, receipt, config, goTo, working } = useBookingStore();
  const { cost, plan } = usePlan();
  const virtual = data.product === "virtual";
  const pricing = receipt?.pricing;
  const po = pricing?.packageSelection?.purchaseOptions;
  const when =
    virtual && data.slotStartsAt
      ? watLabel(data.slotStartsAt)
      : data.date && data.hour !== null
        ? `${dayLabel(data.date)}, ${formatTime(data)} (West Africa Time)`
        : "—";
  const what = virtual ? "Virtual counselling" : "Full treatment package";
  const contact = `${data.first1.trim()} ${data.last1.trim()}`.trim() || "—";
  const estimate = !pricing && !virtual;
  const toMinor = (n: number) => Math.round(n * 100);

  // What is being paid for. Once the booking is saved these are the service's own lines and amounts; before that, the same prices from the config.
  type Line = { name: string; sub?: string; minor: number };
  let lines: Line[];
  if (pricing) {
    lines = pricing.packageItems.length ? pricing.packageItems.map((i) => ({ name: i.name, minor: i.priceMinor })) : [{ name: what, minor: pricing.amountMinor }];
  } else if (virtual) {
    lines = [{ name: what, sub: `One-to-one online session with an AwaDoc doctor`, minor: config?.virtualFeeMinor ?? 0 }];
  } else {
    lines = (cost?.lines ?? []).map((l) => ({ name: l.name, sub: l.sub, minor: toMinor(l.ngn) }));
  }
  const cycles = pricing ? (po?.cycles ?? 1) : (cost?.cycles ?? 1);
  const subtotal = pricing ? (po?.subtotalMinor ?? 0) : toMinor(cost?.subtotal ?? 0);
  const discount = pricing ? (po?.discountMinor ?? 0) : toMinor(cost?.saving ?? 0);
  const discountBps = pricing ? (po?.discountBps ?? 0) : (cost?.discountBps ?? 0);
  const total = pricing ? pricing.amountMinor : virtual ? (config?.virtualFeeMinor ?? 0) : toMinor(cost?.total ?? 0);

  // The booking is saved: the review is not shown a second time. This is the payment screen, with the booking number; its button does the same as Pay in the footer.
  if (receipt)
    return (
      <div className="grid gap-4">
        <div className="grid gap-3.5 rounded-2xl bg-band p-5">
          <p className={`m-0 ${tx.over}`}>Payment partner checkout · external page</p>
          <p className={tx.num}>
            <Naira minor={receipt.pricing.amountMinor} />
          </p>
          <p className={tx.small}>
            AwaDoc Genomics · <span className="font-mono font-semibold text-ink">{receipt.reference}</span>
          </p>
          <div className="grid grid-cols-1 gap-2.5 bk:grid-cols-2">
            <span className="flex min-h-11 items-center rounded-xl border border-line bg-card px-3.5 py-2 text-[13px] leading-snug text-muted">Card · Bank transfer · Mobile money</span>
            <span className="flex h-11 items-center rounded-xl border border-line bg-card px-3.5 text-[13px] text-muted">Payment details</span>
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("booking:pay"))}
            disabled={working}
            className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-brand text-[15px] font-semibold text-[#0a0d12] transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {working ? (
              "Opening payment..."
            ) : (
              <>
                <LuLock aria-hidden="true" className="size-4" />
                Pay <Naira minor={receipt.pricing.amountMinor} />
              </>
            )}
          </button>
        </div>
        <p className={tx.small}>The payment page opens in a new tab. Please keep this window open: your confirmation shows here as soon as the payment goes through.</p>
      </div>
    );

  const dep = data.who === "dependent";
  const groups: Group[] = [
    ...(!virtual && cost && plan
      ? [
          {
            title: "Your plan",
            icon: ICONS.clip,
            onEdit: () => goTo(2),
            rows: [
              ["Cycles", `${cycleLabel(cost.cycles)} ${cost.cycles === 1 ? "cycle" : "cycles"}${cost.discountBps ? ` · save ${cost.discountBps / 100}%` : ""}`],
              ...(cost.egg ? [["Eggs", cost.egg.name]] : []),
              ["Medication", plan.med ? `Yes, age ${cost.band.label}` : "Not included"],
            ] as [string, string][],
          },
        ]
      : []),
    {
      title: "People",
      icon: ICONS.users,
      onEdit: () => goTo(4),
      rows: dep
        ? [
            ["Main contact", contact],
            ["Patient", `${data.patientFirst.trim()} ${data.patientLast.trim()}`.trim() || "—"],
            ["Agreement", data.agreeSelf ? "Agreed" : "Not agreed yet"],
          ]
        : [
            ["Main contact", contact],
            ["Partner", `${data.first2.trim()} ${data.last2.trim()}`.trim() || "—"],
            ["Genotypes", `${data.geno1 || "?"} and ${data.geno2 || "?"}`],
            ...(virtual && data.email2.trim() ? ([["Partner's email", data.email2.trim()]] as [string, string][]) : []),
            ["Agreement", data.agreeSelf && data.agreePartner ? "Both agreed" : "Not agreed yet"],
          ],
    },
    {
      title: "Contact",
      icon: ICONS.pin,
      onEdit: () => goTo(7),
      rows: [
        ["Email", data.email.trim() || "—"],
        ["WhatsApp", data.phone.trim() ? `${data.dial} ${data.phone.trim()}` : "—"],
        ["City", data.city.trim() || "—"],
      ],
    },
    {
      title: virtual ? "Session" : "Appointment",
      icon: ICONS.cal,
      onEdit: () => goTo(9),
      rows: [
        [virtual ? "Where" : "Clinic", virtual ? "Online" : "IMSA, Abuja"],
        [virtual ? "Time" : "Requested start", when],
      ],
    },
  ];

  const itemsTitle = virtual ? "Order summary" : cycles > 1 ? "Each cycle includes" : "Your package includes";
  const mutedWhite = "text-[#8a93a0]";

  return (
    <div className="grid grid-cols-1 items-start gap-5 bd:grid-cols-[minmax(0,1fr)_360px]">
      <ReviewGroups groups={groups} />
      <aside aria-label="Order summary" className="overflow-hidden rounded-[20px] bg-[#1d1d29] text-[#c9cfd8] in-data-[theme=dark]:bg-[#0b0e13] bd:sticky bd:top-28">
        <div className="px-5 pt-4.5 pb-2">
          <span className={`${tx.over} text-[#8a93a0]`}>{itemsTitle}</span>
          <dl className="m-0 mt-2 grid">
            {lines.map((l, i) => (
              <div key={`${l.name}-${i}`} className="flex justify-between gap-3 py-1.75">
                <dt className="text-[14px]">{l.name}</dt>
                <dd className="m-0 text-[14px] font-semibold whitespace-nowrap text-white tabular-nums">
                  <Naira minor={l.minor} />
                </dd>
              </div>
            ))}
            {cycles > 1 && subtotal > 0 && (
              <div className="flex justify-between gap-3 py-1.75">
                <dt className="text-[14px]">× {cycles} cycles</dt>
                <dd className="m-0 text-[14px] font-semibold whitespace-nowrap text-white tabular-nums">
                  <Naira minor={subtotal} />
                </dd>
              </div>
            )}
            {discount > 0 && (
              <div className="flex justify-between gap-3 py-1.75">
                <dt className="text-[14px]">Plan discount ({discountBps / 100}%)</dt>
                <dd className="m-0 text-[14px] font-semibold whitespace-nowrap text-[#3fd0b1] tabular-nums">
                  −<Naira minor={discount} />
                </dd>
              </div>
            )}
          </dl>
        </div>
        <div className="grid gap-3.5 border-t border-white/8 bg-white/4 px-5 pt-4 pb-5">
          <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1.5">
            <span className="grid gap-0.5">
              <span className={`text-[13px] ${mutedWhite}`}>{estimate ? "Estimated total" : "Total to pay"}</span>
              <span className={`text-[13px] ${mutedWhite}`}>{cycles > 1 ? `${ngn(total / 100 / cycles)} per cycle · one payment` : "One payment"}</span>
            </span>
            <span className={`${tx.num} text-white`}>
              <Naira minor={total} />
            </span>
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("booking:pay"))}
            disabled={working}
            className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-brand text-[15px] font-semibold text-[#0a0d12] transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60 max-bd:hidden"
          >
            <LuLock aria-hidden="true" className="size-4" />
            {working ? "Saving..." : "Confirm booking"}
          </button>
          <span className={`flex items-center gap-2 text-[12px] ${mutedWhite}`}>
            <LuShieldCheck aria-hidden="true" className="size-3.5 shrink-0 text-brand" />
            Charged once · Card, bank transfer or mobile money
          </span>
          {virtual && data.slotStartsAt && (
            <span className={`flex items-start gap-2 text-[12px] ${mutedWhite}`}>
              <LuClock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              We hold your time for 15 minutes while you pay.
            </span>
          )}
          {estimate && (
            <span className={`flex items-start gap-2 text-[12px] ${mutedWhite}`}>
              <LuClock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              When you confirm, we save your booking and show the exact price. Nothing is charged until you press Pay.
            </span>
          )}
        </div>
      </aside>
    </div>
  );
}

export { StepPlan };
