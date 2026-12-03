import type { Metadata } from "next";
import LoginView from "@/components/LoginView";

export const metadata: Metadata = {
  title: "Sign In - ComfyAir",
  description:
    "Sign in or create a ComfyAir account to save AC preferences, personal calibration, and energy savings logs.",
};

export default function LoginPage() {
  return <LoginView />;
}
