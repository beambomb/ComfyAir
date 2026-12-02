import type { Metadata } from "next";
import SleepView from "@/components/SleepView";

export const metadata: Metadata = {
  title: "Jadwal Tidur - ComfyAir",
  description:
    "Jadwal tidur adaptif dengan kurva kenaikan suhu bertahap, estimasi penghematan listrik, dan analisis utang tidur.",
};

export default function JadwalPage() {
  return <SleepView />;
}
