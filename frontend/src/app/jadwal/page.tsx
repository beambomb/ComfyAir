import type { Metadata } from "next";
import SleepView from "@/components/SleepView";

export const metadata: Metadata = {
  title: "Sleep - ComfyAir",
  description:
    "Track sleep duration against your daily target, weekly sleep debt projection, and AI sleep assistant.",
};

export default function JadwalPage() {
  return <SleepView />;
}
