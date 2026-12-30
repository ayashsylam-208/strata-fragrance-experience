"use client";

import { Canvas } from "@react-three/fiber";
import { useCallback, useState, type RefObject } from "react";
import { checkCanvas, colorTexture, mobileDpr, upload, useSceneReady, type View } from "../scene-ready";
import * as THREE from "three";
import { fragrances } from "../fragrances/collection";
import { makeAmber } from "./amber";
import { bottlePlane } from "./bottle";
import { makeAtmosphere } from "./atmosphere";
import { createPedestal, makeField } from "./materials";
import { makeMineral } from "./mineral";
import { focal, type Motion } from "./motion";
import { makeObsidian } from "./obsidian";
import { makeFractures } from "./surfaces";
import styles from "./worlds.module.css";

function createScene(mobile: boolean) {
  const bottles = fragrances.map(colorTexture);
  const field = makeField(mobile);
  let cracks: THREE.Texture | undefined;
  const products = bottles.map((texture, index) => bottlePlane(texture, index, mobile));
  const contact = new THREE.Vector3();
  const pedestal = createPedestal(field, field, bottles, contact);
  const air = makeAtmosphere(field, mobile);
  const factories = [
    () => makeAmber(field, bottles[0], products[0].inverse, mobile),
    () => makeMineral(field, bottles[1], products[1].inverse, mobile),
    () => {
      cracks = makeFractures(mobile);
      pedestal.setCracks(cracks);
      return makeObsidian(field, cracks, mobile);
    },
  ];
  const worlds = new Map<number, ReturnType<typeof factories[number]>>();
  function attach(index: number) {
    let world = worlds.get(index);
    if (!world) {
      world = factories[index]();
      world.group.visible = false;
      worlds.set(index, world);
      group.add(world.group);
    }
    return world.group;
  }
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, mobile ? 72 : 160, mobile ? 56 : 96), pedestal.material);
  const group = new THREE.Group();
  const key = new THREE.DirectionalLight("#ffe7be", 2);
  const fill = new THREE.HemisphereLight("#fffaf6", "#29182a", .47);
  const rim = new THREE.DirectionalLight("#fff6e3", .65);
  rim.position.set(1, .52, -1.6);
  const warmth = new THREE.Color("#ffe7be"), rain = new THREE.Color("#e6fff6"), moon = new THREE.Color("#d3d5ff");
  const amberEdge = new THREE.Color("#fff6e3"), violet = new THREE.Color("#b397f2");
  group.add(key, rim, fill, sphere, air.group,
    ...products.map(product => product.mesh));

  function update(m: Motion, camera: THREE.PerspectiveCamera) {
    // Off-axis projection keeps the spherical silhouette exactly tangent to the DOM orbit.
    const { distance } = m.projection;
    const center = m.crown + m.radius * m.zoom + m.panY;
    const exposure = m.vapor + m.fog + m.silver;
    const parallax = (m.vapor + .82 * m.fog + 1.17 * m.silver) / Math.max(1, exposure);
    const yaw = .14 * m.swing + .023 * m.mouseX * parallax;
    const pitch = (1 - m.zoom) * .19 + .017 * m.mouseY * parallax;
    camera.position.setFromSphericalCoords(distance, Math.PI / 2 - pitch, yaw);
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(m.aspect, 1, -m.panX, .5 - center, m.aspect, 1);
    sphere.scale.setScalar(m.radius);
    sphere.rotation.set(0, m.swing * .1, m.position * m.turn);
    const drift = .042 * Math.sin(m.time * .36) + .023 * Math.sin(m.time * .213 + .7);
    const wet = 1 - THREE.MathUtils.smoothstep(Math.abs(m.mineral),0,1);
    const black = 1 - THREE.MathUtils.smoothstep(Math.abs(m.obsidian),0,1);
    const sweep = .22 * m.swing + parallax * (.12 * m.mouseX + drift)
      + .094 * m.silver * Math.sin(m.time * .49) + m.intent * (.074 - .13 * wet + .025 * black);
    // Let both environments light the orbit before their solid forms meet.
    // Mix in linear space so a stone-to-glass turn doesn't pass through amber.
    const mistLight = exposure ? m.fog / exposure : wet;
    const glassLight = exposure ? m.silver / exposure : black;
    const rainMix = mistLight / Math.max(1 - glassLight, .00001);
    key.color.lerpColors(warmth, rain, rainMix).lerp(moon, glassLight);
    rim.color.lerpColors(amberEdge, rain, rainMix).lerp(violet, glassLight);
    key.position.set(-.72 + sweep, 1 + .21 * m.mouseY * parallax, -.92 + .28 * m.swing + .59 * wet);
    key.intensity = 1.1 + .42 * m.swing + parallax * .15 * Math.sin(m.time * .51) + .57 * wet;
    rim.position.set(1 + .52 * sweep,.52 + .31 * m.silver,-1.6 + black * .74);
    rim.intensity = .65 + glassLight * (.82 + .28 * Math.sin(m.time * .32)) + .29 * mistLight
      + .39 * (1 - m.zoom) + m.intent * (.19 + .28 * glassLight);
    products[0].update(m,m.amber);
    products[1].update(m,m.mineral);
    products[2].update(m,m.obsidian);
    if (m.intent) {
      for (const product of products) product.mesh.material.uniforms.uLight.value += m.intent * (.065 - .025 * wet);
    }
    for (const world of worlds.values()) {
      world.update(m, sweep);
      if ("contact" in world && world.contact instanceof THREE.Vector3) contact.copy(world.contact);
    }
    pedestal.update(m, sweep);
    air.update(m, sweep);
  }
  function dispose() {
    bottles.forEach(texture => texture.dispose());
    field.dispose();
    cracks?.dispose();
    group.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        object.geometry.dispose();
        object.material.dispose();
      }
    });
  }
  return { group, bottles, attach, update, dispose, loaded: new Set<number>() };
}

function Stage({ motionRef, mobile }: { motionRef: RefObject<Motion>; mobile: boolean }) {
  const [studio] = useState(() => createScene(mobile));
  const setup = useCallback(({ root, gl, scene, camera, signal, invalidate }: View) => {
    const motion = motionRef.current;
    const images = root.querySelectorAll<HTMLImageElement>("[data-bottle]");
    const pending = new Set<number>();
    const { loaded } = studio;
    function prepare(index: number) {
      if (loaded.has(index)) return;
      if (!pending.has(index)) {
        const image = images[index];
        if (!image.src) image.src = image.dataset.bottle!;
        pending.add(index);
        const timer = window.setTimeout(() => {
          if (!signal.aborted) root.dispatchEvent(new Event("scene-failed"));
        }, 4000);
        signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
        void upload(studio.bottles[index], image, gl, signal).then(async () => {
          if (signal.aborted) return;
          const group = studio.attach(index);
          // Compile just the incoming environment with the real studio lights.
          await gl.compileAsync(group, camera, scene);
          if (signal.aborted) return;
          loaded.add(index);
          invalidate();
        }).catch(() => {
          if (signal.aborted) return;
          root.dispatchEvent(new Event("scene-failed"));
        }).finally(() => clearTimeout(timer));
      }
    }
    motion.prepare = prepare;
    motion.draw = invalidate;
    [motion.amber, motion.mineral, motion.obsidian].forEach((d, i) => { if (Math.abs(d) < 1) prepare(i); });
    return () => {
      motion.prepare = null;
      motion.draw = null;
      loaded.clear();
      studio.dispose();
    };
  }, [motionRef, studio]);
  useSceneReady(setup, camera => {
    const motion = motionRef.current;
    if (!motion.draw) return false;
    // An input can precede canvas hydration or interrupt a context restore.
    for (let i = 0; i < studio.bottles.length; i++) {
      const distance = i === 0 ? motion.amber : i === 1 ? motion.mineral : motion.obsidian;
      if (Math.abs(distance) < 1 && !studio.loaded.has(i)) {
        motion.prepare?.(i);
        return false;
      }
    }
    studio.update(motion, camera);
    return true;
  }, () => motionRef.current.ready?.());
  return <primitive object={studio.group} />;
}

const camera = { fov: THREE.MathUtils.radToDeg(2 * Math.atan(.5 / focal)), near: .025, far: 20 };

export default function Studio({ motionRef }: { motionRef: RefObject<Motion> }) {
  const [mobile] = useState(() => matchMedia("(max-width: 760px), (pointer: coarse)").matches);
  return (
    <div className={styles.studio} aria-hidden="true">
      <Canvas ref={checkCanvas} camera={camera} frameloop="demand" dpr={[1, mobile ? mobileDpr() : 1.5]}
        gl={{ alpha: true, antialias: !mobile, powerPreference: mobile ? "low-power" : "high-performance" }}>
        <Stage motionRef={motionRef} mobile={mobile} />
      </Canvas>
    </div>
  );
}
