import { useImperativeHandle, useLayoutEffect, useRef, type Ref } from "react";
import { gsap } from "gsap";
import Image from "next/image";
import type { Fragrance } from "../collection";
import type { Frame, Movement } from "./script";
import styles from "./product-details.module.css";

export type DetailsHandle = { open: (trigger: HTMLButtonElement) => void };

export function ProductDetails({ fragrance, movements, frame, ref }: {
  fragrance: Fragrance; movements: Movement[]; frame: Frame; ref: Ref<DetailsHandle>;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const session = useRef<{ dismiss: () => void; dispose: () => void } | null>(null);
  useLayoutEffect(() => {
    const dialog = panel.current!;
    return () => {
      session.current?.dispose();
      session.current = null;
      if (dialog.open) dialog.close();
    };
  }, []);
  function dismiss() { session.current?.dismiss(); }
  useImperativeHandle(ref, () => ({
    open(trigger) {
      const dialog = panel.current!;
      if (dialog.open) return;
      const screen = trigger.closest<HTMLElement>("[data-screen]")!;
      const y = window.scrollY;
      const reduced = matchMedia("(prefers-reduced-motion: reduce)");
      const mist = fragrance.palette === "mist";
      const obsidian = fragrance.palette === "obsidian";
      dialog.showModal();
      screen.dataset.inspect = "";
      content.current!.scrollTop = 0;
      close.current!.focus({ preventScroll: true });

      // Measure the usable stage, independent of the dialog's animated transform.
      function fit() {
        const sheet = dialog.offsetWidth >= screen.clientWidth - 1;
        const free = sheet ? 1 - dialog.offsetHeight / screen.clientHeight : 1;
        const split = sheet ? 0 : dialog.offsetWidth / screen.clientWidth;
        const x = .5 + (mist ? -1 : 1) * split / 2;
        const height = Math.min(free * (sheet ? .78 : obsidian ? .66 : mist ? .6 : .63),
          (1 - split) * screen.clientWidth / screen.clientHeight * 1.05);
        const base = free * (sheet ? .48 : .5) + height / 2;
        Object.assign(frame.detail, { x, height, base });
        screen.style.setProperty("--split-x", x * 100 + "%");
        screen.style.setProperty("--split-y", (base - height * .42) * 100 + "%");
        screen.style.setProperty("--split-base", base * 100 + "%");
        screen.style.setProperty("--split-size", height * 100 + "%");
        frame.draw?.();
      }
      fit();
      const observer = new ResizeObserver(fit);
      observer.observe(screen);
      observer.observe(dialog);
      const timeline = gsap.timeline({ paused: true, onReverseComplete: () => dialog.close() });
      timeline.to(frame.detail, {
        mix: 1, duration: mist ? .84 : obsidian ? .74 : .8, ease: mist ? "sine.inOut" : "power2.inOut",
        onUpdate() {
          screen.style.setProperty("--detail", String(frame.detail.mix));
          frame.draw?.();
        },
      }, 0)
        .fromTo(dialog, { "--reveal": 0 }, { "--reveal": 1, duration: .58, ease: "power3.out" }, .15)
        .fromTo(content.current, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: .42, ease: "power2.out" }, .28);
      session.current = {
        dismiss() {
          if (reduced.matches || timeline.time() === 0) dialog.close();
          else timeline.timeScale(1.28).reverse();
        },
        dispose() {
          observer.disconnect();
          timeline.kill();
          Object.assign(frame.detail, { mix: 0 });
          screen.style.removeProperty("--detail");
          delete screen.dataset.inspect;
          frame.draw?.();
          if (trigger.isConnected) {
            if (window.scrollY !== y) window.scrollTo({ top: y, behavior: "instant" });
            trigger.focus({ preventScroll: true });
          }
        },
      };
      if (reduced.matches) timeline.progress(1);
      else timeline.play();
    },
  }), [frame, fragrance.palette]);

  return (
    <dialog ref={panel} className={styles.panel} aria-labelledby="product-heading" data-world={fragrance.palette}
      onCancel={event => { event.preventDefault(); dismiss(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top) dismiss();
      }}
      onClose={() => {
        session.current?.dispose();
        session.current = null;
      }}>
      <header>
        <span>STRATA &nbsp; / &nbsp; {fragrance.collection} &nbsp; — &nbsp; {fragrance.id}</span>
        <button ref={close} aria-label="Close product details" onClick={dismiss}>
          <svg width="20" height="20" stroke="currentColor" aria-hidden="true">
            <path d="M2 2l16 16M2 18L18 2" />
          </svg>
        </button>
      </header>
      <div ref={content} role="region" aria-label="Fragrance information" tabIndex={0} className={styles.content}>
        <div className={styles.identity}>
          <div>
            <p className={styles.label}>{fragrance.family}</p>
            <h2 id="product-heading">{fragrance.name}</h2>
            <p className={styles.character}>{fragrance.character}</p>
          </div>
          <p className={styles.price}>{fragrance.conceptPrice} <span>Concept price</span></p>
        </div>
        <p className={styles.specs}>{fragrance.concentration} &nbsp; · &nbsp; {fragrance.volume} &nbsp; · &nbsp; {fragrance.audience}</p>
        <dl aria-label="Olfactory notes">
          {movements.map(m => (
            <div key={m.notes}>
              <dt>{m.notes} notes</dt>
              <dd>
                <Image unoptimized src={`${m.plate}-960.webp`} alt="" width={960} height={640}
                  data-single={m.atmosphericFinish} />
                {fragrance.notes[m.notes].join(" · ")}
              </dd>
            </div>
          ))}
        </dl>
        <p className={styles.label}>Suggested wear</p>
        <p className={styles.wear}>{fragrance.occasions} · {fragrance.seasons}</p>
        <details>
          <summary>Application &amp; care</summary>
          <p>{fragrance.application} {fragrance.storage}</p>
        </details>
        <p className={styles.disclosure}>{fragrance.disclosure}</p>
      </div>
    </dialog>
  );
}
