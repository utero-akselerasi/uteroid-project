import InsightsManagerClient from "@/components/admin/InsightsManagerClient";
import { getInsights } from "@/lib/insights-source";

export const dynamic = "force-dynamic";

export default async function AdminInsightsPage() {
  const { insights, origin } = await getInsights();
  return <InsightsManagerClient publicArticles={insights} articleSource={origin} />;
}
