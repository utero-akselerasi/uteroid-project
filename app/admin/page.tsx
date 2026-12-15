import { Suspense } from "react";
import AdminOverviewClient from "@/components/admin/AdminOverviewClient";
import { getInsights } from "@/lib/insights-source";

export const dynamic = "force-dynamic";

export default async function AdminHomePage() {
  const { insights, origin } = await getInsights();

  return (
    <Suspense fallback={null}>
      <AdminOverviewClient insightsCount={insights.length} insightsOrigin={origin} publicArticles={insights.slice(0, 4)} />
    </Suspense>
  );
}
