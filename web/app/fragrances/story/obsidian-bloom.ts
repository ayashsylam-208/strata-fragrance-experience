import { fragrances } from "../collection";
import { cartonFront, type Script } from "./script";

const [first, ...rest] = fragrances[2].tagline.split(" ");
const assets = "/assets/obsidian-bloom/";

export const obsidianBloom: Script = {
  chapters: [
    { start: 0, still: 3, label: "Identity", side: "left", title: [first, rest.join(" ")] },
    { start: 15, still: 25, label: "Inspiration", side: "left",
      title: ["A seam", "of light."],
      caption: "A sliver of silver catches on volcanic glass. In the darkness, a softer side comes into view." },
    { start: 35, still: 39, label: "Composition", side: "left",
      title: ["Spice, smoke", "and shadow."],
      movements: [
        { at: 35, still: 39, label: "The Opening", notes: "top", plate: assets + "opening",
          copy: "Black pepper flashes against green cardamom." },
        { at: 43, still: 47, label: "The Heart", notes: "heart", plate: assets + "heart",
          copy: "A thread of incense winds through earthy patchouli." },
        { at: 51, still: 55, label: "The Trail", notes: "base", plate: assets + "trail",
          copy: "Dark oud meets the smoky warmth of guaiac wood." },
      ] },
    { start: 60, still: 66, label: "Craftsmanship", side: "left",
      title: ["Cut from", "shadow."],
      caption: "The cap holds its shadow. Below it, a fine edge of light traces the smoky glass." },
    { start: 85, still: 100, label: "Signature", side: "left",
      title: ["Step into", "the night."] },
  ],
  shots: [
    { at: 0, wide: [.695,.796,.57], tall: [.5,.819,.45], light: .69, key: -.2, zoom: 1 },
    { at: 9, wide: [.667,.85,.696], tall: [.5,.862,.53], light: .79, key: .13, zoom: 1.06 },
    { at: 20, wide: [.54,1.38,1.44], tall: [.45,1.34,1.11], light: .53, key: -.29, zoom: 1.14 },
    { at: 32, wide: [.55,1.38,1.44], tall: [.43,1.39,1.2], light: .7, key: .28, zoom: 1.11 },
    { at: 39, wide: [.64,1.52,1.47], tall: [.5,1.48,1.23], light: .73, key: -.14, zoom: 1.06 },
    { at: 47, wide: [.68,1.56,1.53], tall: [.52,1.55,1.29], light: .6, key: .24, zoom: 1.1 },
    { at: 55, wide: [.72,1.67,1.65], tall: [.54,1.54,1.3], light: .79, key: -.22, zoom: 1.12 },
    { at: 64, wide: [.785,1.32,1.87], tall: [.5,1.1,1.18], light: .56, key: .2, zoom: 1.05 },
    { at: 71, wide: [.904,1.77,2.19], tall: [.78,1.47,1.41], light: .68, key: -.28, zoom: 1.14 },
    { at: 78, wide: [.702,2.0,1.86], tall: [.47,1.56,1.2], light: .78, key: .24, zoom: 1.08 },
    { at: 86, wide: [.682,.99,1.1], tall: [.5,.98,.71], light: .61, key: -.08, zoom: 1.04 },
    { at: 95, wide: [.615,.763,.505], tall: [.36,.614,.286], light: .68, key: .22, zoom: 1 },
    { at: 100, wide: [.61,.765,.51], tall: [.36,.616,.29], light: .69, key: .11, zoom: 1 },
  ],
  carton: cartonFront(1283,219),
};
