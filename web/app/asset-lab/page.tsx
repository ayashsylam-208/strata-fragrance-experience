import { notFound } from "next/navigation";
import AssetLab from "../asset-lab";

export const metadata = { title: "Asset Lab · STRATA — MATTER" };

export default function LabPage() {
  if (process.env.NODE_ENV !== "development") notFound();

  return <AssetLab />;
}
