import type { MetadataRoute } from "next";
import { fragrances } from "./fragrances/collection";
import { site } from "./site";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", ...fragrances.map(({ slug }) => `/fragrances/${slug}`)]
    .map(path => ({ url: new URL(path, site).href }));
}
