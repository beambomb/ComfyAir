import type { Metadata } from "next";
import SavingsView from "@/components/SavingsView";

export const metadata: Metadata = {
  title: "Savings - ComfyAir",
  description:
    "Estimated electricity cost savings based on AC capacity, nightly hours, and electricity tariff.",
};

export default function PenghematanPage() {
  return <SavingsView />;
}
