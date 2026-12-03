import type { Metadata } from "next";
import AdminView from "@/components/AdminView";

export const metadata: Metadata = {
  title: "Admin - ComfyAir",
  description:
    "ComfyAir administrator console for monitoring user energy logs and managing registered accounts.",
};

export default function AdminPage() {
  return <AdminView />;
}
