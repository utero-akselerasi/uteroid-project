import ProjectEditorPageClient from "@/components/admin/ProjectEditorPageClient";

export const dynamic = "force-dynamic";

export default async function AdminProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProjectEditorPageClient id={id} />;
}
