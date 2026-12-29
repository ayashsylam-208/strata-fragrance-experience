import { cartonFront, type Script } from "./script";
import { fragrances } from "../collection";

const tagline = fragrances[0].tagline.split(" ");

export const amberVeil: Script = {
  chapters: [
    { start: 0, still: 3, label: "Identity", side: "left",
      title: [tagline.slice(0, 2).join(" "), tagline.slice(2).join(" ")] },
    { start: 15, still: 25, label: "Inspiration", side: "center",
      title: ["Light,", "held within."],
      caption: "Inspired by the golden depth of amber, a fragrance concept that captures warmth, softness and quiet intensity." },
    { start: 35, still: 39, label: "Composition", side: "left",
      title: ["A fragrance in", "three movements."],
      movements: [
        { at: 35, still: 39, label: "The Opening", notes: "top", plate: "/assets/amber-veil/opening",
          copy: "A bright citrus opening touched by warm spice." },
        { at: 43, still: 47, label: "The Heart", notes: "heart", plate: "/assets/amber-veil/heart",
          copy: "Rich, resinous warmth unfolds at the heart." },
        { at: 51, still: 55, label: "The Trail", notes: "base", plate: "/assets/amber-veil/trail",
          copy: "A soft, creamy woody finish." },
      ] },
    { start: 60, still: 66, label: "Craftsmanship", side: "left",
      title: ["Nature,", "sculpted."],
      caption: "Sculptural glass meets a stone-inspired silhouette. A study in organic form, texture and light." },
    { start: 85, still: 100, label: "Signature", side: "left",
      title: ["Make warmth", "your signature."] },
  ],
  shots: [
    { at: 0, wide: [.655,.79,.585], tall: [.5,.816,.465], light: .65, key: -.08, zoom: 1 },
    { at: 11, wide: [.68,.93,.799], tall: [.5,.943,.604], light: .73, key: .11, zoom: 1.06 },
    { at: 21, wide: [1.45,1.26,1.22], tall: [1.71,1.27,1], light: .31, key: -.23, zoom: 1.13 },
    { at: 31, wide: [1.62,1.44,1.35], tall: [1.88,1.5,1.09], light: .23, key: .25, zoom: 1.08 },
    { at: 39, wide: [1.57,1.85,1.54], tall: [1.9,1.48,1.12], light: .75, key: -.14, zoom: 1.04 },
    { at: 47, wide: [1.57,1.85,1.54], tall: [1.9,1.48,1.12], light: .89, key: .26, zoom: 1.04 },
    { at: 55, wide: [1.5,2.1,1.75], tall: [1.86,1.62,1.13], light: .63, key: -.18, zoom: 1.08 },
    { at: 64, wide: [.72,2.14,2], tall: [.49,1.63,1.24], light: .8, key: -.09, zoom: 1.1 },
    { at: 71, wide: [.81,1.87,2.13], tall: [.56,1.47,1.38], light: .71, key: .26, zoom: 1.14 },
    { at: 75, wide: [.91,1.58,2.02], tall: [.76,1.36,1.32], light: .58, key: -.21, zoom: 1.09 },
    { at: 81, wide: [.76,1.17,1.57], tall: [.5,1.03,1.06], light: .63, key: .08, zoom: 1.07 },
    { at: 86, wide: [.705,.98,1.05], tall: [.52,.99,.73], light: .64, key: -.04, zoom: 1.04 },
    { at: 95, wide: [.608,.763,.506], tall: [.36,.614,.286], light: .7, key: .07, zoom: 1 },
    { at: 100, wide: [.605,.765,.51], tall: [.36,.616,.29], light: .68, key: .03, zoom: 1 },
  ],
  // The actual embossed front panel in the supplied product form study.
  carton: cartonFront(276,206),
};
