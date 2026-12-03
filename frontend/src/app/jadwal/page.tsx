import type { Metadata } from "next";
import SleepView from "@/components/SleepView";

export const metadata: Metadata = {
  title: "Sleep - ComfyAir",
  description:
    "Track sleep duration against your daily target, sleep readiness score, and weekly sleep debt projection.",
};

export default function JadwalPage() {
  return <SleepView />;
}
