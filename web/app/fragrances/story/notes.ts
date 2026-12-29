import * as THREE from "three";
import { smooth } from "../../motion-lab/motion";
import { mistLayer } from "../../motion-lab/mineral";
import { noteTiming } from "./progress";
import type { Frame, Movement } from "./script";
import type { Fragrance } from "../collection";

// Each pair shares a single texture. Screen-relative framing keeps the two
// subjects together when the camera travels past the bottle.
type Pose = [x: number, y: number, height: number, roll: number];
type Subject = {
  wide: Pose;
  tall: Pose;
  approach: [x: number, y: number, turn: number];
  leave: [x: number, y: number, turn: number];
  order: number;
};
type Arrangement = Record<Movement["notes"], [Subject] | [Subject, Subject]>;
const amber: Arrangement = {
  top: [
    { wide: [.675,.44,.60,.09], tall: [.39,.605,.35,.08],
      approach: [-.13,.53,-.57], leave: [.10,-.62,.39], order: 18.5 },
    { wide: [.814,.565,.46,-.41], tall: [.705,.687,.29,-.39],
      approach: [.22,.39,.86], leave: [-.12,-.56,-.68], order: 20.5 },
  ],
  heart: [
    { wide: [.659,.435,.58,.21], tall: [.382,.618,.351,.19],
      approach: [.20,.36,-.56], leave: [-.08,-.51,.42], order: 19.3 },
    { wide: [.815,.613,.372,-.21], tall: [.711,.684,.225,-.21],
      approach: [.19,.44,.26], leave: [.16,.49,-.31], order: 20.5 },
  ],
  base: [
    { wide: [.686,.465,.615,-.19], tall: [.435,.65,.36,-.19],
      approach: [-.14,.42,-.45], leave: [.31,-.34,.58], order: 20.5 },
    { wide: [.785,.549,.53,1.04], tall: [.595,.661,.32,1.05],
      approach: [.21,-.5,.4], leave: [-.22,.42,-.39], order: 19.3 },
  ],
};

const mist: Arrangement = {
  top: [
    { wide: [.226,.458,.47,.38], tall: [.334,.61,.279,.28],
      approach: [-.39,-.06,.39], leave: [.17,.52,-.65], order: 19 },
    { wide: [.37,.502,.59,-.14], tall: [.602,.65,.327,-.21],
      approach: [-.32,.42,-.57], leave: [.2,-.54,-.22], order: 21 },
  ],
  heart: [
    { wide: [.26,.584,.385,-.31], tall: [.349,.69,.24,-.41],
      approach: [-.19,-.53,.1], leave: [-.36,.27,-.32], order: 21 },
    { wide: [.37,.444,.586,.14], tall: [.62,.601,.34,.16],
      approach: [-.34,.42,-.43], leave: [-.27,-.42,.45], order: 19 },
  ],
  base: [
    { wide: [.305,.52,.52,-.24], tall: [.525,.65,.317,-.28],
      approach: [.09,.57,-.3], leave: [-.27,-.42,.12], order: 21 },
  ],
};

const obsidian: Arrangement = {
  top: [
    { wide: [.633,.523,.42,-.41], tall: [.336,.67,.23,-.52],
      approach: [.23,.37,-1.23], leave: [-.18,-.56,.84], order: 21 },
    { wide: [.785,.436,.547,-.36], tall: [.606,.608,.31,-.27],
      approach: [-.14,.52,.62], leave: [.36,-.27,-.48], order: 19 },
  ],
  heart: [
    { wide: [.653,.605,.367,.24], tall: [.36,.69,.22,.33],
      approach: [.27,.38,-.8], leave: [.04,-.61,.71], order: 21 },
    { wide: [.772,.447,.586,.23], tall: [.621,.606,.328,.25],
      approach: [-.2,.43,-.92], leave: [.34,.29,.26], order: 19 },
  ],
  base: [
    { wide: [.675,.496,.606,.22], tall: [.397,.63,.346,.28],
      approach: [.07,.57,-.35], leave: [-.16,-.52,.42], order: 21 },
    { wide: [.808,.537,.491,-.25], tall: [.644,.667,.278,-.18],
      approach: [-.19,.46,.91], leave: [.1,-.49,-.18], order: 19 },
  ],
};

function subject(texture: THREE.Texture, half: number, order: number, palette: Fragrance["palette"]) {
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, toneMapped: false,
    defines: { [palette.toUpperCase()]: 1 },
    uniforms: { plate: { value: texture }, halfIndex: { value: half },
      aspect: { value: 1 }, exposure: { value: 1 }, visibility: { value: 0 }, key: { value: 0 },
      travel: { value: new THREE.Vector2() } },
    vertexShader: /* glsl */ `
      uniform float aspect;
      varying vec2 vUV;
      void main() {
        vUV = uv;
        vec3 p = (modelMatrix * vec4(position,1.)).xyz;
        gl_Position = vec4(2. * p.x / aspect, 2. * p.y, 0., 1. - p.z / 1.65);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D plate;
      uniform vec2 travel;
      uniform float halfIndex, exposure, visibility, key;
      varying vec2 vUV;
      void main() {
        vec2 st = vec2((vUV.x + halfIndex) * .5, vUV.y);
        vec4 photo = texture2D(plate, st);
        #ifndef AMBER
          if (dot(travel,travel) > .000001) {
            photo = photo * .5 + .25 * (texture2D(plate, st + travel) + texture2D(plate, st - travel));
          }
        #endif
        #ifdef MIST
          vec2 margin = min(vUV,1. - vUV);
          // Keep soft edge pixels off the atlas seam.
          photo.a *= smoothstep(.0,.045,min(margin.x, margin.y));
        #endif
        if (photo.a < .01) discard;
        float distanceFromKey = vUV.x + .32 * vUV.y - .71 - key;
        float sweep = exp(-10. * distanceFromKey * distanceFromKey);
        #ifdef MIST
          photo.rgb *= exposure * (.85 + vec3(.24,.34,.33) * sweep);
        #elif defined(OBSIDIAN)
          photo.rgb *= exposure * (.68 + vec3(.76,.67,.86) * sweep * sweep);
        #else
          photo.rgb *= exposure * (.81 + vec3(.38,.33,.23) * sweep);
        #endif
        gl_FragColor = vec4(photo.rgb, visibility * photo.a);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(.75, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  return mesh;
}

export function makeNotes(palette: Fragrance["palette"], movements: Movement[], plates: THREE.Texture[], field: THREE.Texture) {
  const group = new THREE.Group();
  const compositions = { amber, mist, obsidian }[palette];
  const subjects = movements.flatMap((m, i) => compositions[m.notes].map((pose, half) => {
    const mesh = subject(plates[i], half, pose.order, palette);
    group.add(mesh);
    const air = m.atmosphericFinish ? [mistLayer(field, false, true), mistLayer(field, true, true)] : [];
    air.forEach((layer, j) => {
      layer.renderOrder = pose.order + (j ? 1 : -1);
      group.add(layer);
    });
    const lag = half * .57;
    return { mesh, air, pose, still: m.still, enter: m.at - noteTiming.exitLead + lag,
      exit: (movements[i + 1]?.at ?? m.still + 4) - 2.05 + lag, phase: i * 2.7 + half * 1.62 };
  }));
  function update({ progress, portrait, time, detail }: Frame, aspect: number, light: number) {
    const presence = 1 - smooth(detail.mix / .55);
    for (const { mesh, air, pose, enter, exit, still, phase } of subjects) {
      mesh.visible = !!mesh.material.uniforms.plate.value.image && presence > 0 && progress > enter && progress < exit + 3.2;
      for (const layer of air) layer.visible = mesh.visible;
      if (!mesh.visible) continue;
      const [x,y,size,roll] = portrait ? pose.tall : pose.wide;
      const [ax,ay,ar] = pose.approach;
      const [bx,by,br] = pose.leave;
      const advance = smooth((progress - enter) / 3.85);
      const incoming = palette === "obsidian" ? (1 - advance) ** 2 : 1 - advance;
      const outgoing = smooth((progress - exit) / 3.2);
      const local = (progress - still) / 4;
      const drift = time * (.29 + .025 * phase) + phase;
      const near = pose.order > 20;
      const z = -.51 * incoming + (near ? .41 : -.48) * outgoing + local * (near ? .105 : .05);
      const height = size * Math.min(1, aspect / (portrait ? .467 : 1.48));
      mesh.position.set(
        aspect * (x - .5 + ax * incoming + bx * outgoing) + .008 * Math.cos(drift),
        .5 - y - ay * incoming - by * outgoing + .019 * local + .01 * Math.sin(drift), z);
      mesh.rotation.set(.05 * Math.cos(drift), .12 * local + .33 * incoming,
        roll + ar * incoming + br * outgoing + .033 * Math.sin(drift) - ar * .12 * local);
      mesh.scale.setScalar(height);
      const u = mesh.material.uniforms;
      if (palette !== "amber") {
        const blur = .019 * (incoming * (1 - incoming) + outgoing * (1 - outgoing));
        u.travel.value.set((ax - bx) * blur, (by - ay) * blur);
        if (palette === "mist") mesh.position.x += .025 * Math.sin(drift + local * 1.3);
        else mesh.rotation.z += .09 * Math.sin(advance * Math.PI) * (near ? 1 : -1);
      }
      u.aspect.value = aspect;
      u.key.value = light + local * .33;
      u.exposure.value = (near ? 1.09 : .92) - .36 * incoming - .25 * outgoing;
      u.visibility.value = presence * smooth((progress - enter) / 1.8) * (1 - smooth((progress - exit - .66) / 2.54));
      // The diffuse bank follows the cedar. The closer wisp drifts across its lower grain.
      air.forEach((layer, j) => {
        const fog = layer.material.uniforms;
        fog.aspect.value = aspect;
        fog.light.value = light;
        fog.time.value = time + local * 2.4;
        fog.amount.value = u.visibility.value * smooth((progress - enter - .6 * j) / 3.1);
        fog.offsetX.value = mesh.position.x / aspect + .047 * Math.sin(drift + j);
        fog.crown.value = .5 - mesh.position.y + (j ? .09 : -.02);
      });
    }
  }
  return { group, update };
}
