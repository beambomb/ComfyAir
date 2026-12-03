import type { Metadata } from "next";
import Dashboard from "@/components/Dashboard";

export const metadata: Metadata = {
  title: "ComfyAir",
  description:
    "ComfyAir dashboard for machine-learning AC setpoint recommendations from live weather.",
};

export default function Home() {
  return <Dashboard />;
}
