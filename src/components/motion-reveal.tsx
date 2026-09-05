"use client";

import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cn } from "@/lib/utils";

export function MotionReveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!ref.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const context = gsap.context(() => {
      // `from` with `immediateRender: false` so the content is never left hidden
      // when a trigger fails to fire. See stagger-reveal for the full reasoning.
      gsap.from(ref.current, { y: 54, opacity: 0, clipPath: "inset(0 0 18% 0)", duration: 1, delay, ease: "power3.out", immediateRender: false, scrollTrigger: { trigger: ref.current, start: "top 95%", once: true } });
    }, ref);
    return () => context.revert();
  }, [delay]);
  return <div ref={ref} className={cn("motion-reveal", className)}>{children}</div>;
}

