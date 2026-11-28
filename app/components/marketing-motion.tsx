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
      const hero = document.querySelector<HTMLElement>(".marketing-hero");
      const visual = document.querySelector<HTMLElement>(".lifecycle-visual");

      const context = gsap.context(() => {
        const entrance = gsap.timeline({ defaults: { ease: "power2.out" } });
        entrance.fromTo(".marketing-hero", { opacity: 0.7 }, { opacity: 1, duration: 0.65 })
          .fromTo(".glass-behind, .glass-front", { opacity: 0, scale: 0.9 }, { opacity: (_, target) => target.classList.contains("glass-front") ? 0.45 : 1, scale: 1, duration: 1.2, stagger: 0.12 }, 0.1)
          .fromTo(".sculpture-frame img", { opacity: 0, y: 42, scale: 0.91 }, { opacity: 1, y: 0, scale: 1, duration: 1.25 }, 0.2)
          .fromTo(".hero-copy h1", { opacity: 0, yPercent: 17 }, { opacity: 1, yPercent: 0, duration: 0.9 }, 0.32)
          .fromTo(".hero-lead, .hero-body, .hero-actions", { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.1 }, 0.58);

        // The approved source is one image. This shallow tilt is not a 3D reconstruction.
        gsap.to(".sculpture-frame img", { y: -12, rotationY: 5, rotationX: -2, duration: 9, repeat: -1, yoyo: true, ease: "sine.inOut", delay: 1.7 });
        gsap.to(".sculpture-frame", { yPercent: 15, scale: 0.94, ease: "none", scrollTrigger: { trigger: ".marketing-hero", start: "top top", end: "bottom top", scrub: true } });
        gsap.to(".hero-copy", { yPercent: -9, opacity: 0.66, ease: "none", scrollTrigger: { trigger: ".marketing-hero", start: "top top", end: "bottom top", scrub: true } });
        gsap.fromTo(".problem", { backgroundColor: "#d9aca2" }, { backgroundColor: "#f1ece7", ease: "none", scrollTrigger: { trigger: ".problem", start: "top bottom", end: "top 35%", scrub: true } });

        document.querySelectorAll<HTMLElement>(".marketing-section h2, .lifecycle-intro h2, .lifecycle-stage").forEach(element => {
          gsap.fromTo(element, { opacity: 0.8, y: 28 }, { opacity: 1, y: 0, duration: 0.85, ease: "power2.out", scrollTrigger: { trigger: element, start: "top 90%", toggleActions: "play none none reverse" } });
        });
        document.querySelectorAll<HTMLElement>(".lifecycle-stage").forEach(stage => {
          const activate = () => {
            if (!visual) return;
            visual.dataset.activeStage = stage.dataset.stage;
            const state = visual.querySelector(".visual-state");
            const label = stage.querySelector("span")?.textContent;
            if (state && label) state.textContent = label;
          };
          ScrollTrigger.create({ trigger: stage, start: "top 55%", end: "bottom 45%", onEnter: activate, onEnterBack: activate });
        });
        gsap.fromTo(".visual-orbit", { rotation: -20 }, { rotation: 32, ease: "none", scrollTrigger: { trigger: ".lifecycle-list", start: "top 70%", end: "bottom 30%", scrub: true } });
        gsap.fromTo(".product-preview", { clipPath: "inset(12% 9% round 16px)", rotationX: 7, scale: 0.93 }, { clipPath: "inset(0% 0% round 0px)", rotationX: 0, scale: 1, ease: "none", scrollTrigger: { trigger: ".live-product", start: "top 80%", end: "bottom 75%", scrub: true } });
        gsap.fromTo(".final-sculpture", { yPercent: 14 }, { yPercent: -8, ease: "none", scrollTrigger: { trigger: ".marketing-final", start: "top bottom", end: "bottom top", scrub: true } });
      });

      const onPointerMove = (event: PointerEvent) => {
        if (!hero || event.pointerType !== "mouse") return;
        const rect = hero.getBoundingClientRect();
        const x = (event.clientX - rect.left) / rect.width - 0.5;
        const y = (event.clientY - rect.top) / rect.height - 0.5;
        gsap.to(".glass-front", { x: x * 14, y: y * 12, duration: 1.1, ease: "power2.out", overwrite: true });
        gsap.to(".glass-behind", { x: -x * 9, y: -y * 7, duration: 1.3, ease: "power2.out", overwrite: true });
      };
      hero?.addEventListener("pointermove", onPointerMove);
      cleanup = () => { hero?.removeEventListener("pointermove", onPointerMove); context.revert() };
    });

    return () => { disposed = true; cleanup?.() };
  }, []);
  return null;
}
