import type { MetadataRoute } from "next";
import { indexable, site } from "./site";

export default function robots(): MetadataRoute.Robots {
  if (!indexable) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/asset-lab", "/hero-lab", "/motion-lab"] },
    sitemap: new URL("/sitemap.xml", site).href,
  };
}
