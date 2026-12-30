"use client";

import { AdaptiveScene } from "../../adaptive-scene";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { smooth } from "../../motion-lab/motion";
import { createFrame, type StoryProps } from "./script";
import { noteTiming, progressAt, shotAt } from "./progress";
import { ProductDetails, type DetailsHandle } from "./product-details";
import styles from "./story.module.css";

const Stage = dynamic(() => import("./stage"), { ssr: false });

export default function Story({ fragrance, script, next }: StoryProps) {
  const root = useRef<HTMLElement>(null);
  const details = useRef<DetailsHandle>(null);
  const edition = `${fragrance.name} — ${fragrance.id}`;
  const summary = [fragrance.family, fragrance.concentration, fragrance.volume].join(" · ");
  const [frame] = useState(createFrame);
  const { chapters, shots, carton } = script;
  const movements = chapters.find(ch => ch.movements)?.movements;
  const [left, top, right, bottom] = fragrance.alpha.boundsAtLeast128;

  useLayoutEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const story = root.current!;
    const screen = story.querySelector<HTMLElement>("[data-screen]")!;
    const headings = story.querySelectorAll<HTMLElement>("[data-copy]");
    screen.dataset.scrub = "";
    const meter = story.querySelector<HTMLElement>("[data-meter]")!;
    const count = story.querySelector<HTMLElement>("[data-count]")!;
    const media = gsap.matchMedia();
    const chapterAt = (position: number) => chapters.reduce(
      (prev, item, i) => position >= item.start ? i : prev, 0);
    const stills = chapters.flatMap(item => item.movements?.map(({ at, still }) => ({ at, still })) ?? [
      { at: item.start, still: item.still },
    ]);
    const stillAt = (position: number) => stills.reduce(
      (prev, item) => position >= item.at ? item.still : prev, stills[0].still);
    media.add({ portrait: "(max-aspect-ratio: 1/1)",
      reduced: "(prefers-reduced-motion: reduce)", all: "all" }, ctx => {
      const { portrait, reduced } = ctx.conditions!;
      frame.portrait = portrait;
      const track = { current: 0 };
      let chapter = -1;
      const timeline = gsap.timeline({ paused: true });
      timeline.to(track, { current: 100, duration: 100, ease: "none" }, 0);

      shots.forEach(({ at, wide, tall, key, zoom, light }, i) => {
        const [x, base, height] = portrait ? tall : wide;
        const pose = { x, base, height, key, zoom, light };
        if (!i) Object.assign(frame, pose);
        else {
          const start = shots[i - 1].at;
          timeline.to(frame, { ...pose, duration: at - start, ease: "sine.inOut" }, start);
        }
      });

      headings.forEach((copy, i) => {
        const { start, movements, side } = chapters[i];
        const line = copy.querySelectorAll("[data-line]");
        const end = chapters[i + 1]?.start;
        // Keep centering relative to live copy height, including after a font
        // swap or rotation. Only the portrait signature fills the whole stage.
        const centerY = portrait && !end ? 0 : -50;
        gsap.set(copy, { yPercent: centerY, y: 0, x: 0 });
        if (i) {
          const center = side === "center";
          const offset = movements ? -.5 : .6;
          timeline.fromTo(copy, { autoAlpha: 0, xPercent: center || portrait ? 0 : side === "right" ? 7 : -7 },
            { autoAlpha: 1, xPercent: 0, duration: 2.5, ease: "sine.out" }, start + offset);
          timeline.fromTo(line, { yPercent: center ? 0 : 106, rotate: center ? 0 : 2,
            scale: center ? 1.23 : 1 }, {
            yPercent: 0, rotate: 0, scale: 1, duration: movements ? 2.6 : 4.5,
            stagger: .45, ease: center ? "sine.out" : "power2.out",
          }, start + offset);
        } else {
          timeline.to(copy, { scale: 1.055, duration: 11, ease: "sine.inOut" }, 0);
        }
        const rows = copy.querySelectorAll("[data-movement]");
        movements?.forEach(({ at }, j) => {
          timeline.fromTo(rows[j].children, { yPercent: 65, autoAlpha: 0 },
            { yPercent: 0, autoAlpha: 1, duration: noteTiming.enter, stagger: noteTiming.stagger,
              ease: "power2.out" }, at - noteTiming.lead);
          const next = movements[j + 1];
          if (next) timeline.to(rows[j].children, { yPercent: -48, autoAlpha: 0, duration: noteTiming.exit,
            stagger: noteTiming.exitStagger, ease: "sine.in" }, next.at - noteTiming.exitLead);
        });
        if (end) timeline.to(copy, { yPercent: centerY - (side === "center" ? 0 : 12),
          autoAlpha: 0, duration: movements ? 2.2 : 3, ease: "sine.in" }, end - (movements ? 2.75 : 3.75));
      });
      const signature = chapters[chapters.length - 1].start;
      timeline.fromTo("[data-offer]", { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 3.5 }, signature + (portrait ? 7 : 4));
      const reverse = !portrait && chapters[chapters.length - 1].side === "right";
      if (carton) timeline.fromTo("[data-package]", { autoAlpha: 0, xPercent: reverse ? 64 : -64, scale: .84 },
        { autoAlpha: 1, xPercent: 0, scale: 1, duration: 8, ease: "sine.inOut" }, signature + 3);
      timeline.to("[data-scroll]", { autoAlpha: 0, y: 8, duration: 4 }, signature - 1);
      timeline.fromTo("[data-next]", { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 4 }, 94);

      let fit = 1;
      function paint() {
        frame.progress = track.current;
        screen.style.setProperty("--light", (portrait ? .5 : frame.light) * 100 + "%");
        screen.style.setProperty("--base", frame.base * 100 + "%");
        screen.style.setProperty("--print", String(1 - smooth((track.current - 5) / 6) + smooth((track.current - 89) / 6)));
        screen.style.setProperty("--size", frame.height * fit * 100 + "%");
        screen.style.setProperty("--x", frame.x * 100 + "%");
        const index = chapterAt(track.current);
        const centered = smooth((track.current - chapters[1].start + 1) / 3)
          * (1 - smooth((track.current - chapters[2].start + 2) / 4));
        screen.style.setProperty("--centered", String(centered));
        movements?.forEach((m, j) => {
          const end = movements[j + 1]?.at ?? chapters[3].start;
          const strength = smooth((track.current - m.at + 2) / 4) * (1 - smooth((track.current - end + 2) / 4));
          screen.style.setProperty(`--note-${m.notes}`, String(strength));
        });
        screen.style.setProperty("--landing", String(smooth((track.current - signature - 4) / 5)));
        screen.style.setProperty("--shade", String(smooth((track.current - chapters[2].start + 3) / 5)
          * (1 - smooth((track.current - signature + 1) / 6))));
        if (chapter !== index) {
          chapter = index;
          count.textContent = `0${index + 1}  /  ${chapters[index].label}`;
          screen.dataset.chapter = String(index);
        }
        frame.draw?.();
      }

      timeline.eventCallback("onUpdate", paint);
      // Directly scrub the same paused timeline on input and refresh. No catch-up
      // tween can continue running after the user stops or changes direction.
      function sync({ progress }: ScrollTrigger) {
        const shot = shotAt(progress);
        timeline.time(reduced ? stillAt(shot) : shot, false);
        meter.style.transform = `scaleX(${progress})`;
      }
      const trigger = ScrollTrigger.create({
        trigger: story, start: "top top", end: () => "+=" + (story.offsetHeight - screen.offsetHeight),
        onUpdate: sync, onRefresh: trigger => {
          fit = portrait && screen.clientWidth <= 760 ? Math.min(1, screen.clientWidth / screen.clientHeight / .448) : 1;
          sync(trigger);
          paint();
        },
      });
      sync(trigger);
      paint();

      let elapsed = 0;
      function breathe(_: number, delta: number) {
        if (document.hidden || !frame.draw) return;
        elapsed += Math.min(delta, 64);
        if (elapsed < (portrait ? 40 : 30)) return;
        frame.time += elapsed * .001;
        elapsed = 0;
        frame.draw();
      }
      if (!reduced) gsap.ticker.add(breathe);
      // matchMedia owns the timeline and ScrollTrigger, the ticker is external.
      return () => { gsap.ticker.remove(breathe); };
    }, story);
    return () => {
      media.revert();
      delete screen.dataset.scrub;
    };
  }, [chapters, shots, carton, frame, movements]);

  return (
    <main ref={root} className={styles.story} data-edition={fragrance.palette} aria-label={fragrance.name}>
      <div className={styles.screen} data-screen data-stage="">
        <div className={styles.sky} data-world={fragrance.palette} />
        {carton && (
          <div className={styles.package} data-package aria-hidden="true">
            <div className={styles.crop} style={{ aspectRatio: carton.crop[2] / carton.crop[3] }}>
              <picture>
                <source media="(max-width: 760px)" srcSet={fragrance.carton} />
                <Image src={carton.src} alt="" fetchPriority="low" width={carton.width} height={carton.height} style={{
                  width: carton.width / carton.crop[2] * 100 + "%",
                  left: -carton.crop[0] / carton.crop[2] * 100 + "%",
                  top: -carton.crop[1] / carton.crop[3] * 100 + "%",
                }} />
              </picture>
            </div>
          </div>
        )}
        <div className={styles.fallback} aria-hidden="true">
          <picture>
            <source media="(max-width: 760px)" srcSet={fragrance.detail} />
            <Image unoptimized loading="eager" fetchPriority="high" data-bottle="" src={fragrance.webp.url}
              onError={event => {
                const image = event.currentTarget;
                image.parentElement?.querySelector("source")?.removeAttribute("srcset");
                if (image.src.endsWith(".webp")) image.src = fragrance.png.url;
              }}
              alt="" width={fragrance.width} height={fragrance.height}
              style={{ height: fragrance.height / (bottom - top) * 100 + "%",
                transform: `translate(${-50 * (left + right) / fragrance.width}%, ${-100 * bottom / fragrance.height}%)` }} />
          </picture>
        </div>
        {movements?.map(m => (
          <div key={m.notes} className={styles.still} data-single={m.atmosphericFinish} aria-hidden="true" style={{
            backgroundImage: `url("${m.plate}-960.webp")`, opacity: `var(--note-${m.notes},0)`,
          }} />
        ))}
        <AdaptiveScene><Stage frame={frame} fragrance={fragrance} movements={movements ?? []} /></AdaptiveScene>
        <div className={styles.shade} />
        <header className={styles.header}>
          <Link prefetch={false} href={fragrance.collectionHref} aria-label="Back to collection">
            <svg width="26" height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" aria-hidden="true">
              <path d="M25 7H1m6-6L1 7l6 6" />
            </svg>
            <span><span className={styles.back}>Back to </span>collection</span>
          </Link>
          <div className={styles.brand}>STRATA</div>
          <button aria-haspopup="dialog" onClick={e => details.current?.open(e.currentTarget)}>
            Product details <span aria-hidden="true">+</span>
          </button>
        </header>
        <div className="sr-only">
          <h1>{edition}</h1>
          <p>{summary}</p>
          {chapters.map(({ label, title, caption, movements }) => (
            <section key={label}>
              <h2>{label}</h2>
              <p>{title.join(" ")} {caption}</p>
              {movements?.map(m => <p key={m.notes}>{m.label} — {m.notes} notes of {fragrance.notes[m.notes].join(" and ")}. {m.copy}</p>)}
            </section>
          ))}
        </div>
        <div className={styles.copy}>
          {chapters.map(({ title, caption, movements, side, label }, i) => (
            <div key={label} data-copy data-side={side} className={styles.block}>
              {(i === 0 || i === chapters.length - 1) && <p className={styles.edition} aria-hidden="true">{edition}</p>}
              <div className={styles.title} aria-hidden="true">
                <span><span data-line>{title[0]}</span></span>{" "}
                <span><em data-line>{title[1]}</em></span>
              </div>
              {caption && <p className={styles.caption} aria-hidden="true">{caption}</p>}
              {i === 0 && <p className={styles.summary} aria-hidden="true">{summary}</p>}
              {movements && (
                <div className={styles.movements} aria-hidden="true">
                  {movements.map((m, j) => (
                    <div key={m.notes} data-movement>
                      <p className={styles.edition}>0{j + 1} &nbsp; / &nbsp; {m.label}</p>
                      <p className={styles.notes}>{fragrance.notes[m.notes].join(" · ")}</p>
                      <p className={styles.caption}>{m.copy}</p>
                    </div>
                  ))}
                </div>
              )}
              {i === chapters.length - 1 && <>
                <p className={styles.summary}>{summary} · {fragrance.audience}</p>
                <div className={styles.offer} data-offer>
                  <p className={styles.price}>{fragrance.conceptPrice} <span>Concept price</span></p>
                  <p>{fragrance.occasions} <span>·</span> {fragrance.seasons}</p>
                  <button data-view aria-haspopup="dialog" onClick={e => details.current?.open(e.currentTarget)}>
                    View product details <span aria-hidden="true">+</span>
                  </button>
                </div>
              </>}
            </div>
          ))}
        </div>
        <footer className={styles.footer}>
          <span data-count>01 / {chapters[0].label}</span>
          <div className={styles.track} aria-hidden="true">
            <div data-meter />
            {chapters.slice(1).map(ch => <i key={ch.label} style={{ left: progressAt(ch.start) * 100 + "%" }} />)}
          </div>
          <div className={styles.direction}>
            <span data-scroll>Scroll ↓</span>
            <Link data-next prefetch={false} href={next.href} aria-label={`Explore next fragrance, ${next.name}`}>Explore next fragrance →</Link>
          </div>
        </footer>
      </div>
      <ProductDetails ref={details} fragrance={fragrance} movements={movements ?? []} frame={frame} />
    </main>
  );
}
