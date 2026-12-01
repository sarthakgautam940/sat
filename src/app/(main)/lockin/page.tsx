import type { Metadata } from "next";
import { LockinView } from "@/components/LockinView";

export const metadata: Metadata = { title: "Lock-in" };

export default function LockinPage() {
  return <LockinView />;
}
