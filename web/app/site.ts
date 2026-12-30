const productionDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const origin = productionDomain ? `https://${productionDomain}` : process.env.URL;
export const site = new URL(process.env.SITE_URL || origin || "http://localhost:3000");
export const indexable =
  (process.env.VERCEL_ENV ?? process.env.CONTEXT) === "production" && site.protocol === "https:";
