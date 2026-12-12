import { Suspense } from "react";
import ProjectsListClient from "@/components/admin/ProjectsListClient";

export const dynamic = "force-dynamic";

export default function AdminProjectsPage() {
  return (
    <Suspense fallback={null}>
      <ProjectsListClient />
    </Suspense>
  );
}
