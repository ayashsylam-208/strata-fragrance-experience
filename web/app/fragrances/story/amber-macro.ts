import * as THREE from "three";
import { fracture } from "../../motion-lab/amber";
import { resin, studioLight } from "../../motion-lab/materials";
import { smooth } from "../../motion-lab/motion";
import type { Frame } from "./script";

// A close-focus lens in the same scene. Framing is independent of the bottle's
// off-axis pivot, so a foreground inclusion can travel all the way past it.
const vertex = /* glsl */ `
  uniform float aspect, clockTime, travel, stream, heart, trail, layerDepth;
  varying vec3 vLocal, vNormalView, vEye;
  const float tau = 6.2831853;
  vec3 center(float t) {
    float wave = clockTime * .32 + travel * 3.;
    float bend = sin(t * 7.4 - .38 * wave) * (.21 - .055 * trail) + .025 * cos(t * 14. + wave);
    return vec3(.32 - .57 * t + bend, .92 - t * 1.84,
      .23 * sin(t * 6.2 + wave * .42) + .065 * cos(11. * t - wave * .5));
  }
  vec3 surface(float t, float angle) {
    vec3 along = normalize(center(t + .001) - center(t - .001));
    vec3 side = normalize(cross(along, vec3(0.,0.,1.)));
    vec3 up = cross(side, along);
    float pulse = t * 14. - clockTime * .56 - travel * 8.;
    float twist = sin(t * 9. - travel * 4. + .28 * clockTime) * 1.3;
    float w = .075 + .037 * sin(pulse) + .023 * cos(t * 24. - travel * 7. + twist);
    w += .03 * heart + .08 * trail;
    w *= 1. + (.15 + .14 * trail) * cos(3. * angle + twist) + .08 * sin(2. * angle - pulse);
    return center(t) + w * (side * cos(angle + twist) * 1.24 + up * sin(angle + twist) * .7);
  }
  void main() {
    vec3 p = position, n = normal;
    if (stream > .5) {
      float t = uv.y, a = uv.x * tau;
      p = surface(t,a);
      vec3 along = surface(t + .0007,a) - surface(t - .0007,a);
      vec3 across = surface(t,a + .004) - surface(t,a - .004);
      n = normalize(cross(along,across));
    }
    vLocal = p;
    vNormalView = transpose(inverse(mat3(modelMatrix))) * n;
    vec3 world = (modelMatrix * vec4(p,1.)).xyz;
    // Keep the near face inside this lens as the resin fills the frame.
    world.z = 1.12 * tanh(world.z / 1.12);
    vEye = vec3(0.,0.,1.65) - world;
    float w = vEye.z / 1.65;
    gl_Position = vec4(2. * world.x / aspect, 2. * world.y, (layerDepth - .031 * world.z) * w, w);
  }
`;

const fragment = studioLight + /* glsl */ `
  uniform float alpha, ior, fluid, clockTime, heart, trail;
  uniform vec3 absorption;
  varying vec3 vLocal, vNormalView, vEye;
  void main() {
    vec3 V = normalize(vEye);
    vec3 N = normalize(vNormalView);
    vec2 uv = vLocal.xy * .41 + vLocal.z * vec2(.25,.34);
    vec4 grain = texture2D(uField,uv * 2.4);
    N = normalize(N + vec3(grain.ba - .5,0.) * mix(.052,.002,fluid));
    float cosine = clamp(dot(V,N), 0., 1.);
    vec3 T = refract(-V,N,1. / ior);
    vec3 R = reflect(-V,N);
    float fresnel = .047 + .953 * pow(1. - cosine, 5.);
    float optical = mix(.46, 2.12, cosine);
    vec3 tint = mix(absorption, vec3(.32,.68,1.52), trail);
    vec3 transmitted = exp(-tint * optical * (1. + .36 * heart));
    float focus = .63 * T.y + T.x + .21 * T.z - uKey;
    float caustic = lobe(focus,.092) + .53 * lobe(focus + .086,.018);
    vec3 body = transmitted * (.19 + 3.2 * caustic + 1.62 * (1. - cosine));
    if (fluid < .5) {
      // Sample curling inclusions at successively deeper refracted positions.
      vec3 sediment = vec3(0.);
      for (int i = 0; i < 4; ++i) {
        float s = float(i) * .23 + .09;
        vec2 q = uv + s * (T.xy * .52 + .16 * T.z) + vec2(.32 * s, -.21 * s);
        q += .019 * s * vec2(sin(clockTime * .23), cos(clockTime * .34));
        float warp = texture2D(uField, q * 1.73).r;
        vec4 band = texture2D(uField, vec2(q.x, q.y * 1.94) + vec2(.03,.13) * warp);
        float line = lobe(band.r - .48,.016) + .6 * lobe(band.r - .53,.007);
        vec3 amber = exp(-absorption * (.58 + s * 2.6));
        float lens = lobe(T.x - .24 + s * .55 - uKey, .34);
        sediment += amber * (line * .58 + band.g * 2.4 + warp * warp * .48)
          * (.08 + lens * 1.85) * (.44 + grain.r);
      }
      body = (body * (.34 + .45 * grain.r) + sediment * .63) * vec3(1.,.78,.27);
      body += transmitted * lobe(T.x - .23 - uKey, .16) * (.22 + .96 * grain.r);
    } else {
      float streak = lobe(T.y + uKey * .51 - .21,.11) + lobe(R.z - .53,.16);
      body += transmitted * (.8 * streak + .38 * lobe(T.x + .39,.27));
      body *= mix(vec3(1.,.98,.52), vec3(1.,.72,.35),heart);
      // Long, diffused highlights follow the folds as the final pour softens.
      float fold = lobe(R.y - .38 * R.x - .2 * uKey, .34);
      body = mix(body, transmitted * vec3(1.,.93,.85) * (.74 + 1.7 * fold + .57 * streak), trail);
      body += transmitted * vec3(.38,.84,.51) * lobe(R.x + .26 - uKey, .32);
    }
    float width = .02 + .65 * fwidth(R.y);
    float edge = (.018 / width) * lobe(R.y + .66 - uKey * .51, width);
    vec3 reflection = studio(R, mix(.105,.049,fluid));
    vec3 color = body * (1. - fresnel) + reflection * (fresnel + .036)
      + vec3(1.,.79,.44) * (edge + fresnel * .17 + .25 * lobe(R.z + .45,.028));
    gl_FragColor = vec4(color, alpha * mix(.976,.92,fluid));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const chips = [
  [.09,.29,.066,-.26], [.415,.203,.041,.33], [.514,.688,.102,.41],
  [.245,.89,.053,.18], [.18,.27,.019,-.3], [.467,.38,.029,-.36],
];
const drops = [
  [.666,.18,.029,.21], [.739,.31,.014,-.34], [.858,.55,.055,.38],
  [.53,.69,.048,.29], [.491,.4,.018,-.22], [.81,.66,.012,.06],
  [.936,.34,.031,-.09], [.555,.28,.009,.29], [.39,.82,.014,.28],
  [.696,.765,.026,-.38], [.91,.76,.01,-.41], [.638,.88,.012,.24],
];

export function makeMacro(field: THREE.Texture, mobile: boolean) {
  const group = new THREE.Group();
  const shared = {
    uField: { value: field }, absorption: { value: resin.absorption }, ior: { value: resin.ior },
    uKey: { value: 0 }, aspect: { value: 1 }, clockTime: { value: 0 }, travel: { value: 0 },
    heart: { value: 0 }, trail: { value: 0 },
  };
  function layer(geometry: THREE.BufferGeometry, order: number, fluid = false, stream = false) {
    const material = new THREE.ShaderMaterial({
      uniforms: { ...shared, alpha: { value: 1 }, fluid: { value: +fluid }, stream: { value: +stream },
        layerDepth: { value: (17 - order) * .1 } },
      vertexShader: vertex, fragmentShader: fragment,
      side: stream ? THREE.BackSide : THREE.FrontSide,
      transparent: true, depthTest: true, depthWrite: true,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    group.add(mesh);
    return mesh;
  }
  const rock = layer(fracture(43, mobile ? 34 : 51), 24);
  const flecks = chips.map(([, , , depth], i) => layer(fracture(13 * i + 2, 10), depth > 0 ? 25 : 22));
  const pour = layer(new THREE.PlaneGeometry(1,1,mobile ? 24 : 38,mobile ? 120 : 198), 19, true, true);
  const beads = drops.slice(0, mobile ? 8 : drops.length).map(([, , , depth]) =>
    layer(new THREE.SphereGeometry(1,mobile ? 18 : 32,20), depth > 0 ? 20 : 18, true));

  function update(frame: Frame, aspect: number, key: number) {
    const { progress: p, portrait, time: t } = frame;
    const presence = 1 - smooth(frame.detail.mix / .78);
    group.visible = p > 8 && p < 65 && presence > 0;
    if (!group.visible) return;
    const crystal = smooth((p - 8) / 11);
    const pass = smooth((p - 30) / 7);
    const resinAmount = crystal * (1 - pass);
    const heart = smooth((p - 40) / 5) * (1 - smooth((p - 49) / 4));
    const trail = smooth((p - 49) / 5);
    const reveal = smooth((p - 31) / 6);
    const exit = smooth((p - 56) / 7);
    const flow = reveal * (1 - exit);
    const dive = smooth((p - 14) / 9);
    const travel = (p - 35) / 25;
    const w = portrait ? Math.min(.78,aspect * 1.03) : Math.min(1,aspect * .71);
    const center = portrait ? .5 : .33;
    shared.heart.value = heart;
    shared.trail.value = trail;
    shared.uKey.value = key;
    shared.aspect.value = aspect;
    shared.clockTime.value = t;
    shared.travel.value = travel;
    rock.visible = resinAmount > .001;
    const driftY = .012 * Math.sin(t * .27);
    rock.position.set(((center - .5) * (1 - dive) - .27 * (1 - crystal) - 1.54 * pass) * aspect,
      -.43 * (1 - crystal) + .17 * pass + driftY, .12 + .22 * dive);
    rock.scale.setScalar(w * (.04 + .34 * crystal) + Math.max(1, aspect) * dive * .83);
    rock.rotation.set(.26 + (p - 24) * .049, (p - 19) * .084 + .1 * Math.sin(t * .23), -.29 + p * .032);
    rock.material.uniforms.alpha.value = presence * smooth((p - 8) / 6) * (1 - smooth((p - 34) / 3));
    pour.visible = flow > .001;
    const sweep = 1 - reveal + exit;
    const crossing = Math.sin(Math.PI * heart) ** 2;
    pour.position.set(((portrait ? .03 : .224) - .53 * sweep - .09 * crossing) * aspect,
      (portrait ? -.225 : -.158) + .065 * (travel - .5) + .13 * heart, .09 + .65 * sweep);
    pour.rotation.set(.19 * Math.cos(travel * 4), -.34 + .57 * travel,
      -.31 + 1.08 * heart + .78 * trail - .63 * exit);
    pour.scale.set((portrait ? .49 : .83) * (.8 + .24 * heart + .72 * crossing + 5.2 * sweep),
      (portrait ? .85 : 1.16) + sweep, .8);
    pour.material.uniforms.alpha.value = presence * smooth((p - 31) / 3) * (1 - smooth((p - 60) / 3))
      * (1 - (.23 + .3 * trail) * (1 - sweep));
    function drift(mesh: typeof rock, i: number, drop: boolean) {
      const [x,y,size,z] = drop ? drops[i] : chips[i];
      const a = drop ? flow * (1 - .73 * heart - .88 * trail) : resinAmount * (1 - dive) + .42 * heart;
      mesh.visible = a > .002;
      if (!mesh.visible) return;
      const phase = i * 2.54 + t * (.21 + .013 * i);
      const dx = portrait ? (x - (drop ? .67 : .3)) * 1.69 : x - .5 + (drop ? 0 : .39 * heart);
      const dy = portrait ? .105 - y * .59 : .5 - y;
      const depth = z * a - .49 * (1 - a);
      const k = 1 - depth / 1.65;
      const sizeHere = size * k * a * (portrait ? .67 : 1) * (drop ? .61 : 1);
      mesh.position.set(k * (dx * aspect + .023 * Math.sin(phase) + (drop ? .22 : -.3) * (1 - a)),
        k * (dy + .022 * Math.cos(phase) + (drop ? (travel - .18) * (.25 + z * .42) : .42 * (crystal - .93))), depth);
      mesh.rotation.set(.42 * Math.sin(phase), .3 * Math.cos(phase) + p * .065, i + .17 * Math.cos(phase));
      mesh.scale.set(sizeHere, sizeHere * (drop ? 1.13 + .15 * Math.cos(phase) : 1), sizeHere);
      mesh.material.uniforms.alpha.value = presence * a * (z < 0 ? .67 : 1);
    }
    flecks.forEach((mesh, i) => drift(mesh, i, false));
    beads.forEach((mesh, i) => drift(mesh, i, true));
  }
  return { group, update };
}
