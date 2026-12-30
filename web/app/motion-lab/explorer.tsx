"use client";

import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/latin-400-italic.css";
import { gsap } from "gsap";
import { AdaptiveScene, lightweight } from "../adaptive-scene";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { fragrances as editions, type Fragrance } from "../fragrances/collection";
import { choreograph, createMotion, smooth } from "./motion";
import styles from "./worlds.module.css";

const Studio = dynamic(() => import("./studio"), { ssr: false });
const count = editions.length;
const wrap = gsap.utils.wrap(0, count);
const offset = gsap.utils.wrap(-count / 2, count / 2);
const unit = gsap.utils.clamp(0, 1);
const selectedFromHash = () => Math.max(0, editions.findIndex(edition => edition.slug === location.hash.slice(1)));
const hintKey = "strata:collection-navigated";
const characters = editions.map(({ character }) =>
  character.split(", ").map(word => word[0].toUpperCase() + word.slice(1) + ".").join(" "));

function Bottle({ edition, first }: { edition: Fragrance; first: boolean }) {
  const [left, top, right, bottom] = edition.alpha.boundsAtLeast128;
  const ratio = edition.width / (bottom - top);
  const sizes = `min(${42 * ratio}dvh, ${88 * ratio}vw)`;
  const candidates = `${edition.mobile} ${Math.round(1000 * edition.width / edition.height)}w, ${edition.detail} ${edition.width}w`;
  // Place the visible base, including each file's asymmetric transparent padding.
  const placement = {
    height: `${100 * edition.height / (bottom - top)}%`,
    aspectRatio: `${edition.width} / ${edition.height}`,
    transform: `translate(${-50 * (left + right) / edition.width}%, ${-100 * bottom / edition.height}%)`,
  };
  return (
    <div className={styles.orbit} data-orbit data-palette={edition.palette} data-layer={first || undefined}>
      <div className={styles.bottle}>
        <div className={styles.rear} aria-hidden="true" />
        <div className={styles.glass} style={placement}>
          {/* This exact DOM image is also the WebGL texture source. */}
          <picture>
            <source media="(max-width: 760px)" sizes={sizes} data-candidates={candidates} srcSet={first ? candidates : undefined} />
            <img data-bottle={edition.webp.url} src={first ? edition.webp.url : undefined}
              fetchPriority={first ? "high" : "auto"} decoding="async"
              width={edition.width} height={edition.height} alt="" draggable={false} />
          </picture>
          <div className={styles.glint} />
        </div>
        <div className={styles.foreground} aria-hidden="true" />
      </div>
    </div>
  );
}

function Arrow({ back = false }: { back?: boolean }) {
  return (
    <svg aria-hidden="true" width="32" height="20" viewBox="0 0 32 20"
      stroke="currentColor" fill="none" style={{ rotate: back ? "180deg" : undefined }}>
      <path d="M1 10h29m-8-8 8 8-8 8" />
    </svg>
  );
}

export default function CollectionExplorer({ discovery = false }: { discovery?: boolean }) {
  const root = useRef<HTMLElement>(null);
  const step = useRef<(direction: number) => void>(() => {});
  const [active, setActive] = useState(0);
  const [turning, setTurning] = useState(false);
  const settled = useRef<number | null>(null);
  const motionRef = useRef(createMotion());
  const mount = useCallback((scene: HTMLElement | null) => {
    root.current = scene;
    if (scene) {
      const index = discovery ? selectedFromHash() : 0;
      settled.current = index;
      setActive(index);
      setTurning(false);
    }
  }, [discovery]);

  useLayoutEffect(() => {
    const scene = root.current!;
    const motion = motionRef.current;
    const world = scene.querySelector<HTMLElement>("[data-world]")!;
    const camera = scene.querySelector<HTMLElement>("[data-camera]")!;
    const stone = scene.querySelector<HTMLElement>("[data-stone]")!;
    const light = scene.querySelector<HTMLElement>("[data-light]")!;
    const link = scene.querySelector<HTMLElement>("[data-explore]");
    const discoveryGroup = link?.parentElement;
    const hint = scene.querySelector<HTMLElement>("[data-hint]");
    if (hint) {
      try { hint.hidden = localStorage.getItem(hintKey) === "1"; }
      catch { hint.hidden = false; }
    }
    const arrows = scene.querySelectorAll("button");
    const skies = scene.querySelectorAll<HTMLElement>("[data-sky]");
    const surfaces = scene.querySelectorAll<HTMLElement>("[data-surface]");
    const orbits = scene.querySelectorAll<HTMLElement>("[data-orbit]");
    const titles = scene.querySelectorAll<HTMLElement>("[data-title]");
    const numbers = scene.querySelectorAll<HTMLElement>("[data-number]");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pointer = { x: 0, y: 0 };
    const arrival = { amount: reduced.matches ? 1 : .72 };
    const directionalSky = CSS.supports("mask-image", "linear-gradient(to right, transparent, black)");

    // One continuous angle drives both direct manipulation and GSAP settling.
    const initial = discovery ? selectedFromHash() : 0;
    const images = scene.querySelectorAll<HTMLImageElement>("[data-bottle]");
    function prepare(index: number) {
      const image = images[index];
      orbits[index].toggleAttribute("data-layer", true);
      surfaces[index].toggleAttribute("data-layer", true);
      if (!image.src) {
        const source = image.parentElement!.querySelector("source")!;
        source.srcset = source.dataset.candidates!;
        image.src = image.dataset.bottle!;
      }
      motion.prepare?.(index);
    }
    const layered = discovery && lightweight(true);
    images.forEach((image, i) => {
      if (!layered) image.onload = () => {
        const glint = image.parentElement!.nextElementSibling as HTMLElement;
        if (image.currentSrc) glint.style.maskImage = `url("${image.currentSrc}")`;
      };
      image.onerror = () => {
        image.onerror = null;
        image.parentElement?.querySelector("source")?.removeAttribute("srcset");
        image.src = editions[i].png.url;
      };
      if (image.src && image.complete && !image.naturalWidth) image.dispatchEvent(new Event("error"));
    });
    images[initial].fetchPriority = "high";
    if (initial !== 0) {
      orbits[0].removeAttribute("data-layer");
      surfaces[0].removeAttribute("data-layer");
    }
    prepare(initial);
    const intent = { amount: 0 };
    const wheel = { position: initial, speed: 0, progress: 0 };
    let destination = initial;
    let departure = initial;
    let selected = initial;
    let displayed = initial;
    let ticking = false;
    let turn: number, pullback: number, stride: number;
    let drag: { id: number; x: number; start: number; last: number; time: number; velocity: number } | null = null;

    function render() {
      const { position } = wheel;
      const phase = position - Math.floor(position);
      const swing = Math.sin(phase * Math.PI * 2);
      const progress = Math.sin(phase * Math.PI) ** 2;
      const depth = progress * pullback;
      const portrait = motion.aspect <= 1;
      const titleRise = portrait ? 18 : 44;
      const titleTravel = portrait ? 29 : 61;
      const mix = smooth(phase);
      const first = wrap(Math.floor(position));
      const second = wrap(first + 1);
      if (discoveryGroup) {
        // Retire the entire capsule before switching copy and palette. Skip
        // intermediate editions on a multi-step turn, but follow drags directly.
        const distance = drag ? Math.abs(position - Math.round(position))
          : Math.min(Math.abs(position - departure), Math.abs(position - destination));
        const presence = 1 - smooth(distance / .26);
        discoveryGroup.style.opacity = String(presence);
        discoveryGroup.style.transform = presence === 1 ? ""
          : `translateY(${(1 - presence) * 9}px) scale(${.94 + .06 * presence})`;
        const nearest = wrap(Math.round(position));
        if (nearest !== displayed) {
          displayed = nearest;
          setActive(nearest);
        }
      }

      motion.position = position;
      motion.amber = offset(-position);
      motion.mineral = offset(1 - position);
      motion.obsidian = offset(2 - position);
      motion.swing = swing;
      motion.intent = intent.amount * (1 - smooth(progress * 3));
      motion.zoom = 1 - depth + .026 * motion.intent;
      motion.panX = swing * 0.024 * motion.aspect;
      motion.panY = -depth * 0.44 * motion.zoom;
      choreograph(motion, arrival.amount);
      const animate = !reduced.matches && !!motion.draw;
      if (animate !== ticking) {
        ticking = animate;
        if (animate) gsap.ticker.add(ambient);
        else gsap.ticker.remove(ambient);
      }
      camera.style.transform = `translate3d(${motion.panX * 100}dvh, ${motion.panY * 100}dvh, 0)
        scale(${motion.zoom})`;
      camera.style.setProperty("--swing", String(swing));
      stone.style.transform = `rotate(${-position * turn}deg)`;
      light.style.transform = `translate3d(${-swing * 11}%, ${-depth * 21}%, 0) rotate(${-swing * 8}deg)`;
      arrows.forEach(arrow => { arrow.style.opacity = String(1 - 0.6 * unit(progress * 2)); });

      orbits.forEach((orbit, index) => {
        // Keep the lower material opaque as the upper one moves over it, including at the seam.
        const opacity = index === first ? (first < second ? 1 : 1 - mix)
          : index === second ? (second < first ? 1 : mix) : 0;
        surfaces[index].style.opacity = String(opacity);
        const sky = skies[index].style;
        const upper = index === Math.max(first, second);
        const sweep = directionalSky && upper && phase > 0;
        sky.opacity = sweep ? "1" : String(opacity);
        sky.maskImage = sweep
          ? `linear-gradient(to ${index === second ? "right" : "left"}, transparent 29%, black 71%)` : "";
        sky.maskPosition = sweep ? `${phase * 100}% 0` : "";

        const distance = offset(index - position);
        const away = Math.abs(distance);
        orbit.style.setProperty("--print", String(1 - smooth(away / .12)));
        orbit.style.visibility = away < 1 ? "visible" : "hidden";
        orbit.style.transform = `rotate(${distance * turn}deg)`;
        orbit.style.setProperty("--distance", String(distance));

        const title = titles[index];
        title.style.opacity = String(smooth((.34 - away) / .29));
        title.style.transform = away === 0 ? "" : `perspective(110dvh)
          translate3d(${distance * titleTravel}vw, ${-away * titleRise}dvh, ${-away * 135}dvh)
          rotateY(${distance * -86}deg) rotateX(${away * 48}deg) rotateZ(${distance * 24}deg)`;

        const number = numbers[index];
        number.style.transform = `translateX(${distance * 100}%) translateY(${distance ** 2 * 22}%) rotate(${distance * 12}deg)`;
        number.style.opacity = String(discovery ? smooth((.64 - away) / .32) : unit(1 - away * 0.45) * unit(3 - 2 * away));
      });
      motion.draw?.();
    }

    function measure() {
      const { clientWidth: width, clientHeight: height } = scene;
      turn = gsap.utils.clamp(52, 82, 35 + 36 * width / height);
      const radius = stone.offsetWidth / 2;
      const bottle = orbits[0].firstElementChild as HTMLElement;
      motion.aspect = width / height;
      motion.radius = radius / height;
      // Resolve min()/safe-area positioning through layout, including tablet rotation.
      motion.crown = parseFloat(getComputedStyle(world).top) / height;
      motion.bottle = bottle.offsetHeight / height;
      motion.turn = turn * Math.PI / 180;
      // Frame both silhouettes at the midpoint, even on a narrow phone.
      const halfway = (radius + bottle.offsetHeight / 2) * Math.sin(turn * Math.PI / 360);
      const framing = width < height ? 0.30 : 0.32;
      pullback = 1 - gsap.utils.clamp(0.51, 0.8, width * framing / halfway);
      stride = Math.min(width * 0.78, height * 0.95);
      render();
    }

    function beginTurn() {
      if (!discovery) return;
      settled.current = null;
      setTurning(true);
    }

    function select(target: number) {
      const index = wrap(target);
      settled.current = index;
      setTurning(false);
      if (index === selected) return;
      selected = index;
      if (!discovery) {
        setActive(index);
        return;
      }
      if (hint && !hint.hidden) {
        hint.hidden = true;
        try { localStorage.setItem(hintKey, "1"); } catch { /* Storage may be disabled. */ }
      }
      // Keep Back tied to the last settled bottle without adding a history entry per turn.
      const url = new URL(location.href);
      url.hash = editions[index].slug;
      if (url.href !== location.href) history.replaceState(null, "", url);
    }

    function settle(target: number, released = false, releaseSpeed = 0) {
      gsap.killTweensOf(wheel);
      const start = wheel.position;
      if (released || Math.abs(start - destination) < .5) departure = Math.round(start);
      destination = target;
      // Texture preparation never owns the interaction lock.
      for (let i = Math.floor(Math.min(start, target)); i <= Math.ceil(Math.max(start, target)); i++) {
        prepare(wrap(i));
      }
      animateTurn(target, released, releaseSpeed);
    }

    function animateTurn(target: number, released: boolean, releaseSpeed: number) {
      const start = wheel.position;
      const travel = target - start;
      if (reduced.matches || Math.abs(travel) < .0001) {
        wheel.speed = 0;
        wheel.position = target;
        render();
        select(target);
        return;
      }
      beginTurn();
      const duration = (released ? 1.08 : 1.56) * Math.sqrt(Math.abs(travel));
      // Retain velocity on repeated steps. The bounded Hermite tangent gives
      // a monotone approach and a stationary landing with no queued tweens.
      const speed = released ? releaseSpeed : wheel.speed;
      const slope = gsap.utils.clamp(0, 2.45, speed * duration / travel);
      wheel.progress = 0;
      gsap.to(wheel, {
        progress: 1, duration, ease: "none",
        onUpdate() {
          const t = wheel.progress;
          wheel.position = t === 1 ? target : start + travel * (smooth(t) + slope * t * (1 - t) ** 2);
          wheel.speed = travel / duration * (1 - t) * (6 * t + slope * (1 - 3 * t));
          render();
        },
        onComplete: () => select(target),
      });
    }

    step.current = direction => {
      if (drag) return;
      let next = destination + direction;
      // Coalesce whole laps in a burst while preserving the requested edition.
      if ((next - wheel.position) * direction >= count + 1) next -= direction * count;
      settle(next);
    };
    function keydown(event: KeyboardEvent) {
      if (event.altKey || event.metaKey || event.ctrlKey || event.repeat) return;
      if (event.key === "ArrowRight") step.current(1);
      if (event.key === "ArrowLeft") step.current(-1);
    }
    // After a fling some browsers consume the first compatibility click.
    // Give native activation priority and recover only an unmoved, short tap.
    let tap: { control: HTMLElement; id: number; x: number; y: number; time: number } | null = null;
    let recovery: number | undefined;
    function cancelTap() {
      tap = null;
      clearTimeout(recovery);
    }
    function down(event: PointerEvent) {
      cancelTap();
      if (!event.isPrimary || event.button !== 0) return;
      const control = (event.target as Element).closest<HTMLElement>("button, a");
      if (control) {
        if (event.pointerType === "touch") {
          tap = { control, id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
        }
        return;
      }
      gsap.killTweensOf(wheel);
      wheel.speed = 0;
      scene.setPointerCapture(event.pointerId);
      drag = { id: event.pointerId, x: event.clientX, start: wheel.position,
        last: event.clientX, time: event.timeStamp, velocity: 0 };
    }
    function move(event: PointerEvent) {
      if (tap && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) > 10) cancelTap();
      if (event.pointerType === "mouse" && !reduced.matches) {
        pointer.x = 2 * event.clientX / scene.clientWidth - 1;
        pointer.y = 1 - 2 * event.clientY / scene.clientHeight;
      }
      if (!drag || drag.id !== event.pointerId) return;
      if (!reduced.matches && drag.x === drag.last && event.clientX !== drag.x) beginTurn();
      drag.velocity = (drag.last - event.clientX) / Math.max(8, event.timeStamp - drag.time);
      drag.last = event.clientX;
      drag.time = event.timeStamp;
      if (reduced.matches) return;
      const origin = Math.round(drag.start);
      const next = gsap.utils.clamp(origin - 1, origin + 1, drag.start + (drag.x - event.clientX) / stride);
      prepare(wrap(next < origin ? Math.floor(next) : Math.ceil(next)));
      wheel.position = next;
      render();
    }
    function release(event: PointerEvent) {
      if (tap && event.pointerId === tap.id) {
        const { control, time, x, y } = tap;
        tap = null;
        if (event.type === "pointerup" && event.timeStamp - time < 500 &&
          Math.hypot(event.clientX - x, event.clientY - y) <= 10 &&
          control.contains(document.elementFromPoint(event.clientX, event.clientY))) {
          recovery = window.setTimeout(() => {
            if (!document.hidden && control.isConnected && control.getAttribute("aria-disabled") !== "true") {
              control.click();
            }
          }, 350);
        }
      }
      if (!drag || drag.id !== event.pointerId) return;
      const delta = drag.x - event.clientX;
      const flick = event.timeStamp - drag.time < 100 ? drag.velocity : 0;
      const target = Math.round(drag.start);
      const advance = Math.abs(delta) > Math.min(80, stride * 0.18) ||
        (Math.abs(delta) > 10 && Math.abs(flick) > 0.4);
      drag = null;
      if (event.type === "pointerup" && advance) {
        settle(target + Math.sign(delta), true, flick * 1000 / stride);
      } else {
        settle(destination, true);
      }
    }

    function leave() {
      pointer.x = pointer.y = 0;
    }

    // Cap ambient frames independently of the full-rate orbital animation.
    let elapsed = 0;
    function ambient(_: number, delta: number) {
      if (reduced.matches || document.hidden || !motion.draw) return;
      elapsed += Math.min(delta, 64);
      if (elapsed < (motion.aspect < 1 ? 40 : 30)) return;
      const ease = 1 - Math.exp(-elapsed / 350);
      motion.time += elapsed * 0.001;
      motion.mouseX += (pointer.x - motion.mouseX) * ease;
      motion.mouseY += (pointer.y - motion.mouseY) * ease;
      elapsed = 0;
      if (!drag && !gsap.isTweening(wheel) && !gsap.isTweening(arrival) && !gsap.isTweening(intent)) motion.draw();
    }
    motion.ready = () => {
      gsap.to(arrival, { amount: 1, duration: reduced.matches ? 0 : .94,
        ease: "power1.out", overwrite: true,
        onUpdate() {
          // A navigation begun during initial entry already renders this frame.
          if (!gsap.isTweening(wheel)) render();
        },
      });
    };
    function preferences() {
      if (!reduced.matches) {
        render();
        return;
      }
      leave();
      motion.mouseX = motion.mouseY = 0;
      gsap.killTweensOf(intent);
      intent.amount = 0;
      gsap.killTweensOf(arrival);
      arrival.amount = 1;
      settle(destination);
    }
    // Keep the approach independent of the wheel's velocity and destination.
    const events = ["pointerenter", "pointerleave", "pointerdown", "pointerup", "pointercancel", "focus", "blur", "click"];
    let over = false;
    function acknowledge(event: Event) {
      if (!link) return;
      if (!layered && (event.type === "focus" || event.type === "pointerenter")) {
        // Fetch the detail renderer on intent without mounting a second canvas.
        void import("../fragrances/story/stage").catch(() => {});
      }
      if (event.type === "pointerenter") over = (event as PointerEvent).pointerType !== "touch";
      if (event.type === "pointerleave" || event.type === "pointercancel") over = false;
      if (event instanceof MouseEvent && (event.button > 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
      const commit = event.type === "click" && link.getAttribute("aria-disabled") !== "true";
      const pressed = commit || event.type === "pointerdown";
      link.toggleAttribute("data-pressed", pressed);
      const engaged = over || link.matches(":focus-visible");
      gsap.to(intent, {
        amount: reduced.matches ? 0 : commit ? 1.85 : pressed ? 1.45 : engaged ? 1 : 0,
        duration: reduced.matches ? 0 : commit ? .32 : pressed ? .18 : .43,
        ease: pressed ? "power2.out" : "sine.inOut",
        overwrite: true,
        onUpdate() {
          if (!drag && !gsap.isTweening(wheel) && !gsap.isTweening(arrival)) render();
        },
      });
    }
    events.forEach(name => link?.addEventListener(name, acknowledge));
    const anticipate = (event: Event) => {
      if (event.type === "focus" && !(event.currentTarget as HTMLButtonElement).matches(":focus-visible")) return;
      prepare(wrap(destination + (event.currentTarget === arrows[0] ? -1 : 1)));
    };
    arrows.forEach(button => {
      button.addEventListener("pointerenter", anticipate);
      button.addEventListener("focus", anticipate);
    });
    measure();
    reduced.addEventListener("change", preferences);
    const observer = new ResizeObserver(measure);
    observer.observe(scene);
    window.addEventListener("keydown", keydown);
    scene.addEventListener("click", cancelTap, true);
    scene.addEventListener("pointerdown", down);
    scene.addEventListener("pointermove", move);
    scene.addEventListener("pointerleave", leave);
    scene.addEventListener("pointerup", release);
    scene.addEventListener("pointercancel", release);
    scene.addEventListener("lostpointercapture", release);
    return () => {
      observer.disconnect();
      images.forEach(image => { image.onload = image.onerror = null; });
      arrows.forEach(button => {
        button.removeEventListener("pointerenter", anticipate);
        button.removeEventListener("focus", anticipate);
      });
      events.forEach(name => link?.removeEventListener(name, acknowledge));
      gsap.killTweensOf(intent);
      link?.removeAttribute("data-pressed");
      gsap.ticker.remove(ambient);
      gsap.killTweensOf(arrival);
      motion.ready = null;
      reduced.removeEventListener("change", preferences);
      gsap.killTweensOf(wheel);
      window.removeEventListener("keydown", keydown);
      cancelTap();
      scene.removeEventListener("click", cancelTap, true);
      scene.removeEventListener("pointerdown", down);
      scene.removeEventListener("pointermove", move);
      scene.removeEventListener("pointerleave", leave);
      scene.removeEventListener("pointerup", release);
      scene.removeEventListener("pointercancel", release);
      scene.removeEventListener("lostpointercapture", release);
    };
  }, [discovery]);

  return (
    <main className={styles.scene} data-stage="" data-home={discovery || undefined} ref={mount} aria-label="STRATA Matter fragrance collection">
      {editions.map(edition => (
        <div className={`${styles.sky} ${styles[edition.palette]}`} data-sky key={edition.id} />
      ))}
      <div className={styles.light} data-light />
      <div className={styles.titles} aria-live="polite">
        {editions.map((edition, index) => {
          const [first, last] = edition.name.split(" ");
          return (
            <h1 key={edition.id} data-title aria-hidden={active !== index}>
              <span>{first}</span>{" "}<em>{last}</em>
            </h1>
          );
        })}
      </div>
      <AdaptiveScene><Studio motionRef={motionRef} /></AdaptiveScene>
      <div className={styles.camera} data-camera aria-hidden="true">
        <div className={styles.world} data-world>
          <div className={styles.sphere}>
            {editions.map((edition, index) => (
              <div data-layer={index === 0 || undefined} className={`${styles.surface} ${styles[edition.palette]}`} data-surface key={edition.id} />
            ))}
            <div className={styles.stone} data-stone />
          </div>
          {editions.map((edition, i) => <Bottle key={edition.id} edition={edition} first={!i} />)}
        </div>
      </div>
      <header className={styles.header}>
        <div className={styles.brand}>STRATA<span>Matter</span></div>
        <p>{editions[active].concentration}</p>
      </header>
      {discovery && (
        <div className={`${styles.discovery} ${styles[editions[active].palette]}`}>
          <Link data-explore prefetch={false} className={styles.discover} href={editions[active].href}
            aria-disabled={turning} tabIndex={turning ? -1 : 0}
            onClick={event => { if (turning || settled.current !== active) event.preventDefault(); }}
            aria-describedby="character">
            <span>Discover {editions[active].name}</span>
            <span className={styles.fill} aria-hidden="true">
              <span>Discover {editions[active].name}</span>
            </span>
          </Link>
          <p id="character">{characters[active]}</p>
        </div>
      )}
      <nav className={styles.controls} aria-label="Fragrance editions">
        <button aria-label="Previous edition" onClick={() => step.current(-1)}><Arrow back /></button>
        <div className={styles.dial} aria-hidden="true">
          <svg viewBox="0 0 320 60" fill="none" stroke="currentColor">
            <path d="M1 51 Q160 -14 319 51" opacity=".48" />
            {Array.from({ length: 41 }, (_, i) => (
              <path key={i} d={i === 20 ? "M160 11v19" : `M160 19v${i % 5 === 0 ? 10 : 4}`}
                transform={`rotate(${(i - 20) * 1.1} 160 424)`} strokeWidth={i === 20 ? 2.5 : 1}
                opacity={i === 20 ? 1 : i % 5 === 0 ? .92 : .5} />
            ))}
          </svg>
          {editions.map(edition => <span key={edition.id} data-number>{edition.id}</span>)}
          {discovery && <small>/ &nbsp;{String(count).padStart(3, "0")}</small>}
        </div>
        {discovery && <span className="sr-only">Edition {active + 1} of {count}</span>}
        <button aria-label="Next edition" onClick={() => step.current(1)}><Arrow /></button>
      </nav>
      {discovery && (
        <p className={styles.hint} data-hint hidden>
          <span>Drag</span><span>Swipe</span> to explore
        </p>
      )}
    </main>
  );
}
