import * as THREE from "three";
import type { Motion } from "./motion";

export function makeAtmosphere(field: THREE.Texture, mobile: boolean) {
  const group = new THREE.Group();
  const uniforms = {
    uField: { value: field }, uTime: { value: 0 }, uKey: { value: 0 },
    uReveal: { value: 0 }, uAspect: { value: 1 }, uDirection: { value: 0 },
  };
  const shafts = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUV;
      void main() {
        vUV = uv;
        gl_Position = vec4(position.xy, .99999, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUV;
      uniform float uTime, uReveal, uAspect, uKey, uDirection;
      uniform sampler2D uField;
      void main() {
        vec2 uv = vUV;
        uv.x += .17 * uDirection;
        float shift = .038 * sin(.163 * uTime) + .019 * cos(.251 * uTime);
        vec2 path = vec2((uv.x - .08 - .42 * uKey - shift) * min(1.6,uAspect), 1.49 - uv.y);
        float angle = path.x / path.y;
        float veil = texture2D(uField, vec2(angle * .8 + .009 * uTime, .43 + shift)).r;
        float shafts = texture2D(uField, vec2(angle * 1.81 - .006 * uTime, .7)).r;
        float fog = texture2D(uField, uv * vec2(.65, .44) + vec2(.008, -.003) * uTime).r;
        float extinction = .45 + .62 * fog;
        float optical = (.09 + veil * shafts * 1.72) * exp(-pow(abs(angle - .49) * 2.8, 2.));
        float light = (1. - exp(-extinction * optical)) * smoothstep(.14, .74, uv.y);
        gl_FragColor = vec4(1., .72, .36, light * uReveal * .35);
      }
    `,
  }));
  shafts.frustumCulled = false;
  group.add(shafts);

  const count = mobile ? 20 : 54;
  const geometry = new THREE.BufferGeometry();
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = THREE.MathUtils.seededRandom(117 + 23761 * i);
  geometry.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  const dust = new THREE.Points(geometry, new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uCenter: { value: 0 }, uDistance: { value: 0 }, uScale: { value: 1 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime, uAspect, uReveal, uCenter, uDistance, uScale;
      varying float vAmount;
      void main() {
        float z = position.z * 1.45 - .69 - (1. - uReveal);
        float t = uTime * (.003 + .006 * position.z);
        float y = fract(position.y + t);
        float x = (position.x - .5) * uAspect + .015 * sin(27. * position.y + uTime * .39);
        float k = (uDistance - z) * uScale;
        vAmount = uReveal * sin(3.14159 * y) * (.43 + .22 * sin(47. * position.x + uTime));
        gl_Position = projectionMatrix * modelViewMatrix *
          vec4(vec2(x * uReveal, uCenter + (y - .48) * uReveal) * k, z, 1.);
        gl_PointSize = (1.6 + position.z * position.z * 4.8) * uReveal;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAmount;
      void main() {
        float radial = 1. - smoothstep(.05,.5,length(gl_PointCoord - .5));
        gl_FragColor = vec4(1., .83, .51, radial * radial * vAmount);
      }
    `,
  }));
  dust.frustumCulled = false;
  dust.renderOrder = 8;
  group.add(dust);
  function update(m: Motion, key: number) {
    group.visible = m.vapor > .001;
    uniforms.uTime.value = m.time;
    uniforms.uKey.value = key;
    uniforms.uReveal.value = m.vapor;
    uniforms.uAspect.value = m.aspect;
    uniforms.uDirection.value = -m.amber;
    dust.rotation.z = -m.amber * m.turn;
    dust.material.uniforms.uCenter.value = m.radius + m.crown - .45;
    const { distance, scale } = m.projection;
    dust.material.uniforms.uDistance.value = distance;
    dust.material.uniforms.uScale.value = scale;
  }
  return { group, update };
}
