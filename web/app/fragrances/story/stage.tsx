"use client";

import { Canvas } from "@react-three/fiber";
import { useCallback, useRef, useState } from "react";
import * as THREE from "three";
import { checkCanvas, colorTexture, mobileDpr, upload, useSceneReady, type View } from "../../scene-ready";
import { focal } from "../../motion-lab/motion";
import type { Fragrance } from "../collection";
import { createStoryStage } from "./story-stage";
import type { Frame, Movement } from "./script";
import styles from "./story.module.css";

type Props = { frame: Frame; fragrance: Fragrance; movements: Movement[] };
const camera = { fov: THREE.MathUtils.radToDeg(2 * Math.atan(.5 / focal)), near: .025, far: 20 };

function Scene({ frame, fragrance, mobile, movements }: Props & { mobile: boolean }) {
  const canDraw = useRef<() => boolean>(() => false);
  const entered = useRef<() => void>(() => {});
  const [stage] = useState(() => {
    const sources = movements.map(m => m.plate);
    if (fragrance.palette !== "amber") sources.push(`/assets/${fragrance.slug}/origin`);
    const image = colorTexture();
    const plates = sources.map(colorTexture);
    return { ...createStoryStage(fragrance, image, mobile, movements, plates),
      image, plates, sources };
  });
  const setup = useCallback(({ gl, root, invalidate, signal }: View) => {
    const bottle = root.querySelector<HTMLImageElement>("[data-bottle]")!;
    const pending = new Set(stage.sources.map((_, i) => i));
    let started = false;
    let opening = true;
    const needed = (i: number) => i === movements.length
      ? frame.progress >= 10 && frame.progress < 65
      : frame.progress >= movements[i].at - 2 && frame.progress < (movements[i + 1]?.at ?? 60) + 2;
    async function load(i: number) {
      const image = new Image();
      image.fetchPriority = needed(i) ? "high" : "low";
      try {
        const compact = mobile && (innerWidth * devicePixelRatio <= 960 || navigator.hardwareConcurrency <= 4);
        for (const width of compact ? [960] : [1536, 960]) {
          image.src = `${stage.sources[i]}-${width}.webp`;
          try {
            await upload(stage.plates[i], image, gl, signal);
            return;
          } catch {
            if (signal.aborted) return;
          }
        }
        if (!signal.aborted) root.dispatchEvent(new Event("scene-failed"));
      } finally {
        if (!signal.aborted) {
          pending.delete(i);
          invalidate();
        }
      }
    }
    // A restored scroll position can start on any note. Only that shot's
    // images participate in the gate, never the complete set of later plates.
    function preparePlates() {
      if (started) return;
      started = true;
      for (const i of pending) void load(i);
    }
    entered.current = () => {
      opening = false;
      preparePlates();
    };
    if (stage.sources.some((_, i) => needed(i))) preparePlates();
    void upload(stage.image, bottle, gl, signal).then(() => {
      if (signal.aborted) return;
      canDraw.current = () => {
        if (opening && pending.size && Array.from(pending).some(needed)) {
          preparePlates();
          return false;
        }
        return true;
      };
      frame.setDraw(invalidate);
      invalidate();
    }).catch(() => { if (!signal.aborted) root.dispatchEvent(new Event("scene-failed")); });
    return () => {
      frame.setDraw(null);
      canDraw.current = () => false;
      entered.current = () => {};
      stage.image.dispose();
      stage.plates.forEach(texture => texture.dispose());
      stage.dispose();
    };
  }, [frame, mobile, movements, stage]);
  useSceneReady(setup, (camera, aspect) => {
    if (!canDraw.current()) return false;
    stage.render(frame, camera, aspect);
    return true;
  }, () => entered.current());
  return <primitive object={stage.group} />;
}

export default function Stage(props: Props) {
  const [mobile] = useState(() => matchMedia("(max-width: 760px), (pointer: coarse)").matches);
  return (
    <div className={styles.canvas} aria-hidden="true">
      <Canvas ref={checkCanvas} frameloop="demand" camera={camera} dpr={[1, mobile ? mobileDpr() : 1.6]}
        gl={{ alpha: true, antialias: !mobile, powerPreference: mobile ? "low-power" : "high-performance" }}>
        <Scene {...props} mobile={mobile} />
      </Canvas>
    </div>
  );
}
