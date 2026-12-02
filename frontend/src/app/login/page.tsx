import type { Metadata } from "next";
import LoginView from "@/components/LoginView";

export const metadata: Metadata = {
  title: "Masuk - ComfyAir",
  description:
    "Masuk atau buat akun ComfyAir untuk menyimpan preferensi AC, kalibrasi suhu personal, dan riwayat penghematan listrik.",
};

export default function LoginPage() {
  return <LoginView />;
}
