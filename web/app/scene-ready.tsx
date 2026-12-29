"use client";

import { Component, useLayoutEffect, useRef, type ReactNode } from "react";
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
  signal.throwIfAborted();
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
  const host = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const canvas = gl.domElement;
    const root = canvas.closest<HTMLElement>("[data-stage]")!;
    const controller = new AbortController();
    const lost = () => {
      host.current = null;
      delete root.dataset.ready;
      delete root.dataset.studio;
      root.dataset.fallback = "";
    };
    const restore = () => {
      host.current = root;
      invalidate();
    };
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restore);
    host.current = root;
    const release = setup({ gl, scene, camera, root, invalidate, signal: controller.signal });
    return () => {
      controller.abort();
      host.current = null;
      delete root.dataset.ready;
      delete root.dataset.studio;
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restore);
      release();
    };
  }, [camera, gl, invalidate, scene, setup]);

  useFrame(({ size }) => {
    const root = host.current;
    if (!root || !size.height || !draw(camera as THREE.PerspectiveCamera, size.width / size.height)) return;
    gl.render(scene, camera);
    if (!root.dataset.ready && !gl.getContext().isContextLost()) {
      root.dataset.ready = "true";
      if (!root.hasAttribute("data-screen")) root.dataset.studio = "ready";
      delete root.dataset.fallback;
      entered?.();
    }
  }, 1);
}

function Fallback() {
  const marker = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const root = marker.current!.closest<HTMLElement>("[data-stage]")!;
    root.dataset.fallback = "";
    delete root.dataset.ready;
    delete root.dataset.studio;
  }, []);
  return <span hidden ref={marker} />;
}

export class SceneBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <Fallback /> : this.props.children; }
}

export function preferStaticScene() {
  const network = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return network?.saveData || network?.effectiveType === "slow-2g" || network?.effectiveType === "2g"
    || typeof WebGL2RenderingContext === "undefined";
}

export { Fallback };
