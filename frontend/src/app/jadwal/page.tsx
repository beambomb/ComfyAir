import type { Metadata } from "next";
import SleepView from "@/components/SleepView";

export const metadata: Metadata = {
  title: "Utang Tidur - ComfyAir",
  description:
    "Pantau kecukupan durasi tidur terhadap target harian, proyeksi utang tidur mingguan, dan asisten AI.",
};

export default function JadwalPage() {
  return <SleepView />;
}
