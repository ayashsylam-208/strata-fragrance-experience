import { editions } from "../../assets-manifest.json";

const shared = {
  collection: "MATTER",
  category: "Premium Niche Fragrance",
  audience: "Unisex",
  concentration: "Eau de Parfum",
  volume: "50 ml",
  conceptPrice: "$95 USD",
  language: "English",
  design: "A stone-inspired cap sits at an angle above sculpted glass. Raised contours on the carton echo the folds of the bottle.",
  application: "Mist lightly onto pulse points, such as the wrists or neck.",
  storage: "Keep the bottle capped in a cool, dry place away from direct sunlight.",
  disclosure: "STRATA is a fictional fragrance collection. The notes describe the intended scent and do not verify ingredients. The price is illustrative.",
} as const;

export type NoteLevel = "top" | "heart" | "base";
type World = {
  slug: string;
  palette: string;
  family: string;
  character: string;
  notes: Record<NoteLevel, readonly [string, string]>;
  occasions: string;
  seasons: string;
  tagline: string;
};

// Order matches the studio's material and orbit indices.
const worlds = [
  {
    slug: "amber-veil", palette: "amber",
    family: "Amber Woody", character: "Warm, rich, enveloping",
    notes: {
      top: ["Bergamot", "Saffron"],
      heart: ["Labdanum", "Benzoin"],
      base: ["Vanilla", "Sandalwood"],
    },
    occasions: "Evenings, intimate occasions", seasons: "Autumn, Winter",
    tagline: "A warmth that lingers.",
  },
  {
    slug: "mineral-mist", palette: "mist",
    family: "Aquatic Aromatic", character: "Fresh, airy, grounded",
    notes: {
      top: ["Bergamot", "Juniper"],
      heart: ["Mineral Accord", "Clary Sage"],
      base: ["Cedarwood", "White Musk"],
    },
    occasions: "Everyday wear, daytime", seasons: "Spring, Summer",
    tagline: "The quiet clarity of rain.",
  },
  {
    slug: "obsidian-bloom", palette: "obsidian",
    family: "Woody Spicy", character: "Dark, intense, mysterious",
    notes: {
      top: ["Black Pepper", "Cardamom"],
      heart: ["Frankincense", "Patchouli"],
      base: ["Oud", "Guaiac Wood"],
    },
    occasions: "Evenings, special occasions", seasons: "Autumn, Winter",
    tagline: "Darkness, beautifully revealed.",
  },
] as const satisfies readonly World[];

export const fragrances = worlds.map(world => {
  const asset = editions.find(edition => edition.webp.url === `/assets/${world.slug}.webp`);
  if (!asset) throw new Error(`Missing bottle for ${world.slug}`);
  return {
    ...asset,
    ...shared,
    ...world,
    mobile: "/assets/" + world.slug + "-mobile.webp",
    detail: "/assets/" + world.slug + "-detail.webp",
    carton: "/assets/" + world.slug + "-carton.webp",
    href: `/fragrances/${world.slug}` as const,
    collectionHref: `/#${world.slug}` as const,
  };
});

export type Fragrance = (typeof fragrances)[number];
