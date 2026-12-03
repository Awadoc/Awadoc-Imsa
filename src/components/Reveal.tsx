"use client";

import { useEffect, useRef, useState } from "react";

// Lets a block of the page rise and fade in the first time it scrolls into view. With reduced motion, or before scripts run, it is simply shown.
export default function Reveal({ children, className = "", delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    // Only hide what is still below the fold, so nothing flashes away that is already on screen.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;
    setArmed(true);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`${className} ${armed && !shown ? "translate-y-6 opacity-0" : "translate-y-0 opacity-100"} ${armed ? "transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.16,0.8,0.24,1)]" : ""}`}
      style={armed ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
}
