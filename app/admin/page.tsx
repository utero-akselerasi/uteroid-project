import { Suspense } from "react";
import AdminOverviewClient from "@/components/admin/AdminOverviewClient";

export const dynamic = "force-dynamic";

export default function AdminHomePage() {
  return (
    <Suspense fallback={null}>
      <AdminOverviewClient />
    </Suspense>
  );
}
