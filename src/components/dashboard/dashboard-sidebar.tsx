"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  BriefcaseBusiness,
  FileText,
  Gauge,
  Images,
  Inbox,
  MessageSquareQuote,
  Search,
  Settings,
  Shuffle,
  Sparkles,
  UserCog,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { ROLE_LABELS, type Resource } from "@/lib/auth/permissions";
import type { Role } from "@/db/schema";

type NavItem = {
  label: string;
  path: string;
  icon: LucideIcon;
  /** Hidden unless the signed-in user may read this resource. */
  resource?: Resource;
};

/**
 * Navigation is permission-filtered so nobody is shown a section that will
 * reject them. The generic WordPress-style "Pages" module was removed: the
 * public site's Home / Work / Services / Studio / Insights / Contact routes are
 * first-class application routes with their own structured content, not rows in
 * a page table.
 */
const GROUPS: { heading: string; items: NavItem[] }[] = [
  {
    heading: "Overview",
    items: [{ label: "Dashboard", path: "", icon: Gauge }],
  },
  {
    heading: "Content",
    items: [
      { label: "Portfolio", path: "portfolio", icon: BriefcaseBusiness, resource: "project" },
      { label: "Insights", path: "posts", icon: FileText, resource: "post" },
      { label: "Services", path: "services", icon: Sparkles, resource: "service" },
      { label: "Media", path: "media", icon: Images, resource: "media" },
    ],
  },
  {
    heading: "Studio",
    items: [
      { label: "Team", path: "team", icon: Users, resource: "team" },
      { label: "Clients", path: "clients", icon: UsersRound, resource: "client" },
      { label: "Testimonials", path: "testimonials", icon: MessageSquareQuote, resource: "testimonial" },
      { label: "FAQs", path: "faqs", icon: MessageSquareQuote, resource: "faq" },
    ],
  },
  {
    heading: "Operations",
    items: [
      { label: "Leads", path: "leads", icon: Inbox, resource: "lead" },
      { label: "SEO", path: "seo", icon: Search, resource: "seo" },
      { label: "Redirects", path: "redirects", icon: Shuffle, resource: "redirect" },
      { label: "Analytics", path: "analytics", icon: BarChart3, resource: "analytics" },
    ],
  },
  {
    heading: "Administration",
    items: [
      { label: "Users", path: "users", icon: UserCog, resource: "user" },
      { label: "Settings", path: "settings", icon: Settings, resource: "settings" },
    ],
  },
];

export function DashboardSidebar({
  allowed,
  role,
  onNavigate,
}: {
  allowed: Resource[];
  role: Role;
  /** Lets the mobile drawer close itself after a link is followed. */
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const permitted = new Set(allowed);

  const groups = GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => !item.resource || permitted.has(item.resource)),
  })).filter((group) => group.items.length > 0);

  return (
    <aside className="flex w-64 shrink-0 flex-col border-e border-on-brand/10 bg-brand p-4 text-on-brand">
      <div className="px-3 py-5 text-xl font-semibold tracking-[-.06em]">
        nawa<span className="text-signal">.</span>
        <span className="ms-2 text-xs font-normal tracking-normal text-on-brand/60">CMS</span>
      </div>

      <nav aria-label="Dashboard sections" className="mt-4 flex-1 space-y-6 overflow-y-auto">
        {groups.map((group) => (
          <div key={group.heading}>
            <h2 className="px-3 pb-2 text-[10px] uppercase tracking-[.2em] text-on-brand/50">
              {group.heading}
            </h2>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const href = `/dashboard${item.path ? `/${item.path}` : ""}`;
                const active =
                  pathname === href || (item.path !== "" && pathname.startsWith(`${href}/`));
                const Icon = item.icon;
                return (
                  <li key={item.label}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-on-brand/70 transition hover:bg-on-brand/10 hover:text-on-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal",
                        active && "bg-accent/20 text-on-brand",
                      )}
                    >
                      <Icon className="size-4 shrink-0" aria-hidden />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <p className="mt-6 rounded-lg border border-on-brand/10 px-3 py-2 text-[11px] text-on-brand/60">
        Signed in as <span className="text-on-brand">{ROLE_LABELS[role].en}</span>
      </p>
    </aside>
  );
}
