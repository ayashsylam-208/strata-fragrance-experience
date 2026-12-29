import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/latin-400-italic.css";
import { notFound } from "next/navigation";
import { fragrances, type Fragrance } from "../collection";
import Story from "../story/story";
import { amberVeil } from "../story/amber-veil";
import type { Script } from "../story/script";
import { mineralMist } from "../story/mineral-mist";
import { obsidianBloom } from "../story/obsidian-bloom";

type Props = { params: Promise<{ slug: string }> };
const scripts: Record<Fragrance["slug"], Script> = {
  "amber-veil": amberVeil, "mineral-mist": mineralMist, "obsidian-bloom": obsidianBloom,
};

export const dynamicParams = false;

export function generateStaticParams() {
  return fragrances.map(({ slug }) => ({ slug }));
}

async function selected({ params }: Props) {
  const { slug } = await params;
  return fragrances.find(item => item.slug === slug) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const fragrance = await selected(props);
  const url = `/fragrances/${fragrance.slug}`;
  const title = `${fragrance.name} · STRATA — MATTER`;
  const description = `${fragrance.tagline} A fictional ${fragrance.family.toLowerCase()} eau de parfum in the STRATA MATTER collection.`;
  return {
    title, description,
    alternates: { canonical: url },
    openGraph: {
      title, description, url, type: "website",
      images: [{ url: fragrance.png.url, width: fragrance.width, height: fragrance.height, alt: fragrance.name }],
    },
  };
}

export default async function FragrancePage(props: Props) {
  const fragrance = await selected(props);
  const script = scripts[fragrance.slug];
  const next = fragrances[(fragrances.indexOf(fragrance) + 1) % fragrances.length];
  return <Story key={fragrance.slug} fragrance={fragrance} script={script} next={next} />;
}
