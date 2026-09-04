"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BriefcaseBusiness, FileText, Gauge, Images, Inbox, LayoutTemplate, Search, Settings, Users, UsersRound } from "lucide-react";
import { cn } from "@/lib/utils";

const items = [
  ["Overview", "", Gauge], ["Portfolio", "portfolio", BriefcaseBusiness], ["Posts", "posts", FileText], ["Pages", "pages", LayoutTemplate], ["Media", "media", Images], ["Clients", "clients", UsersRound], ["Team", "team", Users], ["Leads", "leads", Inbox], ["SEO", "seo", Search], ["Analytics", "analytics", BarChart3], ["Settings", "settings", Settings],
] as const;

export function DashboardSidebar() {
  const pathname = usePathname();
  return <aside className="hidden w-64 shrink-0 border-e border-white/10 bg-[#111116] p-4 text-white lg:block"><div className="px-3 py-5 text-xl font-semibold tracking-[-.06em]">nawa<span className="text-signal">●</span><span className="ms-2 text-xs font-normal tracking-normal text-white/40">CMS</span></div><nav className="mt-5 space-y-1">{items.map(([label, path, Icon]) => { const href = `/dashboard${path ? `/${path}` : ""}`; const active = pathname === href; return <Link key={label} href={href} className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/60 transition hover:bg-white/8 hover:text-white", active && "bg-white/10 text-white")}><Icon className="size-4" />{label}</Link>; })}</nav><div className="mt-10 rounded-lg border border-white/10 p-3 text-xs text-white/50"><p className="font-semibold text-white">Demo workspace</p><p className="mt-1 leading-relaxed">Connect auth and the database adapter before production.</p></div></aside>;
}

