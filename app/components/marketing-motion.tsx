"use client";

import { useEffect } from "react";

export function MarketingMotion() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let disposed = false;
    let cleanup: (() => void) | undefined;
    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([gsapModule, triggerModule]) => {
      if (disposed) return;
      const gsap = gsapModule.default;
      const ScrollTrigger = triggerModule.ScrollTrigger;
      gsap.registerPlugin(ScrollTrigger);
      const context = gsap.context(() => {
        gsap.fromTo(".sculpture-frame", { opacity: 0, y: 34, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 1.6, ease: "power2.out" });
        gsap.to(".sculpture-frame", { yPercent: 12, ease: "none", scrollTrigger: { trigger: ".marketing-hero", start: "top top", end: "bottom top", scrub: true } });
        document.querySelectorAll(".marketing-section h2, .lifecycle-intro h2, .lifecycle-stage").forEach(element => {
          gsap.fromTo(element, { opacity: 0.45, y: 32 }, { opacity: 1, y: 0, duration: 0.9, ease: "power2.out", scrollTrigger: { trigger: element, start: "top 88%", once: true } });
        });
      });
      cleanup = () => context.revert();
    });
    return () => { disposed = true; cleanup?.() };
  }, []);
  return null;
}
