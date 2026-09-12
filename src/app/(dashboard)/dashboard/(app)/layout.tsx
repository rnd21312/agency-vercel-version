import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { requireUser } from "@/lib/auth/dal";
import { visibleResources } from "@/lib/auth/permissions";

/**
 * Signed-in dashboard chrome.
 *
 * The guard here is convenience, not the security boundary: Next layouts do not
 * re-run for every navigation, and Server Actions bypass them entirely. Every
 * page and every mutation performs its own check through the DAL.
 */
export default async function DashboardAppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const allowed = visibleResources(user);

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <div className="hidden lg:flex">
        <DashboardSidebar allowed={allowed} role={user.role} />
      </div>
      <div className="min-w-0 flex-1">
        <DashboardHeader
          user={{ name: user.name, email: user.email, role: user.role }}
          allowed={allowed}
          role={user.role}
        />
        <main className="p-4 md:p-7">{children}</main>
      </div>
    </div>
  );
}
