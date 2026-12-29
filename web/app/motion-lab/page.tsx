import { notFound } from "next/navigation";
import CollectionExplorer from "./explorer";

export default function MotionLab() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <CollectionExplorer />;
}
