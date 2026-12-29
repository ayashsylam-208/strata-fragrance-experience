import { fragrances } from "../collection";
import { cartonFront, type Script } from "./script";

const words = fragrances[1].tagline.split(" ");
const assets = "/assets/mineral-mist/";

export const mineralMist: Script = {
  chapters: [
    { start: 0, still: 3, label: "Identity", side: "right",
      title: [words.slice(0,2).join(" "), words.slice(2).join(" ")] },
    { start: 15, still: 25, label: "Inspiration", side: "right",
      title: ["After the", "last drop."],
      caption: "Rain slips from the leaves. A cool breath rises from the stone beneath them." },
    { start: 35, still: 39, label: "Composition", side: "right",
      title: ["A current", "of green."],
      movements: [
        { at: 35, still: 39, label: "The Opening", notes: "top", plate: assets + "opening",
          copy: "Bright bergamot cuts through the cool bite of juniper." },
        { at: 43, still: 47, label: "The Heart", notes: "heart", plate: assets + "heart",
          copy: "Clary sage softens the impression of rain on stone." },
        { at: 51, still: 55, label: "The Trail", notes: "base", plate: assets + "trail",
          atmosphericFinish: true, copy: "Dry cedarwood settles into a veil of white musk." },
      ] },
    { start: 60, still: 66, label: "Craftsmanship", side: "right",
      title: ["Softly", "weathered."],
      caption: "A pale, sloping cap. A frosted surface that catches the light along each curve." },
    { start: 85, still: 100, label: "Signature", side: "right",
      title: ["Carry the", "quiet with you."] },
  ],
  shots: [
    { at: 0, wide: [.33,.80,.565], tall: [.5,.819,.455], light: .31, key: .06, zoom: 1 },
    { at: 10, wide: [.31,.875,.71], tall: [.49,.9,.57], light: .27, key: -.15, zoom: 1.05 },
    { at: 22, wide: [.24,1.58,1.24], tall: [.43,1.36,.98], light: .21, key: .24, zoom: 1.14 },
    { at: 34, wide: [.24,1.66,1.33], tall: [.43,1.46,1.1], light: .25, key: -.18, zoom: 1.08 },
    { at: 39, wide: [.26,1.67,1.34], tall: [.47,1.54,1.15], light: .32, key: .14, zoom: 1.02 },
    { at: 47, wide: [.27,1.69,1.4], tall: [.48,1.55,1.16], light: .18, key: -.17, zoom: 1.07 },
    { at: 55, wide: [.28,1.86,1.68], tall: [.49,1.55,1.16], light: .37, key: .19, zoom: 1.03 },
    { at: 64, wide: [.25,2.14,1.99], tall: [.52,1.58,1.23], light: .42, key: -.19, zoom: 1.08 },
    { at: 72, wide: [.10,1.65,2.1], tall: [.28,1.4,1.36], light: .28, key: .24, zoom: 1.14 },
    { at: 81, wide: [.25,1.18,1.54], tall: [.5,1.05,1.04], light: .4, key: -.08, zoom: 1.09 },
    { at: 86, wide: [.31,.96,1.04], tall: [.5,.97,.72], light: .33, key: .08, zoom: 1.04 },
    { at: 95, wide: [.395,.76,.495], tall: [.36,.614,.286], light: .3, key: -.12, zoom: 1 },
    { at: 100, wide: [.395,.765,.504], tall: [.36,.616,.29], light: .33, key: -.04, zoom: 1 },
  ],
  carton: cartonFront(773,210),
};
