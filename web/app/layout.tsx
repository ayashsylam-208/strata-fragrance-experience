import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: "STRATA — MATTER | Eau de Parfum",
  description: "Explore the three fragrances of MATTER, a fictional eau de parfum collection by STRATA.",
  openGraph: {
    title: "STRATA — MATTER | Eau de Parfum",
    description: "An interactive study of three fictional fragrances in amber, mineral stone and volcanic glass.",
    type: "website",
    images: [{ url: "/assets/product-form-study.png", alt: "STRATA MATTER fragrance collection" }],
  },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
