export const site = new URL(
  process.env.SITE_URL || process.env.URL || "http://localhost:3000",
);
export const indexable = process.env.CONTEXT === "production" && site.protocol === "https:";
