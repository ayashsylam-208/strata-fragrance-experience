// Distances in the projected scene are measured in viewport heights.
export function createMotion() {
  return {
    position: 0, amber: 0, mineral: 1, obsidian: -1,
    turn: 0, swing: 0, zoom: 1, panX: 0, panY: 0,
    radius: 1, crown: 0.685, bottle: 0.54, aspect: 1,
    projection: { distance: 0, tangent: 0, scale: 1 },
    time: 0, mouseX: 0, mouseY: 0, intent: 0,
    vapor: 0, stream: 0, shards: 0,
    fog: 0, rocks: 0, drops: 0, silver: 0, bloom: 0,
    draw: null as (() => void) | null,
    prepare: null as ((index: number) => Promise<void> | undefined) | null,
    ready: null as (() => void) | null,
  };
}

export type Motion = ReturnType<typeof createMotion>;
export const focal = 1.65;

export function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

// Distance to the crown is the common clock. Seeking the orbit backwards
// retraces every reveal, even when interrupted midway through a gesture.
export function choreograph(m: Motion, arrival: number) {
  // Keep the 3D layers anchored to the projected bottle during pullback.
  m.projection.distance = Math.hypot(focal / m.zoom, m.radius);
  m.projection.tangent = m.radius ** 2 / m.projection.distance;
  m.projection.scale = m.zoom / focal;

  const amber = Math.abs(m.amber) + 1 - arrival;
  const mineral = Math.abs(m.mineral) + 1 - arrival;
  const obsidian = Math.abs(m.obsidian) + 1 - arrival;
  m.vapor = smooth((1 - amber) / .86);
  m.stream = smooth((.91 - amber) / .87);
  m.shards = smooth((.79 - amber) / .79);
  m.fog = smooth((1 - mineral) / .81);
  m.rocks = smooth((.85 - mineral) / .84);
  m.drops = smooth((.76 - mineral) / .76);
  m.silver = smooth((1 - obsidian) / .87);
  m.bloom = smooth((.86 - obsidian) / .86);
}

