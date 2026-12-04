"use client";

import { useEffect, useRef, useState, type ComponentType, type InputHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { LuChevronDown } from "react-icons/lu";

type Icon = ComponentType<{ className?: string }>;

// The look of a chosen option everywhere in the booking form (mint tint, like the EHR's Add patient).
export const chosen = "border-brand/55 bg-brand/10 text-accent";

// 48px boxes with a 12px radius and a thin border; mint ring on focus. 16px text on a phone (so iOS doesn't zoom in), 15px otherwise.
export const inputBase =
  "h-12 w-full min-w-0 rounded-xl border border-ink/20 bg-bg text-[16px] bk:text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted/70 hover:border-ink/30 focus:border-brand focus:ring-[3px] focus:ring-brand/25 motion-reduce:transition-none";

/** A selectable card (radio, checkbox or switch row): 1.5px border, mint when on. */
export const optCard = (on: boolean) =>
  `cursor-pointer rounded-[14px] border-[1.5px] text-left transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-brand/30 ${
    on ? "border-brand bg-tint" : "border-line bg-card hover:border-ink/25"
  }`;

/** The design's text sizes for the booking flow. */
export const tx = {
  title: "m-0 font-heading text-[20px] leading-[1.3] font-semibold tracking-[-0.015em] text-ink",
  h2: "m-0 text-[15px] leading-[1.4] font-semibold text-ink",
  strong: "text-[15px] leading-[1.4] font-semibold text-ink",
  body: "text-[15px] leading-normal text-muted",
  label: "text-[14px] leading-[1.4] font-medium text-ink",
  small: "m-0 text-[13px] leading-normal text-muted",
  over: "text-[12px] font-semibold tracking-[0.08em] uppercase text-muted",
  num: "font-heading text-[28px] leading-[1.1] font-semibold tracking-[-0.02em] tabular-nums text-ink",
};

export function Required() {
  return (
    <span aria-hidden="true" className="ml-0.5 text-[#d92d20]">
      *
    </span>
  );
}

export function Field({
  label,
  required,
  optional,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  optional?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid min-w-0 gap-2">
      <span className={tx.label}>
        {label}
        {required && <Required />}
        {optional && <span className="text-[13px] font-normal text-muted"> · optional</span>}
      </span>
      {children}
      {hint && <span className="text-[13px] leading-snug text-muted">{hint}</span>}
    </label>
  );
}

export function TextInput({
  icon: _icon,
  className = "",
  ...props
}: { icon?: Icon } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative">
      <input
        {...props}
        autoComplete={props.autoComplete ?? "off"}
        className={`${inputBase} px-3 ${className}`}
      />
    </div>
  );
}

/**
 * A dropdown you can type into: the box shows the choice, and as you type the list narrows to what
 * fits. The list opens downward and is drawn in <body>, so the modal never cuts it off.
 */
export function SelectInput({
  icon: _icon,
  value,
  onChange,
  options,
  placeholder,
  className = "",
  optionIcon,
  drop = "down",
  "aria-label": ariaLabel,
}: {
  icon?: Icon;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  placeholder: string;
  className?: string;
  /** Something drawn before each option (a flag, say), and before the chosen value in the box. */
  optionIcon?: (option: string) => ReactNode;
  /** "down" always opens the list downward (as tall as the room allows); "auto" flips upward when there is little room below. */
  drop?: "auto" | "down";
  "aria-label"?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [box, setBox] = useState<{ left: number; top?: number; bottom?: number; width: number; max: number } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const q = query.trim().toLowerCase();
  const shown = options.filter((o) => o.toLowerCase().includes(q));

  const close = () => {
    setOpen(false);
    setQuery("");
  };

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent | PointerEvent) => {
      const t = e.target as Element;
      if (!root.current?.contains(t) && !t.closest("[data-pick-menu]")) close();
    };
    // Escape closes only the list, not the whole form.
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      close();
      input.current?.blur();
    };
    const shut = () => close();
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc, true);
    window.addEventListener("resize", shut);
    // The form body scrolls, so the list would be left behind: close it instead.
    window.addEventListener("scroll", shut, true);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc, true);
      window.removeEventListener("resize", shut);
      window.removeEventListener("scroll", shut, true);
    };
  }, [open]);

  const show = () => {
    if (root.current) {
      const r = root.current.getBoundingClientRect();
      // Opens downward when there is room for it; otherwise it opens upward, so the list never runs off the screen. It is never taller than the room it has.
      const below = window.innerHeight - r.bottom - 14;
      const above = r.top - 14;
      const up = drop === "auto" && below < 200 && above > below;
      const max = Math.max(drop === "down" ? 140 : 80, Math.min(260, up ? above : below));
      const width = Math.max(r.width, 140);
      const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
      setBox(up ? { left, bottom: window.innerHeight - r.top + 6, width, max } : { left, top: r.bottom + 6, width, max });
    }
    setActive(Math.max(0, options.indexOf(value)));
    setOpen(true);
  };

  const pick = (o: string) => {
    onChange(o);
    close();
    input.current?.blur();
  };

  return (
    <div className="relative" ref={root}>
      {optionIcon && value && !open && (
        <span className="pointer-events-none absolute left-3 top-1/2 flex -translate-y-1/2 items-center">{optionIcon(value)}</span>
      )}
      <input
        ref={input}
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-label={ariaLabel}
        value={open ? query : value}
        placeholder={open && value ? value : placeholder}
        onFocus={show}
        onClick={() => !open && show()}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          if (!open) show();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && shown.length) {
            e.preventDefault();
            setActive((i) => (i + 1) % shown.length);
          } else if (e.key === "ArrowUp" && shown.length) {
            e.preventDefault();
            setActive((i) => (i - 1 + shown.length) % shown.length);
          } else if (e.key === "Enter" && open) {
            e.preventDefault();
            if (shown[active]) pick(shown[active]);
          }
        }}
        className={`${inputBase} cursor-text ${optionIcon && value && !open ? "pl-10" : "pl-3"} pr-9 text-ellipsis ${open ? "border-brand ring-[3px] ring-brand/20" : ""} ${className}`}
      />
      <LuChevronDown
        aria-hidden="true"
        onMouseDown={(e) => {
          e.preventDefault();
          if (open) {
            close();
            input.current?.blur();
          } else input.current?.focus();
        }}
        className={`absolute right-3.5 top-1/2 size-4 -translate-y-1/2 cursor-pointer text-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`}
      />
      {open &&
        box &&
        createPortal(
          <div
            data-pick-menu=""
            role="listbox"
            style={{ left: box.left, top: box.top, bottom: box.bottom, width: box.width, maxHeight: box.max }}
            className="book-pop booking-scope fixed z-70 overflow-y-auto overscroll-contain rounded-[14px] border border-ink/10 bg-bg p-1.5 font-sans text-ink shadow-[0_24px_50px_-18px_rgba(0,50,40,0.45)] sleek-scroll"
          >
            {shown.length === 0 ? (
              <p className="p-2.5 text-[15px] text-muted">No match</p>
            ) : (
              shown.map((o, i) => (
                <button
                  key={o}
                  type="button"
                  role="option"
                  aria-selected={o === value}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(o)}
                  className={`flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[15px] ${
                    o === value ? "bg-brand/12 font-semibold text-accent" : ""
                  } ${i === active ? (o === value ? "bg-brand/20" : "bg-brand/10") : ""}`}
                >
                  {optionIcon?.(o)}
                  {o}
                </button>
              ))
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

/** A circle that shows a tick when chosen (radio style). */
export function Tick({ on, square }: { on: boolean; square?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-5 shrink-0 items-center justify-center border-[1.5px] transition-colors ${square ? "rounded-md" : "rounded-full"} ${
        on ? "border-brand bg-brand text-[#0a0d12]" : "border-ink/20 bg-bg"
      }`}
    >
      {on && (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" className="size-[11px]">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      )}
    </span>
  );
}

/** The mint square tile that holds an option's icon. */
export function IconBox({ children }: { children: ReactNode }) {
  return <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-tint text-accent">{children}</span>;
}

/** Decorative icons are not drawn in the booking form. Kept so callers need no change. */
export function IconTile(_props: { icon?: Icon; className?: string }) {
  return null;
}

export function Notice({ children }: { icon?: Icon; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl bg-band px-3.5 py-3 text-[13px] leading-normal text-muted">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className="mt-0.5 size-4 shrink-0">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </svg>
      <span className="min-w-0">{children}</span>
    </div>
  );
}
