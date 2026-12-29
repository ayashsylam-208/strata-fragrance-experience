import "@fontsource/cormorant-garamond/latin-400.css";
import "@fontsource/cormorant-garamond/latin-400-italic.css";
import { notFound } from "next/navigation";
import CreativeHero from "../creative-hero";

export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <CreativeHero />;
}
