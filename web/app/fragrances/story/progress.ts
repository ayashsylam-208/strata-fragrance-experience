// The input is always native scroll distance / total travel. The authored shot
// clock keeps the same camera, shader and type cues in both directions.
const stops = [
  // scroll fraction, shot time
  [0, 0], [.115, 15], [.27, 35], [.405, 43], [.54, 51],
  [.695, 60], [.885, 85], [1, 100],
] as const;

function map(value: number, axis: 0 | 1) {
  const other = 1 - axis;
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1], b = stops[i];
    if (value <= b[axis]) {
      const fraction = (value - a[axis]) / (b[axis] - a[axis]);
      return a[other] + fraction * (b[other] - a[other]);
    }
  }
  return stops[stops.length - 1][other];
}

export const shotAt = (progress: number) => map(progress, 0);
export const progressAt = (shot: number) => map(shot, 1);

// After the last line lands, hold until 1.55 beats before the next note.
// The next image starts entering as the outgoing lines leave.
export const noteTiming = {
  lead: .28, enter: 1.32, stagger: .18, exitLead: 1.55, exit: 1, exitStagger: .13,
};
