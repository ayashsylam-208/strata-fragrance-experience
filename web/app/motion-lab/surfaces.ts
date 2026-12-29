import * as THREE from "three";

// Draw branching stress lines once. Micro-bevels are sampled from both sides of
// the same fissure so the silver edge moves with the key light.
export function makeFractures(mobile: boolean) {
  const size = mobile ? 768 : 1536;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = "white";
  ctx.lineCap = "round";
  let seed = 127;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  function branch(x: number, y: number, direction: number, length: number, width: number, depth: number) {
    const sections = Math.ceil(length * 159);
    const turn = (random() - .5) * 1.24;
    for (let i = 0; i < sections; i++) {
      const t = i / sections;
      direction += (random() - .5) * .29 + turn / sections;
      const step = length * (.41 + 1.18 * random()) / sections;
      const dx = Math.cos(direction) * step, dy = Math.sin(direction) * step;
      const kink = (random() - .5) * .38;
      ctx.beginPath();
      ctx.moveTo(x * size, y * size);
      ctx.lineTo((x + dx * .54 + dy * kink) * size, (y + dy * .54 - dx * kink) * size);
      x += dx;
      y += dy;
      ctx.lineTo(x * size, y * size);
      ctx.lineWidth = size * width * (1 - .84 * t) * (.7 + random() * .6);
      ctx.globalAlpha = .68 + .32 * random();
      ctx.stroke();
      if (depth && i > 0 && random() < .115) {
        branch(x, y, direction + (random() > .5 ? 1 : -1) * (.38 + random()),
          length * (.09 + .24 * random()), width * .51, depth - 1);
      }
    }
  }
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4;
    const r = .46 - .19 * random();
    branch(.5 + r * Math.cos(a), .5 + r * Math.sin(a), a + 1.9 + random() * 1.72,
      .19 + random() * .34, .0005 + .00097 * random(), 2);
  }
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

export const geology = /* glsl */ `
  uniform sampler2D uCracks;
  // Packed coarse bedding, exposed grain and quartz inclusions.
  vec3 strata(vec2 uv) {
    vec4 stone = texture2D(uField, uv * vec2(.93, 1.7));
    vec4 grit = texture2D(uField, uv * 3.8 + stone.r * .11);
    vec4 dust = texture2D(uField, uv * 11. + grit.r * .08);
    float seam = lobe(grit.r + stone.r * .29 - .64, .033);
    return vec3(.51 * stone.r + .34 * grit.r + .15 * dust.r,
      grit.a * .57 + dust.b * .43, seam * smoothstep(.34,.7,dust.r) + stone.g);
  }
  vec3 fissure(vec2 uv, float key) {
    vec2 shift = vec2(.0013 + .001 * key, .0007);
    vec2 w = texture2D(uField, uv * 2.).rr - .5;
    uv += w * vec2(.009, -.012);
    float gap = texture2D(uCracks, uv).r;
    float bevel = texture2D(uCracks, uv + shift).r - texture2D(uCracks, uv - shift).r;
    float sweep = .12 + .88 * lobe(uv.x + .37 * uv.y - .71 - key, .166);
    return vec3(gap, bevel, sweep);
  }
  vec3 glassEdge(vec3 r, float key) {
    float silver = lobe(r.x + .64 - key, .105) * lobe(r.y - .33, .6)
      + lobe(r.y - .79 - r.x * .27, .036) * lobe(r.x, .66);
    float violet = lobe(r.x - .59 + key, .145) * lobe(r.y, .64)
      + .36 * lobe(r.y + .46 + r.x * .46 - key, .051);
    return vec3(.84,.9,1.) * silver + vec3(.47,.32,.72) * violet;
  }
`;
