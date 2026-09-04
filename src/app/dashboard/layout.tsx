import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen bg-canvas text-ink"><DashboardSidebar /><div className="min-w-0 flex-1"><DashboardHeader /><main className="p-4 md:p-7">{children}</main></div></div>;
}

