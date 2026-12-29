import * as THREE from "three";
import { smooth } from "../../motion-lab/motion";
import type { Frame } from "./script";

// A detail pass between the product and the note planes. The focal points
// are measured on the 3:2 source plates, independent of the screen crop.
export function makeLandscape(plate: THREE.Texture, field: THREE.Texture, mist: boolean) {
  plate.colorSpace = THREE.SRGBColorSpace;
  const group = new THREE.Group();
  const uniforms = {
    picture: { value: plate }, noiseMap: { value: field },
    seconds: { value: 0 }, reveal: { value: 0 }, approach: { value: 0 },
    focus: { value: 0 }, key: { value: 0 }, aspect: { value: 1 },
  };
  const shader = new THREE.ShaderMaterial({
    uniforms, defines: mist ? { RAIN: 1 } : {},
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: /* glsl */ `
      varying vec2 st;
      void main() {
        st = uv;
        gl_Position = vec4(position.xy,0.,1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D picture, noiseMap;
      uniform float aspect, seconds, reveal, approach, focus, key;
      varying vec2 st;
      void main() {
        vec2 cover = min(vec2(aspect / 1.5, 1.5 / aspect), vec2(1.));
        vec2 point = vec2(.5);
        float zoom = 1.04 + .18 * approach + .17 * focus;
        #ifdef RAIN
          point = vec2(.28,.365);
        #else
          point = vec2(.62,.44);
        #endif
        vec2 uv = (st - point) * cover / zoom + point;
        uv.x += (point.x - .5) * (1. - cover.x) * .28 + .013 * key;
        uv.y += .035 * (1. - cover.x);
        float t = seconds;
        vec3 color;
        float alpha;
        #ifdef RAIN
          // Compress the wave vertically to follow the receding water plane.
          vec2 offset = (uv - point) * vec2(1.,4.7);
          float radius = length(offset);
          float water = (1. - smoothstep(.405,.442,uv.y)) * (1. - smoothstep(.3,.55,radius));
          float ripple = sin(112. * radius - t * 2.8 - approach * 5.);
          uv.y += water * ripple * .0019;
          vec2 wind = vec2(.009 * t, .002 * t);
          float vapor = texture2D(noiseMap, uv * vec2(.84,1.9) - wind).r;
          vapor *= texture2D(noiseMap, uv * vec2(1.6,3.) + wind * .55).r;
          float air = exp(-24. * pow(abs(uv.y - .5 + vapor * .12),2.));
          color = texture2D(picture, uv, 3.1 * focus).rgb;
          color += vec3(.45,.65,.6) * (air * vapor * .34 + water * (.5 + .5 * ripple) * .026);
          color = mix(color, vec3(.055,.105,.093), focus * .47);
          alpha = smoothstep(.0, .56, reveal * 1.58 - (1. - st.y) * .69 - vapor * .29);
        #else
          // Follow the fracture with a narrow traveling light. Let the edges
          // fall out of focus as the spice and wood move into the foreground.
          float ridge = st.x + (1. - st.y) * .47;
          float glint = exp(-42. * pow(abs(uv.x + .26 * uv.y - .74 - key - .1 * sin(t * .41)),2.));
          color = texture2D(picture, uv, 2.45 * focus).rgb;
          color *= (vec3(.72,.72,.84) + vec3(1.6,1.52,1.82) * glint) * (1. - .62 * focus);
          float edge = aspect > 1. ? smoothstep(.34,.62,st.x) : 1. - smoothstep(.55,.78,st.y);
          color *= mix(.085,1.,edge);
          float haze = texture2D(noiseMap, uv * vec2(.82,1.7) + vec2(.006,-.013) * t).r;
          color += vec3(.11,.081,.14) * focus * (.15 + haze) * (.15 + .85 * glint);
          alpha = smoothstep(.0,.18, reveal * 1.7 - (1.47 - ridge));
        #endif
        gl_FragColor = vec4(color,alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const scene = new THREE.Mesh(new THREE.PlaneGeometry(2,2), shader);
  scene.renderOrder = 14;
  scene.frustumCulled = false;
  group.add(scene);
  function update({ progress: p, time, detail }: Frame, aspect: number, light: number) {
    group.visible = !!plate.image && p > 10 && p < 65 && detail.mix < .8;
    if (!group.visible) return;
    uniforms.seconds.value = time;
    uniforms.aspect.value = aspect;
    uniforms.reveal.value = smooth((p - 10) / 10) * (1 - smooth((p - 57) / 8)) * (1 - smooth(detail.mix / .8));
    uniforms.approach.value = smooth((p - 13) / 20) + .05 * Math.sin(time * .21);
    uniforms.focus.value = smooth((p - 29) / 9);
    uniforms.key.value = light;
  }
  return { group, update };
}
