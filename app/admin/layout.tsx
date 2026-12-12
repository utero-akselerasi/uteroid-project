import type { Metadata } from "next";
import { AdminProvider } from "@/components/admin/AdminContext";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Utero CMS — Admin Dashboard",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminProvider>{children}</AdminProvider>;
}
