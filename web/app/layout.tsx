import type { Metadata } from "next";
import { indexable, site } from "./site";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: site,
  alternates: { canonical: "/" },
  title: "STRATA — MATTER | Eau de Parfum",
  description: "Explore the three fragrances of MATTER, a fictional eau de parfum collection by STRATA.",
  openGraph: {
    url: "/",
    title: "STRATA — MATTER | Eau de Parfum",
    description: "An interactive study of three fictional fragrances in amber, mineral stone and volcanic glass.",
    type: "website",
    images: [{ url: "/assets/product-form-study.png", alt: "STRATA MATTER fragrance collection" }],
  },
  robots: { index: indexable, follow: indexable },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
