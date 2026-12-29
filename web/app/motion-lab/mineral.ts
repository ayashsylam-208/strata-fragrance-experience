import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { Motion } from "./motion";
import { studioLight } from "./materials";
import { geology } from "./surfaces";

const { smoothstep, lerp } = THREE.MathUtils;

export function mistLayer(field: THREE.Texture, front: boolean, local = false) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: !front && !local,
    defines: { LOCAL_MIST: Number(local) },
    uniforms: {
      field: { value: field }, time: { value: 0 }, amount: { value: 0 },
      offsetX: { value: 0 }, aspect: { value: 1 }, crown: { value: .69 },
      front: { value: front ? 1 : 0 }, orbit: { value: 0 },
      light: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUV;
      void main() {
        vUV = uv;
        gl_Position = vec4(position.xy, .99999, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUV;
      uniform sampler2D field;
      uniform float time, amount, offsetX, aspect, crown, front, orbit;
      uniform float light;
      float cloud(vec2 p) { return texture2D(field,p).r; }
      void main() {
        vec2 screen = vec2(vUV.x - .5 - offsetX, 1. - vUV.y);
        float y = screen.y - crown;
        if (front > .5 && abs(y) > .21) discard;
        vec2 p = vec2(screen.x * min(aspect,1.8), y);
        vec2 uv = p * vec2(.43, .71) + vec2(time * mix(.013, -.021, front), time * .004);
        float a = cloud(uv + vec2(front * .34, sin(time * .094) * .063));
        float b = cloud(uv * 1.6 + vec2(.21 * a, .14 * a - time * .009));
        float c = cloud(uv * 3.2 + vec2(.19 * b,.24 * a));
        float drift = (a - .5) * .26 + (b - .5) * .14 + .025 * sin(7. * p.x + time * .23);
        float dispersion = 1. - amount;
        float height = y + drift * mix(1. + dispersion, .51, front)
          - orbit * screen.x * mix(.26, .12, front);
        float density = .4 * a + .38 * b + .22 * c;
        float wisps = smoothstep(.29,.69,density);
        float under = exp(-abs(height + .064) * 7.3);
        float veil = exp(-pow(abs(height + .017) * 14., 2.));
        float edge = smoothstep(.085, .39, abs(p.x));
        float farFog = under * (.15 + .47 * wisps) + .16 * wisps * exp(-abs(height + .26) * 3.);
        farFog *= 1. - .55 * smoothstep(.1,.38,abs(p.x)) * smoothstep(.09,.24,-y);
        float nearFog = veil * (.04 + edge * .49) * (.26 + wisps);
        // The lower bank rolls past the foot after the diffuse back layer.
        float bank = smoothstep(-.29,.21, (vUV.x - .5) * orbit + .32 * (density - .5));
        float opacity = mix(farFog, nearFog, front) * amount
          * mix(1., .29 + 1.35 * bank, dispersion) * mix(1., amount, front);
        vec3 mist = mix(vec3(.47,.64,.65), vec3(.91,.97,.89), clamp(wisps + .18 - .44 * p.x, 0., 1.));
        #if LOCAL_MIST
          float wrap = height + .065 * sin(11. * p.x + b * 4. - time * .24);
          float backlight = exp(-8. * pow(abs(p.x - light * .55), 2.));
          float envelope = exp(-dot(p * vec2(2.85,3.8),p * vec2(2.85,3.8)));
          envelope *= 1. - front * smoothstep(.14,.21,abs(y));
          float stream = exp(-abs(wrap) * mix(6.,15.,front));
          opacity = envelope * (.25 + .75 * wisps) * (.6 + .4 * backlight) * amount
            * mix(.26 + .62 * stream, .49 * stream, front);
          mist = mix(vec3(.72,.83,.82),vec3(.98,1.,.98),backlight);
        #endif
        gl_FragColor = vec4(mist, opacity);
      }
    `,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = front ? 13 : 1;
  return mesh;
}

// Compress rough cleavage planes into thin ledges and erode their exposed edges.
function slate(index: number, detail: number) {
  const raw = new THREE.IcosahedronGeometry(1, detail);
  raw.deleteAttribute("uv");
  raw.deleteAttribute("normal");
  const shape = mergeVertices(raw);
  raw.dispose();
  const v = shape.getAttribute("position");
  const p = new THREE.Vector3();
  for (let i = 0; i < v.count; i++) {
    p.fromBufferAttribute(v, i);
    const { x, y, z } = p;
    const joint = Math.max(.96, 1.32 * x - .26 * z, -.97 * x + .5 * z, 1.38 * y + .24 * x,
      -1.35 * y + .35 * z, .29 * x + 1.22 * z, -1.27 * z);
    const bed = 11 * (y / joint - .16 * x + .09 * z) + index;
    const fault = Math.tanh(5 * Math.sin(bed)) * .042 + .024 * Math.sin(2.6 * bed + 5 * x);
    const chip = .043 * Math.sin(6 * x + index) * Math.cos(7 * z - 9 * y)
      + .021 * Math.cos(28 * y + 23 * z) * Math.sin(27 * x - index);
    p.multiplyScalar((1 + fault + chip) / joint);
    v.setXYZ(i, p.x + .21 * p.y, p.y * (.55 + .1 * Math.sin(index)) + .065 * Math.sin(4 * z + index), p.z * .76);
  }
  shape.computeVertexNormals();
  return shape;
}

const vertex = /* glsl */ `
  varying vec3 vN, vP, vView, vScreen;
  void main() {
    vP = position;
    vN = normalMatrix * normal;
    vec4 p = modelViewMatrix * vec4(position,1.);
    vView = -p.xyz;
    gl_Position = projectionMatrix * p;
    vScreen = gl_Position.xyw;
  }
`;

function stone(field: THREE.Texture) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: { uField: { value: field }, uKey: { value: 0 }, alpha: { value: 0 }, seed: { value: 0 } },
    vertexShader: vertex,
    fragmentShader: studioLight + geology + /* glsl */ `
      varying vec3 vN, vP, vView;
      uniform float alpha, seed;
      void main() {
        vec2 uv = vec2(.37 * vP.x + .13 * vP.z, vP.y - .16 * vP.x + .09 * vP.z) + seed;
        vec3 grain = strata(uv);
        vec3 n = normalize(vN + vec3(grain.y - .5, grain.x - .5,0.) * .37);
        vec3 eye = normalize(vView);
        float sky = clamp(dot(n,normalize(vec3(-.6 + uKey,1.,.12))),0.,1.);
        float edge = pow(1. - max(0.,dot(n,eye)), 3.);
        float wet = .17 + .26 * grain.x;
        vec3 rock = mix(vec3(.024,.043,.039), vec3(.18,.22,.155), smoothstep(.29,.78,grain.x));
        rock *= (.19 + sky * 1.27) * (.25 + grain.y * 1.6);
        rock += vec3(.44,.55,.49) * (.07 + sky) * grain.z * .36;
        vec3 r = reflect(-eye,n);
        rock += vec3(.73,.88,.92) * studio(r, wet).r * (.055 + edge * .26) * (.24 + sky);
        rock += edge * vec3(.12,.2,.18) * sky;
        gl_FragColor = vec4(rock,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function water(bottle: THREE.Texture, inverse: THREE.Matrix3) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uBottle: { value: bottle }, uInverse: { value: inverse }, alpha: { value: 0 }, uKey: { value: 0 } },
    vertexShader: vertex,
    fragmentShader: studioLight + /* glsl */ `
      varying vec3 vN, vP, vView, vScreen;
      uniform sampler2D uBottle;
      uniform mat3 uInverse;
      uniform float alpha;
      void main() {
        vec3 n = normalize(vN), e = normalize(vView);
        vec3 r = reflect(-e,n), t = refract(-e,n,1./1.333);
        float f = pow(1. - clamp(dot(e,n),0.,1.), 4.);
        vec3 coord = uInverse * vec3(vScreen.xy/vScreen.z,1.);
        vec4 glass = texture2D(uBottle,clamp(coord.xy/coord.z + t.xy * .21,.001,.999));
        float light = smoothstep(-.35,.61,-vP.y);
        vec3 water = mix(vec3(.009,.021,.022),vec3(.24,.41,.37),light);
        water = mix(water, glass.rgb * .85, glass.a * .78);
        float spec = lobe(length(vP.xy - vec2(-.37 + .32 * uKey,.59)),.19);
        float caustic = lobe(vP.y + .72 - vP.x * .27,.105) * lobe(vP.x - .21,.48);
        water *= 1. - .57 * lobe(dot(e,n) - .45,.18);
        water += vec3(.82,.94,1.) * (studio(r,.075).r * .11 + f * .71);
        water += vec3(.91,1.,.98) * (caustic * .89 + 3.1 * spec);
        float weight = clamp(.38 + .68 * (spec + f + caustic) + .37 * abs(vP.y), .0, .98);
        gl_FragColor = vec4(water,alpha * weight);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

// Wide and portrait framing, then depth, radius and tilt.
const stones = [
  [.18,.64, .092,.599, .42,.067, -.32],
  [.264,.583, .146,.519, -.26,.019, .74],
  [.687,.188, .84,.321, -.34,.047, .42],
  [.838,.603, .922,.526, .29,.045, -.63],
  [.992,.73, .989,.726, .95,.112, .31],
  [.315,.224, .155,.336, -.6,.032, -.94],
];
const beads = [
  [.344,.295, .119,.416, .02,.007], [.252,.158, .235,.302, -.26,.011],
  [.126,.538, .141,.559, .84,.009], [.327,.655, .212,.704, .76,.012],
  [.375,.574, .245,.648, .86,.011], [.66,.549, .853,.485, .76,.018],
  [.687,.576, .929,.596, .39,.007], [.878,.248, .908,.36, -.23,.009],
  [.772,.684, .811,.631, .7,.013], [.253,.686, .086,.699, .53,.007],
  [.638,.308, .742,.287, .23,.007], [.32,.609, .162,.371, .35,.006],
];

export function makeMineral(field: THREE.Texture, bottle: THREE.Texture, inverse: THREE.Matrix3, mobile: boolean) {
  const group = new THREE.Group(), drift = new THREE.Group();
  const layers = [mistLayer(field,false), mistLayer(field,true)];
  group.add(...layers, drift);
  const debris = stones.map(([, , , , depth, size], i) => {
    const mesh = new THREE.Mesh(slate(i, size > .043 ? (mobile ? 11 : 17) : 7), stone(field));
    mesh.material.uniforms.seed.value = i * .29;
    mesh.renderOrder = depth > .4 ? 10 : 4;
    drift.add(mesh);
    return mesh;
  });
  // Both ripple sources (indices 3 and 8) stay active at mobile resolution.
  const drops = beads.slice(0, mobile ? 9 : beads.length).map(() => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, mobile ? 14 : 22, 16), water(bottle, inverse));
    mesh.renderOrder = 12;
    drift.add(mesh);
    return mesh;
  });

  function update(m: Motion, key: number) {
    group.visible = m.fog > .001;
    if (!group.visible) return;
    const portrait = m.aspect <= 1;
    const { distance, scale } = m.projection;
    const t = m.time;
    const span = Math.min(1, m.aspect * 1.25);
    drift.rotation.z = -m.mineral * m.turn;
    layers.forEach((plane, i) => {
      const u = plane.material.uniforms;
      u.time.value = t;
      u.amount.value = m.fog;
      u.orbit.value = m.mineral;
      u.offsetX.value = (i ? .66 : .39) * m.mineral + .018 * (i ? 1 : -1) * m.mouseX;
      u.aspect.value = m.aspect;
      u.crown.value = m.crown + m.panY + (1 - m.zoom) * (i ? .22 : .07);
    });
    debris.forEach((mesh, i) => {
      const [x0,y0,x1,y1,depth,size,tilt] = stones[i];
      const a = smoothstep(m.rocks, (i * .17) % .32, .91 + .017 * i);
      mesh.visible = a > .002;
      if (!mesh.visible) return;
      const phase = i * 2.45 + t * (.235 + i * .027);
      const z = depth + .048 * Math.sin(phase * .73) - (1 - a) * .86;
      const k = (distance - z) * scale;
      const lift = Math.sin(Math.PI * a);
      const x = (portrait ? x1 : x0) - .5, y = portrait ? y1 : y0;
      const lag = x * m.aspect * Math.sin(m.mineral * m.turn) * a * .74;
      mesh.position.set(k * (x * m.aspect * (.46 + a * .54) + .012 * Math.cos(phase) - m.mineral * .24 * lift),
        k * (m.radius + (m.crown - y) * a + lag + .019 * Math.sin(phase) + .064 * lift - .085 * (1 - a)), z);
      mesh.rotation.set(.19 + .18 * Math.sin(phase), .3 * Math.cos(phase * .87) + .6 * (1-a), tilt + .11 * Math.sin(phase * .66));
      mesh.scale.setScalar(size * span * k * (.6 + .4 * a));
      mesh.material.uniforms.alpha.value = a * (depth < 0 ? .7 : 1);
      mesh.material.uniforms.uKey.value = key;
    });
    drops.forEach((mesh, i) => {
      const [x0,y0,x1,y1,depth,radius] = beads[i];
      const a = smoothstep(m.drops, (i * .19) % .4, .94 + .005 * i);
      mesh.visible = a > .003;
      if (!mesh.visible) return;
      const phase = t * (.39 + i * .018) + 1.97 * i;
      const z = depth - .83 * (1-a) + .031 * Math.cos(.77 * phase);
      const k = (distance - z) * scale;
      const x = ((portrait ? x1 : x0) - .5) * m.aspect;
      const y = m.crown - (portrait ? y1 : y0);
      const fall = i === 3 || i === 8;
      const cycle = i === 3 ? (t / 6.7) % 1 : (t / 8.3 + .42) % 1;
      const dx = fall ? (i === 3 ? -.34 : .45) * m.radius : x + .009 * Math.sin(phase);
      const dy = fall ? (i === 3 ? -.135 : -.206) * m.radius + .21 * (1 - cycle ** 4) : y + .027 * Math.sin(phase * .82);
      const lift = Math.sin(Math.PI * a);
      mesh.position.set(k * (dx * a - .27 * lift * m.mineral),
        k * (m.radius + lerp(.025, dy, a) + lift * (.061 + .031 * Math.cos(phase))), z);
      const size = radius * k * span * a;
      mesh.scale.set(size, size * (1.05 + .066 * Math.cos(phase) + (fall ? .28 * cycle ** 6 : 0)), size);
      mesh.material.uniforms.alpha.value = a * (fall ? smoothstep(cycle, 0, .19) * (1 - smoothstep(cycle,.96,1)) : 1);
      mesh.material.uniforms.uKey.value = key;
    });
  }
  return { group, update };
}
