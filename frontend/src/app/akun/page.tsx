import type { Metadata } from "next";
import AccountView from "@/components/AccountView";

export const metadata: Metadata = {
  title: "Account - ComfyAir",
  description:
    "User profile, AC preferences, and live network, cloud, and machine learning diagnostics.",
};

export default function AkunPage() {
  return <AccountView />;
}
