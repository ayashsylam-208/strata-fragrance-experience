import * as THREE from "three";
import type { Motion } from "./motion";
import { studioLight } from "./materials";
import { geology } from "./surfaces";

const { smoothstep, lerp } = THREE.MathUtils;

// Each fracture face keeps its own normals at the ridges. Uneven shoulders,
// scalloped cuts and a sloping termination break up the silhouette.
function flake(seed: number, mobile: boolean) {
  const shape = new THREE.BufferGeometry();
  const vertices: number[] = [], indices: number[] = [];
  const length = mobile ? 16 : 28, across = mobile ? 3 : 5;
  const perimeter = [[1,.14],[.42,.64],[-.56,.49],[-.99,.1],[-.61,-.36],[.16,-.51],[.9,-.24]];
  const twist = .25 * Math.sin(seed * 4.7);
  const blade = .26 + .44 * Math.abs(Math.sin(seed * 13.42));
  for (let side = 0; side < perimeter.length; side++) {
    const [x0,z0] = perimeter[side], [x1,z1] = perimeter[(side + 1) % perimeter.length];
    const start = vertices.length / 3;
    for (let row = 0; row <= length; row++) {
      const t = row / length;
      const fault = .038 * Math.sin(t * 37 + seed) + .019 * Math.cos(t * 69 - seed);
      const width = (.68 + .24 * Math.sin(4.3 * t + seed) + fault)
        * (.4 + .6 * smoothstep(t,0,.24)) * (1 - Math.max(0,(t-blade)/(1-blade)));
      const angle = twist * t + .13 * Math.sin(4.8 * t);
      for (let column = 0; column <= across; column++) {
        const s = column / across;
        const x = lerp(x0,x1,s), z = lerp(z0,z1,s);
        const shell = Math.sin(s * Math.PI) * (.046 * Math.sin(t * 9 + seed) - .038);
        const u = x * width, v = (z + shell) * width;
        const dx = .21 * (Math.cos(3.4 * t + seed) - Math.cos(seed));
        vertices.push(u * Math.cos(angle) - v * Math.sin(angle) + dx,
          t + x * width * (.16 * t - .034),
          v * Math.cos(angle) + u * Math.sin(angle) + .25 * Math.sin(t * 4));
        if (row && column) {
          const d = start + row * (across + 1) + column;
          const a = d - across - 2;
          indices.push(a,d-1,d, a,d,a+1);
        }
      }
    }
  }
  shape.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

function volcanicGlass(field: THREE.Texture, cracks: THREE.Texture, seed: number) {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uField: { value: field }, uCracks: { value: cracks }, uKey: { value: 0 },
      alpha: { value: 0 }, seed: { value: seed }, glint: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vView, vN, vP;
      void main() {
        vec4 p = modelViewMatrix * vec4(position,1.);
        vView = -p.xyz;
        vN = normalMatrix * normal;
        vP = position;
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: studioLight + geology + /* glsl */ `
      varying vec3 vView, vN, vP;
      uniform float alpha, glint, seed;
      void main() {
        vec3 V = normalize(vView);
        vec2 uv = vec2(vP.x * .094 + vP.z * .065, vP.y * .38) + vec2(seed * .21,.48);
        vec3 split = fissure(uv, uKey);
        vec4 grain = texture2D(uField,uv * 2.4);
        float arc = length(vec2(vP.x * .65 + .44, 2.7 * vP.y - seed * .37));
        float waves = sin(arc * 31. + 2. * grain.r);
        vec3 n = normalize(vN + vec3(grain.ba - .5,0.) * .026 + vec3(.015,.008,0.) * (waves + split.y * 3.));
        vec3 r = reflect(-V,n);
        float edge = pow(1. - clamp(dot(V,n),0.,1.), 3.);
        float sweep = uKey + glint;
        float window = lobe(r.x + .21 * r.y + sweep - .25, .23);
        float razor = lobe(r.x + .21 * r.y + sweep - .46, .025);
        float ridge = smoothstep(.34,.74,abs(vP.x)) * (.56 + .4 * grain.r);
        vec3 surface = vec3(.006,.005,.009) * (.51 + grain.r);
        surface += vec3(.044,.041,.046) * (.5 + .5 * r.y) * (.29 + .09 * waves);
        surface += glassEdge(r, sweep) * (.145 + .45 * edge);
        surface += vec3(.87,.86,.92) * (window * .067 + razor * .39);
        surface += vec3(.55,.41,.81) * lobe(r.y + .62 + sweep * .39, .14) * .115;
        surface += vec3(.85,.82,.92) * (edge * .48 + ridge * .032) * (.46 + window);
        surface *= 1. - split.x * .78;
        surface += vec3(.56,.51,.73) * max(0.,split.y) * (.08 + .36 * window);
        gl_FragColor = vec4(surface,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

// Root, tip and half-width in bottle heights. The back ranks open before the
// short forward-facing splinters, rotating out of the same low cluster.
const ranks = [
  [-.175,-.404,.597,.101,-.24,.07], [.17,.451,.77,.081,-.26,0],
  [-.23,-.593,.26,.099,-.14,.09], [.19,.543,.279,.122,-.12,.16],
  [-.24,-.718,.125,.097,.04,.24], [.24,.683,.233,.061,.03,.18],
  [-.21,-.447,.269,.058,.15,.29], [.25,.486,.402,.067,.12,.21],
  [-.251,-.537,.148,.053,.32,.38], [.198,.421,.083,.073,.34,.31],
];
const splinters = [
  [.315,.182,.128,.339, .12,.075,-.59],
  [.246,.212,.211,.287, -.32,.039,.69],
  [.708,.239,.831,.334, .21,.083,.9],
  [.84,.168,.927,.401, -.45,.032,-.21],
  [.145,.65,.039,.452, .43,.093,-1.27],
  [.882,.616,.936,.566, .55,.071,.66],
];

export function makeObsidian(field: THREE.Texture, cracks: THREE.Texture, mobile: boolean) {
  const group = new THREE.Group();
  const pieces = Array.from({ length: ranks.length + splinters.length }, (_, i) => {
    const mesh = new THREE.Mesh(flake(i + 1, mobile), volcanicGlass(field,cracks,i + 1));
    mesh.renderOrder = 10;
    group.add(mesh);
    return mesh;
  });
  function update(m: Motion, key: number) {
    group.visible = m.bloom > .002;
    if (!group.visible) return;
    group.rotation.z = -m.obsidian * m.turn;
    const { distance, tangent, scale } = m.projection;
    const t = m.time, portrait = m.aspect <= 1;
    const span = Math.min(1, m.aspect / m.bottle * (portrait ? .49 : .38));
    // Keep the high tips inside the gap between the two landscape title halves.
    const highSpan = portrait ? Math.min(1, span * 1.52) : lerp(.62, 1, smoothstep(m.aspect, 1.15, 1.6));
    pieces.forEach((mesh, i) => {
      const phase = i * 2.19 + t * (.16 + (i * .0357) % .21);
      const { uniforms } = mesh.material;
      uniforms.uKey.value = key;
      uniforms.glint.value = .13 * Math.sin(phase * .81) + .044 * Math.cos(t * .49 + i);
      if (i < ranks.length) {
        const [root,tip,height,width,depth,delay] = ranks[i];
        // The side nearest the crown opens first and catches the advancing rim.
        const lead = -Math.sign(root) * m.obsidian * Math.sin(Math.PI * m.bloom);
        const a = smoothstep(m.bloom + .54 * lead, delay, .82 + .44 * delay);
        mesh.visible = a > .002;
        if (!mesh.visible) return;
        const z = tangent + depth * m.bottle * 1.6 - .34 * (1 - a);
        const k = (distance - z) * scale;
        uniforms.glint.value += .38 * lead;
        const arc = Math.abs(root * m.bottle) ** 2 / (2 * m.radius);
        const dx = (tip - root) * (height < .5 ? span : highSpan);
        const rise = height + arc / m.bottle;
        const open = Math.atan2(dx, rise);
        const length = Math.hypot(dx, rise);
        mesh.position.set(root * (.46 + .54 * a) * m.bottle * k, (m.radius - arc - .032 * m.bottle) * k,z);
        mesh.rotation.set(.07 * Math.cos(phase) + (1 - a) * .52,
          .26 * Math.sin(i * 3.87) + .17 * Math.cos(phase * .92) + m.obsidian * 1.6,
          -open * (.18 + .82 * a) + .024 * Math.sin(phase) + m.obsidian * .47 * (1 - a));
        mesh.scale.set(width * Math.sqrt(span * a), length * a, width * .83 * a).multiplyScalar(k * m.bottle);
        uniforms.alpha.value = smoothstep(a,0,.35);
      } else {
        const [x0,y0,x1,y1,depth,size,angle] = splinters[i - ranks.length];
        const a = smoothstep(m.bloom, .26 + (i * .17) % .35, 1);
        mesh.visible = a > .003;
        if (!mesh.visible) return;
        const z = depth + .049 * Math.cos(phase) - .72 * (1 - a);
        const k = (distance - z) * scale;
        const x = (portrait ? x1 : x0) - .5, y = portrait ? y1 : y0;
        const lift = x * m.aspect * Math.sin(m.obsidian * m.turn) * a * .88;
        mesh.position.set(k * (lerp(Math.sign(x) * m.bottle * .17, x * m.aspect, a) + .009 * Math.cos(phase)),
          k * (m.radius + lerp(.067, m.crown - y, a) + lift + .016 * Math.sin(phase)), z);
        const extent = size * k * a * (portrait ? .55 : 1);
        mesh.scale.set(extent * .42,extent,extent * .37);
        mesh.rotation.set(.4 * Math.cos(phase), .69 * Math.sin(phase * .74) - m.obsidian * 2,
          angle + .27 * Math.sin(phase * .93) + .86 * (1 - a));
        uniforms.alpha.value = a * (depth < 0 ? .62 : .98);
      }
    });
  }
  return { group, update };
}
