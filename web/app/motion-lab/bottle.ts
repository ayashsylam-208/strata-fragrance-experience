import * as THREE from "three";
import { fragrances } from "../fragrances/collection";
import { focal, type Motion } from "./motion";

// The same unlit cutout and orbit as the CSS fallback. Its depth separates the
// two sides of the pour, and its inverse projection lets the fluid refract it.
export function bottlePlane(bottle: THREE.Texture, index: number, mobile: boolean) {
  const { width, height, alpha } = fragrances[index];
  const [left, top, right, bottom] = alpha.boundsAtLeast128;
  const image = new THREE.Matrix3().set(
    width, 0, -(left + right) / 2,
    0, height, bottom - height,
    0, 0, 1);
  const projection = new THREE.Matrix3(), inverse = new THREE.Matrix3();
  const pose = new THREE.Matrix3();
  const uniforms = {
    uBottle: { value: bottle }, uProjection: { value: projection },
    uDistance: { value: 1 }, uLight: { value: 1 },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthTest: true, depthWrite: true,
    vertexShader: /* glsl */ `
      uniform mat3 uProjection;
      uniform float uDistance;
      varying vec2 vUV;
      void main() {
        vUV = uv;
        vec3 p = uProjection * vec3(uv, 1.);
        vec4 depth = projectionMatrix * vec4(0.,0.,-uDistance,1.);
        gl_Position = vec4(p.xy, p.z * depth.z / depth.w, p.z);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uBottle;
      uniform float uLight;
      varying vec2 vUV;
      void main() {
        gl_FragColor = texture2D(uBottle, vUV${mobile ? ", -0.35" : ""});
        if (gl_FragColor.a < .045) discard;
        #include <colorspace_fragment>
        gl_FragColor.rgb *= uLight;
      }
    `,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  function update(m: Motion, distance: number) {
    mesh.visible = Math.abs(distance) < 1;
    if (!mesh.visible) return;
    const a = distance * m.turn;
    const yaw = -distance * THREE.MathUtils.degToRad(34);
    const scale = m.bottle * (1 - .28 * distance ** 2) / (bottom - top);
    const contact = m.bottle * (m.aspect <= 1 ? .042 : .024);
    const z = focal / m.zoom;
    // Keep the entire footprint just in front of the sphere's tangent plane.
    uniforms.uDistance.value = z * z / Math.hypot(m.radius, z) - .42 * m.bottle;
    uniforms.uLight.value = 1 - .48 * distance ** 2;
    pose.set(scale * Math.cos(yaw), 0, 0, 0, scale, 0, scale * Math.sin(yaw), 0, 1);
    const c = 2 * m.zoom * Math.cos(a), s = 2 * m.zoom * Math.sin(a);
    projection.set(
      c / m.aspect, s / m.aspect, (s * (m.radius - contact) + 2 * m.panX) / m.aspect,
      -s, c, 1 - 2 * (m.crown + m.panY + m.zoom * m.radius) + c * (m.radius - contact),
      0, 0, 1,
    ).multiply(pose).multiply(image);
    inverse.copy(projection).invert();
  }
  return { mesh, inverse, update };
}
