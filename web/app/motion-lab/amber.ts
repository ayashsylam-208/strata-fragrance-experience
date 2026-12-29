import * as THREE from "three";
import { mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import type { Motion } from "./motion";
import { resin, studioLight } from "./materials";

// Clip the rough against fracture planes, then scoop curved chips out of the faces.
export function fracture(seed: number, detail: number) {
  const raw = new THREE.IcosahedronGeometry(1, detail);
  raw.deleteAttribute("uv");
  raw.deleteAttribute("normal");
  const rock = mergeVertices(raw);
  raw.dispose();
  const points = rock.getAttribute("position");
  const planes = Array.from({ length: 14 }, (_, i) => {
    const axis = new THREE.Vector3().setFromSphericalCoords(
      1, Math.acos(1 - (i + .5) / 7), i * 2.4 + seed * Math.cos(i));
    return axis.multiplyScalar(1.33 + .29 * Math.sin(seed + i * 7.3));
  });
  const p = new THREE.Vector3();
  for (let i = 0; i < points.count; i++) {
    p.fromBufferAttribute(points, i);
    let d = 1;
    for (const plane of planes) d = Math.max(d, p.dot(plane));
    p.divideScalar(d);
    const { x, y, z } = p;
    const scar = Math.sin(9 * x - 5 * y + seed) * Math.sin(6 * z + 4 * y);
    const chips = Math.sin(28 * y + 6 * scar) * Math.cos(24 * x - 23 * z);
    const cut = Math.max(0, .57 - Math.hypot(x - .42, y + .24, z - .84));
    p.multiplyScalar(1 - cut * .63 + .067 * scar + .022 * chips);
    points.setXYZ(i, p.x + .24 * p.y, p.y * (.69 - .24 * p.x), p.z * .68);
  }
  rock.computeVertexNormals();
  return rock;
}

function amberMaterial(field: THREE.Texture, bottle: THREE.Texture, inverse: THREE.Matrix3, liquid: boolean) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {
      uField: { value: field }, uTime: { value: 0 }, uKey: { value: 0 },
      uIOR: { value: liquid ? 1.415 : resin.ior }, uAbsorption: { value: resin.absorption },
      uAlpha: { value: 1 }, uLiquid: { value: liquid ? 1 : 0 },
      uBottle: { value: bottle }, uInverse: { value: inverse },
    },
    vertexShader: /* glsl */ `
      varying vec3 vEye, vNormal, vLocal, vScreen;
      varying vec2 vFlow;
      void main() {
        vec4 p = modelViewMatrix * vec4(position,1.);
        vEye = -p.xyz;
        vNormal = normalMatrix * normal;
        vLocal = position;
        gl_Position = projectionMatrix * p;
        vScreen = gl_Position.xyw;
        vFlow = uv;
      }
    `,
    fragmentShader: studioLight + /* glsl */ `
      varying vec3 vEye, vNormal, vLocal, vScreen;
      varying vec2 vFlow;
      uniform sampler2D uBottle;
      uniform mat3 uInverse;
      uniform float uAlpha, uIOR, uTime, uLiquid;
      uniform vec3 uAbsorption;
      void main() {
        vec3 V = normalize(vEye);
        vec2 uv = vLocal.xy * mix(.42, 2., uLiquid) + vLocal.z * vec2(.15,.43);
        uv.x -= uTime * .033 * uLiquid;
        vec4 n = texture2D(uField, uv);
        float flaw = texture2D(uField, uv * 2.4 + n.r * .15).r;
        float roughness = mix(.085 + .17 * flaw, .092, uLiquid);
        vec3 N = normalize(vNormal);
        N = normalize(N + vec3(n.ba - .5, 0.) * mix(.081, .013, uLiquid));
        float c = clamp(dot(N,V), 0., 1.);
        vec3 T = refract(-V,N,1. / uIOR);
        vec3 R = reflect(-V,N);
        float f0 = pow((uIOR-1.) / (uIOR+1.), 2.);
        float F = f0 + (1.-f0) * pow(1.-c, 5.);
        // Integrate the narrow reflection across a pixel at grazing angles.
        float w = .032 + fwidth(R.y) * .65;
        float v = .024 + fwidth(R.z) * .65;
        float streak = .032 / w * lobe(R.y + .68 - uKey * .51, w) + .024 / v * lobe(R.z + .45, v);
        float lens = lobe(T.y - .21 + uKey * .4, .14) + lobe(R.z - .53, .25);
        vec3 light;
        float alpha = .96;
        if (uLiquid > .5) {
          // Optical thickness follows the moving shoulders and necks of the pour.
          float depth = vFlow.y * (.42 + .58 * c);
          vec3 beer = exp(-uAbsorption * (.20 + 1.12 * depth));
          vec2 screen = vScreen.xy / vScreen.z;
          vec3 q = uInverse * vec3(screen, 1.);
          vec2 uvGlass = q.xy / q.z + (T.xy + V.xy) * (.025 + .073 * depth);
          vec4 glass = texture2D(uBottle, clamp(uvGlass, .001, .999));
          float window = lobe(T.x - .54 * T.y - uKey * .68 + .18, .34);
          float focus = lobe(T.x + .46 * T.y + .31 - .32 * uKey, .055 + fwidth(T.x));
          float bounce = .4 + .56 * window + .25 * lens + .65 * focus;
          vec3 transmitted = mix(vec3(1.,.76,.39) * bounce, glass.rgb * 1.23, glass.a);
          vec3 reflection = studio(R,roughness);
          float gloss = lobe(R.x + .45 * R.y - uKey, .48);
          light = beer * transmitted * (1. - .68 * F)
            + reflection * (.032 + .13 * F)
            + vec3(1.,.87,.63) * (.12 * F + streak * (.17 + .48 * gloss));
          alpha = vFlow.x * clamp(.38 + .47 * depth + .4 * F + .21 * gloss * streak, .38, .94);
        } else {
          float inside = texture2D(uField, uv * 1.8 + T.xy * .43).r;
          float cracks = lobe(inside - .46, .017) * n.r;
          vec3 beer = exp(-uAbsorption * (.51 + c * 1.94) * (.41 + flaw * 1.3));
          float caustic = lobe(T.x - .10 - uKey, .22) * lobe(T.y + .5, .25);
          float detail = inside * inside * 3. + cracks + n.g * 1.6;
          vec3 through = beer * detail * (.15 + .85 * (1. - c) + 2.4 * caustic);
          vec3 secondary = studio(normalize(T + N * .15), .21) * beer;
          light = mix(through, studio(R, roughness) * 1.35, F) + secondary * .27
            + lobe(R.y + .5, .055) * beer * .52 + lens * beer * vec3(1., .57, .15) * .18
            + vec3(1.,.79,.44) * (.004 + .06 * pow(1. - c, 5.) + streak * .37);
        }
        gl_FragColor = vec4(light, uAlpha * alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

// The pour travels up the far side, banks around the right shoulder and
// falls across the thick glass foot. Coordinates are relative to the bottle.
const pour = [
  // lateral, elevation, depth from the tangent plane, radius
  [-2.4, .49, -.48, .001], [-1.47, .24, -.25, .040],
  [-1.02, -.026, -.37, .015], [-.78, .001, -.48, .031],
  [-.57, .146, -.57, .019], [-.39, .404, -.48, .012],
  [-.08, .535, -.36, .019], [.206, .60, -.28, .021],
  [.364, .54, -.15, .011], [.487, .375, .02, .022],
  [.53, .234, .22, .034], [.439, .147, .38, .016],
  [.275, .105, .51, .011], [.066, .079, .58, .009],
  [-.13, .067, .56, .014], [-.317, .025, .49, .018],
  [-.425, -.069, .37, .024], [-.49, -.275, -.105, .017],
];

function streamGeometry(segments: number) {
  const geometry = new THREE.BufferGeometry();
  const steps = 18;
  const position = new THREE.BufferAttribute(new Float32Array((segments + 1) * steps * 3), 3);
  geometry.setAttribute("position", position.setUsage(THREE.DynamicDrawUsage));
  const fill = new THREE.BufferAttribute(new Float32Array((segments + 1) * steps * 2), 2);
  geometry.setAttribute("uv", fill.setUsage(THREE.DynamicDrawUsage));
  const indices = [];
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < steps; j++) {
      const a = i * steps + j, b = i * steps + (j + 1) % steps;
      indices.push(a,b,a + steps, b,b + steps,a + steps);
    }
  }
  geometry.setIndex(indices);
  const knots = pour.map(() => new THREE.Vector3());
  const path = new THREE.CatmullRomCurve3(knots, false, "catmullrom", .46);
  const centers = Array.from({ length: segments + 1 }, () => new THREE.Vector3());
  const tangent = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3();
  const point = new THREE.Vector3();
  const contact = new THREE.Vector3();
  const { smoothstep, lerp } = THREE.MathUtils;

  function flow(m: Motion) {
    const t = m.time;
    const { distance, tangent: originZ, scale } = m.projection;
    const narrow = Math.min(1, m.aspect / (1.35 * m.bottle));
    const retreat = 1 - m.stream;
    // Contract the far arm as a unit so the thinning tip cannot double back.
    const reach = smoothstep(m.stream, .08, .99);
    const bank = Math.sin(m.stream * Math.PI) * m.amber;
    pour.forEach(([x, y, depth], i) => {
      const near = smoothstep(i, 9, 12);
      const start = i < 6 ? .24 * (6 - i) / 6 : .28 * (i - 6) / 11;
      const open = smoothstep(m.stream, start, 1);
      const current = t * .46 - .76 * i;
      const bend = .034 * Math.sin(current * .69) + .011 * Math.cos(current * 1.4 - .19 * t);
      const swell = .021 * Math.cos(current - .64) + .008 * Math.sin(current * 1.62 - 1.24)
        - .013 * Math.sin(current * .5) ** 2;
      const z = originZ + depth + bend - (.39 + .47 * near) * (1 - open);
      const k = (distance - z) * scale;
      const lateral = x * (x > 0 ? narrow : 1) + bend * (x > 0 ? .55 : 1);
      const eddy = Math.sin(i * .71 - .46 * t + 1.8 * bend);
      // The free end lags the shoulder's turn, keeping the pour low as it uncoils.
      const lag = Math.sin(m.amber * m.turn) * Math.max(0, -x - .5) * reach;
      const elevation = y + (swell + .012 * eddy) * (1 - .68 * near) - lag;
      knots[i].set(
        k * m.bottle * (lateral * (i < 6 ? reach : open) - bank * (.54 + .25 * Math.cos(i * .66))),
        k * (m.radius + m.bottle * lerp(.47 - near * .41, elevation, open)), z);
    });
    contact.setScalar(0);
    for (let i = 0; i <= segments; i++) {
      const center = path.getPoint(i / segments, centers[i]);
      if (i > segments * .84 && center.length() < m.radius && centers[i - 1].length() >= m.radius) {
        const previous = centers[i - 1];
        const fraction = (previous.length() - m.radius) / (previous.length() - center.length());
        contact.lerpVectors(previous, center, fraction).normalize();
      }
    }

    // Transport the cross-section with the curve instead of extruding on a fixed axis.
    up.set(0, 1, 0);
    for (let i = 0; i <= segments; i++) {
      const s = i / segments;
      const u = s * (pour.length - 1);
      const k = Math.min(Math.floor(u), pour.length - 2);
      const radius = lerp(pour[k][3], pour[k + 1][3], smoothstep(u - k, 0, 1));
      const meniscus = u < 1 ? .022 * Math.sqrt(1 - (1 - u) ** 8) * (1 - u) ** 2 : 0;
      tangent.subVectors(centers[Math.min(i + 1, segments)], centers[Math.max(0, i - 1)]).normalize();
      side.crossVectors(tangent, up).normalize();
      up.crossVectors(side, tangent);
      const advect = s - t * .027 + .011 * Math.sin(12 * s - .32 * t) + .056 * retreat;
      const pulse = .19 * Math.sin(29 * advect) + .09 * Math.cos(49 * advect + .16 * t);
      const bulge = .45 * Math.exp(-((Math.sin(11 * advect + .35 * Math.sin(4 * s - t * .29)) / .39) ** 2));
      // The leading meniscus reaches the foreground last and drains away first.
      const travel = u < 6 ? (6 - u) / 6 : (u - 6) / 11;
      const lead = (u < 6 ? .46 : .7) * travel;
      const wet = smoothstep(m.stream, .055 + lead, .29 + lead);
      // Widen into a shallow sheet on the bend and draw back to a rounded
      // thread at each neck. Reciprocal axes preserve cross-sectional area.
      const roll = 8 * s + .63 * Math.sin(16 * s - t * .38);
      // The bank runs toward the lens. Keep its curved inner edge from folding over itself.
      const bankTension = Math.exp(-((u - 10) ** 2));
      const spread = 1 + (.72 - .54 * bankTension) * smoothstep(radius, .009, .032) * (.74 + .26 * Math.cos(roll));
      const volume = (radius + meniscus) * (1 + pulse + bulge * (1 - .6 * bankTension)) * (1 - retreat * .55);
      const width = m.bottle * volume * (distance - centers[i].z) * scale
        * (.009 + .991 * Math.sqrt(wet)) * (1 + .28 * Math.sin(wet * Math.PI));
      const thickness = Math.min(1.23, volume / (.029 * Math.sqrt(spread)));
      for (let j = 0; j < steps; j++) {
        const a = Math.PI * 2 * j / steps;
        const r = width * (1 + .064 * Math.cos(3 * a + roll) + .055 * Math.sin(2 * a - 2 * roll));
        point.copy(centers[i]).addScaledVector(up, r * spread * Math.cos(a))
          .addScaledVector(side, r * .88 / spread * Math.sin(a));
        position.setXYZ(i * steps + j, point.x, point.y, point.z);
        fill.setXY(i * steps + j, wet, thickness);
      }
    }
    position.needsUpdate = true;
    fill.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  return { geometry, flow, contact };
}

// Resting position (wide / portrait), depth, size, roll, drift rate and release delay.
const placements = [
  [.169, .6, .128, .398, .47, .035, -.47, .263, .07],
  [.226, .549, .186, .445, .02, .010, -.81, -.412, .22],
  [.315, .212, .195, .298, -.56, .017, -1.3, .177, .03],
  [.694, .213, .814, .323, .18, .032, -.84, -.318, .14],
  [.746, .158, .894, .279, -.24, .008, .29, .536, .28],
  [.813, .589, .892, .716, -.17, .014, .92, .361, .11],
  [.953, .674, .981, .763, .93, .054, .29, -.206, .19],
  [.286, .183, .133, .284, -.7, .006, .79, -.473, .32],
];

export function makeAmber(field: THREE.Texture, bottle: THREE.Texture, inverse: THREE.Matrix3, mobile: boolean) {
  const elements = new THREE.Group();
  const fragments = placements.map(([, , , , z, width], i) => {
    const shape = fracture(23 + i * 5, width > .023 ? (mobile ? 11 : 17) : 7);
    const shard = new THREE.Mesh(shape, amberMaterial(field, bottle, inverse, false));
    shard.renderOrder = z > .4 ? 11 : 5 + z;
    elements.add(shard);
    return shard;
  });
  const { geometry, flow, contact } = streamGeometry(mobile ? 116 : 186);
  const fluid = new THREE.Mesh(geometry, amberMaterial(field, bottle, inverse, true));
  fluid.frustumCulled = false;
  fluid.renderOrder = 10;
  elements.add(fluid);

  function update(m: Motion, key: number) {
    elements.visible = m.stream > .001 || m.shards > .001;
    if (!elements.visible) return;
    elements.rotation.z = -m.amber * m.turn;
    const { distance, scale } = m.projection;
    const t = m.time;
    fragments.forEach((shard, i) => {
      const [x0, y0, x1, y1, depth, width, angle, rate, delay] = placements[i];
      const portrait = m.aspect <= 1;
      const x = portrait ? x1 : x0, y = portrait ? y1 : y0;
      const a = THREE.MathUtils.smoothstep(m.shards, delay, .86 + delay * .43);
      shard.visible = a > .002;
      if (!shard.visible) return;
      const phase = rate * t + i * 2.4;
      const curl = Math.sin(a * Math.PI);
      const z = depth - (1 - a) * (1.25 + .5 * depth) + .059 * Math.sin(phase * .73);
      const k = (distance - z) * scale;
      const dx = .011 * Math.sin(phase) + .005 * Math.cos(phase * 1.37);
      const dy = .013 * Math.cos(phase * 1.19) + .006 * Math.sin(phase * .59);
      const lift = (x - .5) * m.aspect * Math.sin(m.amber * m.turn) * a * .82;
      shard.position.set(
        ((x - .5 + dx) * m.aspect * a + curl * m.bottle * (.21 * Math.sin(i * 3.7) - .59 * m.amber)) * k,
        (m.radius + THREE.MathUtils.lerp(m.bottle * .41, m.crown - y + dy, a)
          + lift + .12 * Math.cos(i * 1.7) * curl) * k, z);
      shard.scale.setScalar(width * k * Math.min(m.aspect, 1.62) * (.24 + .76 * a)
        * (portrait ? 1.39 : 1) * (1 + depth * .20 + .055 * Math.sin(phase * .73)));
      shard.rotation.set(.34 * Math.cos(phase * .77) + (1 - a) * (1.2 + rate),
        i * .38 + .47 * Math.sin(phase) + m.amber * (1.8 + rate),
        angle + .22 * Math.sin(phase * .61) + rate * curl);
      const { uniforms } = shard.material;
      uniforms.uAlpha.value = a * THREE.MathUtils.lerp(.31, .99, THREE.MathUtils.smoothstep(z, -.65, .35));
      uniforms.uKey.value = key;
    });
    fluid.visible = m.stream > .06;
    if (fluid.visible) {
      flow(m);
      contact.applyQuaternion(elements.quaternion);
      const { uniforms } = fluid.material;
      uniforms.uTime.value = t;
      uniforms.uAlpha.value = THREE.MathUtils.smoothstep(m.stream, .06, .94);
      uniforms.uKey.value = key;
    }
  }
  return { group: elements, update, contact };
}
