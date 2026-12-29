"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { editions } from "../assets-manifest.json";
import styles from "./creative-hero.module.css";

const descriptions = [
  "Golden light caught in amber. Warm resin and soft woods linger on the skin.",
  "Mist rises from rain-washed stone. Cool green leaves soften a trace of earth.",
  "The dark sheen of volcanic glass. A quiet bloom of violet through smoky woods.",
];

const collection = editions.map((edition, index) => {
  const [left, top, right, bottom] = edition.alpha.boundsAtLeast128;
  const [first, last] = edition.name.split(" ");
  // Anchor the silhouette's bottom center to a common point, ignoring PNG padding.
  const placement = {
    height: 100 * edition.height / (bottom - top) + "%",
    transform: "translate(" + (-50 * (left + right) / edition.width) + "%, " +
      (-100 * bottom / edition.height) + "%)",
  };
  return { ...edition, placement, first, last, description: descriptions[index] };
});

function useHeroMotion(active: number, paused: boolean) {
  const root = useRef<HTMLElement>(null);
  const previous = useRef(0);

  useLayoutEffect(() => {
    const element = root.current!;
    const last = previous.current;
    previous.current = active;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const current = element.querySelectorAll("[data-edition]")[active];
      const intro = last === active;
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      if (intro) {
        tl.from("[data-chrome]", { opacity: 0, duration: 1, stagger: 0.25 }, 0);
      } else {
        const outgoing = element.querySelectorAll("[data-edition]")[last];
        tl.fromTo(outgoing, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.34, ease: "power2.in" });
      }
      tl.from(current.querySelector("[data-product]"), {
        y: intro ? 34 : 16, scale: 0.97, opacity: 0, duration: intro ? 1.45 : 0.85,
      }, intro ? 0 : 0.24)
        .from(current.querySelectorAll("[data-line]"), {
          y: 22, opacity: 0, duration: intro ? 0.95 : 0.68, stagger: 0.085,
        }, intro ? 0.14 : 0.26);
    }, element);
    return () => media.revert();
  }, [active]);

  useLayoutEffect(() => {
    if (paused) return;
    const element = root.current!;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.to("[data-float]", {
        y: -4, duration: 3.8, repeat: -1, yoyo: true, ease: "sine.inOut",
      });
    }, element);
    media.add("(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)", () => {
      const ease = { duration: 0.95, ease: "power3.out" };
      const x = gsap.quickTo("[data-parallax]", "x", ease);
      const y = gsap.quickTo("[data-parallax]", "y", ease);
      function move(event: PointerEvent) {
        const bounds = element.getBoundingClientRect();
        x(((event.clientX - bounds.left) / bounds.width - 0.5) * 16);
        y(((event.clientY - bounds.top) / bounds.height - 0.5) * 5);
      }
      function reset() {
        x(0);
        y(0);
      }
      element.addEventListener("pointermove", move);
      element.addEventListener("pointerleave", reset);
      return () => {
        element.removeEventListener("pointermove", move);
        element.removeEventListener("pointerleave", reset);
      };
    }, element);
    return () => media.revert();
  }, [paused]);

  return root;
}

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg aria-hidden="true" width="25" height="18" viewBox="0 0 25 18" fill="none"
      stroke="currentColor" style={{ rotate: back ? "180deg" : undefined }}>
      <path d="M1 9h22m-8-7 8 7-8 7" />
    </svg>
  );
}

export default function CreativeHero() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const root = useHeroMotion(active, paused);

  function step(direction: number) {
    setActive(index => (index + direction + collection.length) % collection.length);
  }

  return (
    <main ref={root} className={styles.hero} data-palette={collection[active].id}>
      <div className={styles.landscape} aria-hidden="true" />
      <header className={styles.header} data-chrome>
        <div className={styles.brand}>STRATA<span>Matter</span></div>
        <div className={styles.details}>
          Eau de parfum <i /> 50 ml
          <button className={styles.motion} onClick={() => setPaused(!paused)}
            aria-label={paused ? "Resume ambient motion" : "Pause ambient motion"}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
              <path d={paused ? "M3 1l10 6-10 6z" : "M3 1h2v12H3zM9 1h2v12H9z"} />
            </svg>
          </button>
        </div>
      </header>

      <div aria-live="polite" aria-atomic="true">
        {collection.map((item, index) => (
          <div className={styles.edition} data-edition key={item.id} aria-hidden={active !== index}>
            <div className={styles.copy}>
              <p className={styles.kicker} data-line>Edition {item.id}</p>
              <h1>
                <span data-line>{item.first}</span>{" "}
                <em data-line>{item.last}</em>
              </h1>
              <p className={styles.description} data-line>{item.description}</p>
            </div>
            <div className={styles.product} data-product>
              <div data-parallax>
                <div data-float>
                  <Image unoptimized loading="eager" fetchPriority={index === 0 ? "high" : "low"}
                    src={item.webp.url} width={item.width} height={item.height}
                    alt={item.name + " fragrance bottle"} style={item.placement} />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <nav className={styles.controls} aria-label="Fragrance editions" data-chrome>
        <div className={styles.options}>
          {collection.map((item, index) => (
            <button key={item.id} aria-pressed={active === index} onClick={() => setActive(index)}>
              <span className={styles.sample} style={{ backgroundImage: "url(" + item.webp.url + ")" }} />
              {item.name}
            </button>
          ))}
        </div>
        <div className={styles.arrows}>
          <button aria-label="Previous edition" onClick={() => step(-1)}><Arrow back /></button>
          <button aria-label="Next edition" onClick={() => step(1)}><Arrow /></button>
        </div>
      </nav>
    </main>
  );
}
