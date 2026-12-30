"use client";

import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

// Reuse the browser's decoded fallback image. Texture ownership stays with the
// mounted canvas, never with a global loader cache shared by multiple routes.
export async function upload(texture: THREE.Texture, image: HTMLImageElement, gl: THREE.WebGLRenderer,
  signal: AbortSignal) {
  const source = image.src;
  try {
    await image.decode();
  } catch (error) {
    // A failed WebP can be replaced by the original PNG in its error handler.
    if (image.src === source) throw error;
    await image.decode();
  }
  if (signal.aborted) return;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.image = image;
  texture.needsUpdate = true;
  gl.initTexture(texture);
}

export function colorTexture() {
  const texture = new THREE.Texture();
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export type View = {
  root: HTMLElement;
  gl: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
  invalidate: () => void;
  signal: AbortSignal;
};

// A requested frame (invalidate) is not a rendered frame. Publish readiness
// only after the current camera, materials and textures have actually drawn.
export function useSceneReady(setup: (view: View) => () => void,
  draw: (camera: THREE.PerspectiveCamera, aspect: number) => boolean, entered?: () => void) {
  const gl = useThree(state => state.gl);
  const scene = useThree(state => state.scene);
  const camera = useThree(state => state.camera);
  const invalidate = useThree(state => state.invalidate);
  const setDpr = useThree(state => state.setDpr);
  const pacing = useRef({ last: 0, slow: 0, reduced: false });
  const host = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    const root = canvas.closest<HTMLElement>("[data-stage]")!;
    const controller = new AbortController();
    const lost = () => {
      host.current = null;
      root.dispatchEvent(new Event("scene-failed"));
    };
    canvas.addEventListener("webglcontextlost", lost);
    host.current = root;
    const release = setup({ gl, scene, camera, root, invalidate, signal: controller.signal });
    return () => {
      controller.abort();
      host.current = null;
      delete root.dataset.ready;
      delete root.dataset.studio;
      canvas.removeEventListener("webglcontextlost", lost);
      release();
    };
  }, [camera, gl, invalidate, scene, setup]);

  useFrame(({ size, viewport }) => {
    const root = host.current;
    if (!root || !size.height || document.hidden) return;
    try {
      if (!draw(camera as THREE.PerspectiveCamera, size.width / size.height)) {
        // A previous WebGL frame must never cover an incoming DOM bottle.
        delete root.dataset.studio;
        return;
      }
      gl.render(scene, camera);
      if (gl.getContext().isContextLost()) return;
      if (!root.dataset.ready) {
        root.dataset.ready = "true";
        delete root.dataset.fallback;
        entered?.();
      }
      if (!root.hasAttribute("data-screen") && !root.dataset.studio) root.dataset.studio = "ready";

      // Ignore idle gaps in demand mode. Step down once before releasing a
      // renderer that still cannot sustain interactive frames.
      const sample = pacing.current;
      const now = performance.now();
      const gap = now - sample.last;
      sample.last = now;
      if (gap > 1000) sample.slow = 0;
      else sample.slow = Math.max(0, sample.slow + (gap > 78 ? 1 : -1));
      if (sample.slow >= 10) {
        sample.slow = 0;
        if (sample.reduced) {
          host.current = null;
          root.dispatchEvent(new Event("scene-failed"));
        } else {
          sample.reduced = true;
          setDpr(Math.max(1, viewport.dpr * .74));
        }
      }
    } catch {
      host.current = null;
      root.dispatchEvent(new Event("scene-failed"));
    }
  }, 1);
}

// Cap total shading cost on large screens independently of the CSS image layer.
export function mobileDpr() {
  const budget = navigator.hardwareConcurrency <= 4 ? 650_000 : 1_050_000;
  return Math.min(1.8, Math.max(1, Math.sqrt(budget / (innerWidth * innerHeight))));
}

// Probe the actual canvas before R3F configures its asynchronous renderer.
// Calling getContext again with the same type reuses this context.
export function checkCanvas(canvas: HTMLCanvasElement | null) {
  if (!canvas) return;
  const mobile = matchMedia("(max-width: 760px), (pointer: coarse)").matches;
  const gl = canvas.getContext("webgl2", {
    alpha: true, antialias: !mobile, powerPreference: mobile ? "low-power" : "high-performance",
  });
  if (!gl) canvas.closest("[data-stage]")?.dispatchEvent(new Event("scene-failed"));
}
