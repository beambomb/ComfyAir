import type { Metadata } from "next";
import AdminView from "@/components/AdminView";

export const metadata: Metadata = {
  title: "Admin - ComfyAir",
  description:
    "Panel administrator ComfyAir untuk memantau log penghematan pengguna dan mengelola akun terdaftar.",
};

export default function AdminPage() {
  return <AdminView />;
}
