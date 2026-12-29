import type { Fragrance, NoteLevel } from "../collection";

export type Movement = {
  at: number;
  still: number;
  plate: string;
  atmosphericFinish?: boolean;
  label: string;
  notes: NoteLevel;
  copy: string;
};

export type Chapter = {
  start: number;
  still: number;
  label: string;
  side: "left" | "center" | "right";
  title: [string, string];
  caption?: string;
  movements?: Movement[];
};

// Horizontal position is in screen widths. Base and visible bottle height
// are in screen heights, independent of the transparent image padding.
type Framing = [x: number, base: number, height: number];
export type Shot = {
  at: number;
  wide: Framing;
  tall: Framing;
  light: number;
  key: number;
  zoom: number;
};

export type Script = {
  chapters: Chapter[];
  shots: Shot[];
  carton?: { src: string; width: number; height: number; crop: [number, number, number, number] };
};

export function cartonFront(left: number, width: number): Script["carton"] {
  return { src: "/assets/product-form-study.png", width: 1536, height: 1024, crop: [left,172,width,366] };
}

export type StoryProps = { fragrance: Fragrance; script: Script; next: Fragrance };

export function createFrame() {
  return {
    progress: 0, time: 0, x: .5, base: .78, height: .58, zoom: 1,
    light: .65, key: 0, portrait: false,
    // Independent of the scrubbed shot. A dialog can reverse without seeking the story.
    detail: { mix: 0, x: .5, base: .8, height: .6 },
    draw: null as (() => void) | null,
    setDraw(callback: (() => void) | null) { this.draw = callback; },
  };
}
export type Frame = ReturnType<typeof createFrame>;
