import * as THREE from "three";
import { focal, type Motion } from "./motion";
import { geology } from "./surfaces";

// Absorption coefficients are in the local optical thickness units of each material.
export const resin = {
  color: new THREE.Color("#311305"), absorption: new THREE.Vector3(.58, 1.48, 3.92),
  ior: 1.54, roughness: 0.12, coat: 0.32, translucency: 1, relief: 0.0025,
};
const mineral = {
  color: new THREE.Color("#62736a"), absorption: new THREE.Vector3(1.7, 0.8, 1.1),
  ior: 1.48, roughness: 0.48, coat: 0.73, translucency: 0, relief: 0.13,
};
const obsidian = {
  color: new THREE.Color("#201827"), absorption: new THREE.Vector3(1, 1.7, 1.3),
  ior: 1.5, roughness: 0.12, coat: 0.72, translucency: 0, relief: 0.008,
};
const surfaces = [resin, mineral, obsidian];

// Share the deterministic CPU data across visits, not the disposable GPU texture.
const fields = new Map<number, Uint8Array<ArrayBuffer>>();
function generateField(size: number) {
  const bytes = new Uint8Array(size * size * 4);
  let seed = 41;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const lattice = Float32Array.from({ length: 256 * 256 }, random);
  const mix = THREE.MathUtils.lerp;
  function noise(x: number, y: number, period: number) {
    x *= period;
    y *= period;
    const i = Math.floor(x), j = Math.floor(y);
    const u = THREE.MathUtils.smootherstep(x - i, 0, 1);
    const v = THREE.MathUtils.smootherstep(y - j, 0, 1);
    const sample = (a: number, b: number) => lattice[(a & (period - 1)) + (b & (period - 1)) * 256];
    return mix(mix(sample(i,j), sample(i+1,j), u), mix(sample(i,j+1), sample(i+1,j+1), u), v);
  }
  for (let i = 0; i < size * size; i++) {
    const x = i % size / size, y = Math.floor(i / size) / size;
    const warp = noise(x, y, 4) * 0.13 + noise(x, y, 16) * 0.025;
    const value = noise(x + warp, y, 8) * 0.53 + noise(x, y + warp, 16) * 0.25
      + noise(x, y, 32) * 0.13 + noise(x, y, 64) * 0.06 + noise(x, y, 128) * 0.03;
    bytes[i * 4] = value * 255;
    bytes[i * 4 + 1] = random() ** 85 * 255;
    bytes[i * 4 + 2] = random() * 255;
    bytes[i * 4 + 3] = random() * 255;
  }
  return bytes;
}

export function makeField(mobile: boolean) {
  const size = mobile ? 256 : 512;
  const fieldData = fields.get(size) ?? generateField(size);
  fields.set(size, fieldData);
  const texture = new THREE.DataTexture(fieldData, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

// Analytic studio reflectors, filtered by the width of the specular lobe.
export const studioLight = /* glsl */ `
  uniform sampler2D uField;
  uniform float uKey;
  float lobe(float d, float width) {
    return exp(-d * d / (width * width));
  }
  vec3 studio(vec3 ray, float rough) {
    float r = rough * rough;
    float window = lobe(ray.x + .64 - uKey, .075 + r)
      * lobe(ray.y - .37, .44 + r) * smoothstep(-.5, .3, ray.z);
    float strip = lobe(ray.x - .76 - uKey * .5, .032 + r)
      * lobe(ray.y - .14, .55) * smoothstep(-.6,.6,ray.z);
    float top = lobe(ray.y - .86 + ray.x * .16, .055 + r) * lobe(ray.x + .2, .53);
    float rim = lobe(ray.z + .85, .09 + r) * smoothstep(-.28, .42, ray.y);
    return (vec3(1.,.88,.69) * (window * 4. + strip * 6. + top * 2.)
      + vec3(1.,.54,.18) * rim * 1.6) / (1. + 10. * r);
  }
`;

const reflection = /* glsl */ `
  vec4 bottleReflection(sampler2D source, vec2 disk, float angle, float blur, float bottom) {
    vec2 local = mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * disk;
    float below = max(0., 1. - local.y);
    vec2 uv = vec2(.491 + local.x * (1. + 2.8 * below) * uScale, bottom + below * 2.3 * uScale);
    vec4 reflected = texture2D(source, clamp(uv, .001, .999), blur + 12. * below);
    reflected.a *= exp(-below * uScale * 8.7) * (1. - smoothstep(.12, .32, abs(local.x)));
    return reflected;
  }
  float ripple(vec2 p, float cycle) {
    float stage = fract(cycle);
    vec2 uv = p * vec2(1., 4.7);
    float d = length(uv) - .41 * stage;
    float sun = .6 - .4 * sin(atan(uv.y,uv.x) * 2. + stage * 3.);
    return sin(132. * d + d*d*220.) * lobe(d, .056) * sun
      * (1. - stage) * smoothstep(0., .043, stage);
  }
  float occlusion(vec2 disk, float angle) {
    vec2 p = (mat2(cos(angle), -sin(angle), sin(angle), cos(angle)) * disk - vec2(0.,1.)) * uScale * .873;
    p.y += uFoot;
    return .91 * lobe(p.y,.018) * lobe(p.x,.29) + .57 * lobe(p.y,.064) * lobe(p.x - .14,.36);
  }
`;

const pedestalLight = /* glsl */ `
  vec3 V = normalize(vViewPosition);
  vec2 disk = -vViewPosition.xy / vViewPosition.z * uProjection;
  vec3 ray = refract(-V, normal, 1. / ior);
  float cosine = clamp(dot(normal, V), 0., 1.);
  float f0 = pow((ior - 1.) / (ior + 1.), 2.);
  float fresnel = f0 + (1. - f0) * pow(1. - cosine, 5.);
  vec3 reflected = studio(reflect(-V, normal), material.roughness);
  float h = max(0., 1. - disk.y);
  outgoingLight = outgoingLight / (1. + outgoingLight * 3.7);
  if (uTranslucency > .001) {
  // Follow the transmitted ray through the sphere to the second interface.
  float chord = -2. * dot(ray, normal);
  vec3 exitNormal = normalize(normal + chord * ray);
  vec3 outRay = refract(ray, -exitNormal, ior);
  vec2 interior = veinUV * .52 + ray.xy * .16;
  float sap = texture2D(uField, interior).r;
  float depthVeil = texture2D(uField, .55 * exitNormal.xy + .12 * outRay.xy).r;
  vec3 transmission = exp(-uAbsorption * chord * (.86 + .1 * sap + .09 * depthVeil));
  float light = lobe(disk.x + .31 - uKey, .54) * exp(-h * 8.3);
  float softbox = lobe(outRay.x - .21 + uKey, .38) * lobe(outRay.y + .76, .17);
  float internal = lobe(exitNormal.y - .47 + .24 * exitNormal.x - .19 * uKey, .076);
  vec3 scatter = transmission * (.014 + 1.33 * light + .94 * softbox + .29 * internal * exp(-h * 5.))
    * (.84 + .26 * sap + .5 * density.g);
  // A refracted sheet of light narrows in the polished layer and spreads with roughness.
  float bend = .044 * (sap - .5) + .048 * sin(7. * outRay.x + .18 * uTime);
  float focus = outRay.y + .64 - .34 * outRay.x + bend - .37 * uKey;
  float width = .003 + .085 * material.roughness;
  float caustic = lobe(focus, width) * .022 / width + .58 * lobe(focus, .066)
    + .31 * lobe(focus + .056 + .042 * sap, width * .74);
  scatter += transmission * caustic * lobe(disk.x + .28 - uKey, .23) * 1.16;
  scatter += transmission * .26 * exp(-h * 4.) * (1. - cosine);
  outgoingLight *= mix(vec3(1.), vec3(1.,.62,.26), uTranslucency);
  outgoingLight += scatter * (1. - fresnel) * uTranslucency;
  outgoingLight += reflected * fresnel * mix(.25, .54, uTranslucency);
  float strip = lobe(cosine - .31 + .19 * disk.x - .15 * uKey, .012 + .06 * material.roughness);
  outgoingLight += vec3(1.,.82,.5) * strip * lobe(disk.x - .32, .13) * .19 * uTranslucency;
  vec3 offset = normal - mat3(viewMatrix) * uContact;
  float contact = length(offset);
  outgoingLight *= 1. - .68 * lobe(contact, .036) * uWet;
  outgoingLight += transmission * lobe(contact - .043, .011)
    * smoothstep(.0, .036, -offset.y) * .83 * uWet;
  outgoingLight += vec3(1., .68, .31) * exp(-h * 90.) * light * .69 * uTranslucency;
  vec4 image = bottleReflection(uBottle, disk, uAngles.x, .6, .062);
  outgoingLight = mix(outgoingLight, image.rgb * vec3(.83,.58,.34), image.a * uTranslucency);
  }
  if (uMineral > .001) {
    vec2 pool = disk + (density.ba - .5) * .0014 + (strataSample.x - .5) * .004;
    float rings = ripple(pool - vec2(-.34,.865), uTime / 6.7)
      + .68 * ripple(pool - vec2(.45,.794), uTime / 8.3 + .42);
    vec2 flow = disk * vec2(.57, 1.2) + uTime * vec2(.009,-.006);
    float water = texture2D(uField, flow).r;
    float cell = texture2D(uField, flow.yx + .16 * water - .012 * uTime).r;
    float caustic = lobe(water + .53 * cell - .81 + rings * .043, .048);
    float sun = lobe(disk.x + .26 - uKey, .49) * exp(-h * 4.);
    float grit = .25 + 1.6 * strataSample.y;
    float wet = smoothstep(.34,.61,strataSample.x + .14 * strataSample.y);
    vec3 shade = outgoingLight * (.32 + .65 * strataSample.x) * grit;
    shade += vec3(.24,.41,.27) * (.075 + .24 * sun) * strataSample.z;
    shade += vec3(.57,.84,.74) * caustic * .063 * sun;
    shade += vec3(.77,.94,1.) * (reflected.r * fresnel * .29 + sun * .085)
      * (.09 + 1.35 * wet) * grit;
    shade += vec3(.52,.83,.76) * pow(strataSample.y,8.) * (.055 + 2.6 * sun);
    shade *= 1. + rings * .71;
    shade += vec3(.52,.81,.795) * max(0., rings) * .17;
    vec4 image = bottleReflection(uMistBottle, disk + .008 * (density.ba - .5) + .008 * rings, uAngles.y, 2., .045);
    shade = mix(shade, image.rgb * .43, .48 * image.a);
    outgoingLight = mix(outgoingLight, shade, uMineral);
  }
  if (uBlack > .001) {
    vec3 edge = glassEdge(reflect(-V, normal), uKey);
    float sheen = lobe(cosine - .37 - .23 * disk.x + .14 * uKey, .047);
    float shadow = .45 + .55 * lobe(disk.x + .24 - uKey, .41);
    vec3 shade = outgoingLight * .41 + vec3(.009,.007,.013);
    shade += (edge * (.11 + fresnel) + vec3(.27,.2,.44) * sheen * .29) * shadow;
    shade += vec3(.52,.51,.73) * lobe(cosine,.14) * .31;
    shade *= 1. - .89 * split.x;
    shade += vec3(.57,.54,.73) * max(0., split.y) * split.z * .3;
    vec4 image = bottleReflection(uGlassBottle, disk, uAngles.z, .35, .038);
    outgoingLight = mix(outgoingLight, mix(shade, image.rgb * .6, image.a * .89), uBlack);
  }
  float shadowAtFoot = occlusion(disk, uAngles.x) + occlusion(disk, uAngles.y) + occlusion(disk, uAngles.z);
  outgoingLight *= 1. - min(.94, shadowAtFoot);
`;

export function createPedestal(field: THREE.Texture, cracks: THREE.Texture, bottles: THREE.Texture[], contact: THREE.Vector3) {
  const material = new THREE.MeshPhysicalMaterial({
    clearcoat: resin.coat, clearcoatRoughness: 0.13, dithering: true,
  });
  const uniforms = {
    uField: { value: field }, uCracks: { value: cracks }, uBottle: { value: bottles[0] },
    uMistBottle: { value: bottles[1] }, uGlassBottle: { value: bottles[2] },
    uMineral: { value: 0 }, uBlack: { value: 0 },
    uProjection: { value: 1 }, uScale: { value: 1 }, uAngles: { value: new THREE.Vector3() }, uKey: { value: 0 },
    uTranslucency: { value: 1 }, uRelief: { value: 0.01 }, uTime: { value: 0 },
    uAbsorption: { value: new THREE.Vector3() },
    uContact: { value: contact }, uWet: { value: 0 }, uFoot: { value: .024 },
  };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = "varying vec3 vStone;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>", "#include <begin_vertex>\n vStone = position;");
    shader.fragmentShader = studioLight + geology + /* glsl */ `
      varying vec3 vStone;
      uniform sampler2D uBottle, uMistBottle, uGlassBottle;
      uniform vec3 uAngles;
      uniform float uProjection, uScale, uTranslucency, uRelief, uTime, uMineral, uBlack;
      uniform vec3 uAbsorption, uContact;
      uniform float uWet, uFoot;
    ` + reflection + shader.fragmentShader
      .replace("#include <roughnessmap_fragment>", /* glsl */ `
        #include <roughnessmap_fragment>
        vec2 veinUV = vStone.xy * vec2(.66, 1.2) + vStone.z * vec2(.35, .76);
        vec4 density = texture2D(uField, veinUV * 2.7);
        vec3 strataSample = vec3(0.), split = vec3(0.);
        if (uMineral > .001) {
          strataSample = strata(vStone.xy * vec2(1.81,1.3) + vStone.z * vec2(.31, .75));
          diffuseColor.rgb *= mix(vec3(1.), vec3(.17 + strataSample.x * strataSample.y * 2.9)
            + vec3(.04,.081,.013) * smoothstep(.49,.71,strataSample.x), uMineral);
        }
        if (uBlack > .001) {
          split = fissure(.5 + .54 * vStone.xy / (1.1 + vStone.z), uKey);
        }
        roughnessFactor = clamp(roughnessFactor + (density.r - .5) * mix(.21, .025, uTranslucency), .08, .68);
        diffuseColor.rgb *= mix(.68 + density.r * .64, 1., uTranslucency);
      `)
      .replace("#include <normal_fragment_maps>", /* glsl */ `
        #include <normal_fragment_maps>
        normal = normalize(normal + vec3(density.ba - .5, 0.) * uRelief);
        normal = normalize(normal + vec3(.07,.12,0.) * split.y * uBlack
          + vec3(strataSample.y - .5, strataSample.x - .5, 0.) * .16 * uMineral);
      `)
      .replace("#include <opaque_fragment>", pedestalLight + "\n#include <opaque_fragment>");
  };
  function update(m: Motion, key: number) {
    const fraction = m.position - Math.floor(m.position);
    const amount = THREE.MathUtils.smoothstep(fraction, 0, 1);
    const index = THREE.MathUtils.euclideanModulo(Math.floor(m.position), surfaces.length);
    const a = surfaces[index], b = surfaces[(index + 1) % surfaces.length];
    const blend = (from: number, to: number) => THREE.MathUtils.lerp(from, to, amount);
    material.color.lerpColors(a.color, b.color, amount);
    material.roughness = blend(a.roughness, b.roughness);
    material.ior = blend(a.ior, b.ior);
    material.clearcoat = blend(a.coat, b.coat);
    uniforms.uAbsorption.value.lerpVectors(a.absorption, b.absorption, amount);
    uniforms.uRelief.value = blend(a.relief, b.relief);
    uniforms.uTranslucency.value = blend(a.translucency, b.translucency);
    uniforms.uProjection.value = focal / (m.radius * m.zoom);
    uniforms.uScale.value = m.radius / (m.bottle * 0.873);
    uniforms.uFoot.value = m.aspect <= 1 ? .042 : .024;
    uniforms.uAngles.value.set(m.amber, m.mineral, m.obsidian).multiplyScalar(-m.turn);
    uniforms.uMineral.value = 1 - THREE.MathUtils.smoothstep(Math.abs(m.mineral), 0, 1);
    uniforms.uBlack.value = 1 - THREE.MathUtils.smoothstep(Math.abs(m.obsidian), 0, 1);
    uniforms.uKey.value = key;
    uniforms.uTime.value = m.time;
    uniforms.uWet.value = THREE.MathUtils.smoothstep(m.stream, .88, 1);
  }
  return { material, update, setCracks(texture: THREE.Texture) { uniforms.uCracks.value = texture; } };
}
