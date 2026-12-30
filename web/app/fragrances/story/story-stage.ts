import * as THREE from "three";
import { makeAmber } from "../../motion-lab/amber";
import { makeAtmosphere } from "../../motion-lab/atmosphere";
import { bottlePlane } from "../../motion-lab/bottle";
import { createPedestal, makeField } from "../../motion-lab/materials";
import { choreograph, createMotion, smooth } from "../../motion-lab/motion";
import { makeMacro } from "./amber-macro";
import type { Frame, Movement } from "./script";
import { makeNotes } from "./notes";
import { makeMineral } from "../../motion-lab/mineral";
import { makeObsidian } from "../../motion-lab/obsidian";
import { makeFractures } from "../../motion-lab/surfaces";
import { fragrances, type Fragrance } from "../collection";
import { makeLandscape } from "./landscape";

export function createStoryStage(fragrance: Fragrance, image: THREE.Texture, mobile: boolean,
  movements: Movement[], plates: THREE.Texture[]) {
  const index = fragrances.findIndex(f => f.slug === fragrance.slug);
  const amber = fragrance.palette === "amber";
  const mist = fragrance.palette === "mist";
  image.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  const motion = createMotion();
  motion.position = index;
  motion.amber = amber ? 0 : mist ? -1 : 1;
  motion.mineral = mist ? 0 : amber ? 1 : -1;
  motion.obsidian = amber ? -1 : mist ? 1 : 0;
  motion.turn = Math.PI / 2;
  const field = makeField(mobile);
  const bottle = bottlePlane(image, index, mobile);
  // Follow the photographed highlights across the shoulder and lettering.
  // This uniform belongs only to the detail page's copy of the material.
  const glint = { value: new THREE.Vector2() };
  const glass = bottle.mesh.material;
  glass.uniforms.uGlint = glint;
  glass.uniforms.uOpacity = { value: 1 };
  glass.fragmentShader = "uniform vec2 uGlint; uniform float uOpacity;\n" + glass.fragmentShader.replace(
    "#include <colorspace_fragment>", /* glsl */ `
      float strip = vUV.x + .26 * (vUV.y - .5) - uGlint.x;
      float highlight = exp(-strip * strip * 128.) * uGlint.y;
      gl_FragColor.a *= uOpacity;
      gl_FragColor.rgb *= 1. + vec3(.38, .32, .23) * highlight
        * smoothstep(.06, .48, gl_FragColor.g);
      #include <colorspace_fragment>
    `);
  const cracks = amber || mist ? field : makeFractures(mobile);
  const elements = amber ? makeAmber(field, image, bottle.inverse, mobile)
    : mist ? makeMineral(field, image, bottle.inverse, mobile) : makeObsidian(field, cracks, mobile);
  const atmosphere = amber ? makeAtmosphere(field, mobile) : null;
  const contact = "contact" in elements && elements.contact instanceof THREE.Vector3 ? elements.contact : new THREE.Vector3();
  const pedestal = createPedestal(field, cracks, [image, image, image], contact);
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, mobile ? 80 : 224, mobile ? 64 : 144), pedestal.material);
  const key = new THREE.DirectionalLight(amber ? "#ffe7be" : mist ? "#ddfff6" : "#d3d5ff", 1.2);
  const rim = new THREE.DirectionalLight(amber ? "#fff6e3" : mist ? "#e6fff6" : "#b397f2", amber ? .72 : mist ? .94 : 1.47);
  const fill = new THREE.HemisphereLight("#fffaf6", "#29182a", .47);
  const macro = amber ? makeMacro(field, mobile) : makeLandscape(plates[movements.length], field, mist);
  const notes = makeNotes(fragrance.palette, movements, plates, field);
  if (atmosphere) group.add(atmosphere.group);
  group.add(key, rim, fill, sphere, elements.group, bottle.mesh, macro.group, notes.group);

  function render(frame: Frame, camera: THREE.PerspectiveCamera, aspect: number) {
    const { progress: p, portrait, time, detail } = frame;
    const d = detail.mix;
    const { lerp } = THREE.MathUtils;
    const zoom = lerp(frame.zoom, 1, d);
    const keyAngle = lerp(frame.key, mist ? -.12 : amber ? .08 : .22, d);
    const light = keyAngle + .044 * Math.sin(time * .36) + .016 * Math.sin(time * .62);
    const release = smooth((p - 7) / 12);
    const returnToBase = smooth((p - 82) / 14);
    const height = lerp(frame.height * (portrait ? Math.min(1, aspect / .448) : 1), detail.height, d);
    const close = smooth((p - 56) / 8) * (1 - smooth((p - 81) / 8));
    motion.time = time + p * .095;
    motion.aspect = aspect;
    motion.zoom = zoom;
    motion.bottle = height / zoom;
    motion.radius = lerp(Math.max(.69, aspect * .7) + returnToBase * 2.52, Math.max(.92, aspect * .73), d);
    motion.crown = lerp(frame.base, detail.base, d) - height * (portrait ? .042 : .024);
    motion.panX = (frame.x - .5) * aspect;
    if (!portrait) {
      const direction = mist ? -1 : 1;
      motion.panX += direction * close * Math.max(0, 1.48 - aspect) * .28;
      motion.panX -= direction * returnToBase * Math.max(0, 1.15 - aspect) * .33;
    }
    motion.panX = lerp(motion.panX, (detail.x - .5) * aspect, d);
    choreograph(motion, 1);
    if (amber) {
      motion.shards = (1 - release) * (1 - d);
      motion.stream = (1 - smooth((p - 11) / 9)) * (1 - d);
      motion.vapor = lerp(.87 - .43 * release + .31 * returnToBase, .55, d);
    } else if (mist) {
      motion.fog = lerp(.94 - .54 * release + .39 * returnToBase, .63, d);
      motion.rocks = (portrait ? 1 : .84) * (1 - release) * (1 - d);
      motion.drops = (1 - release + .39 * returnToBase) * (1 - d);
    } else {
      motion.bloom = (1 - smooth((p - 10) / 10)) * (1 - d);
    }

    const center = motion.crown + motion.radius * zoom;
    camera.position.setFromSphericalCoords(motion.projection.distance, Math.PI / 2 + keyAngle * .11,
      .053 * Math.sin(p * .081) * (1 - d) + .014 * Math.sin(time * .27));
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(aspect, 1, -motion.panX, .5 - center, aspect, 1);
    sphere.scale.setScalar(motion.radius);
    sphere.rotation.set(.04, light * .33, -.003 * p);
    sphere.visible = motion.crown < 1;
    key.position.set(-.72 + light, 1, mist ? -.33 : -.92);
    rim.position.set(1 + .52 * light, .52, amber || mist ? -1.6 : -.86);
    key.intensity = (mist ? 1.7 : 1.23) + .14 * Math.sin(time * .51) + .45 * light;
    bottle.update(motion, 0);
    glint.value.set(lerp(.08 + .85 * smooth((p - 63) / 17), 1.12, d) + light * .18,
      close * (1 - d) + .64 * Math.sin(d * Math.PI));
    const productShot = p < 22 || p > 56;
    bottle.mesh.visible = productShot || d > 0;
    glass.uniforms.uOpacity.value = productShot ? 1 : smooth((d - .14) / .56);
    glass.uniforms.uLight.value += close * (1 - d) * (.36 * light + .042 * Math.sin(time * .57));
    elements.group.visible = p < 20 || (!amber && p > 56) || (mist && d > 0);
    if (elements.group.visible) elements.update(motion, light);
    atmosphere?.update(motion, light);
    if (sphere.visible) pedestal.update(motion, light);
    macro.update(frame, aspect, light);
    notes.update(frame, aspect, light);
  }

  function dispose() {
    field.dispose();
    if (cracks !== field) cracks.dispose();
    group.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        object.geometry.dispose();
        object.material.dispose();
      }
    });
  }
  return { group, render, dispose };
}
