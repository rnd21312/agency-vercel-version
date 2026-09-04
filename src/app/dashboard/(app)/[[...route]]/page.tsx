import { DashboardScreen } from "@/components/dashboard/dashboard-screen";

export default async function DashboardPage({ params }: { params: Promise<{ route?: string[] }> }) {
  const { route = [] } = await params;
  return <DashboardScreen section={route[0] || "overview"} rest={route.slice(1)} />;
}

