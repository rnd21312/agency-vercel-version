"use client";

import Link from "next/link";
import { Bell, Command, Menu, Plus } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";

export function DashboardHeader() {
  return <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-canvas/90 px-4 backdrop-blur-xl md:px-7"><div className="flex items-center gap-3"><button className="lg:hidden" aria-label="Open dashboard navigation"><Menu className="size-5" /></button><button className="flex h-9 min-w-48 items-center gap-2 rounded-lg border border-line px-3 text-sm text-muted"><Command className="size-4" /><span>Search anything</span><kbd className="ms-auto text-[10px]">⌘K</kbd></button></div><div className="flex items-center gap-1"><Button asChild size="sm" variant="signal"><Link href="/dashboard/portfolio/new"><Plus className="size-4" />Create</Link></Button><ThemeToggle /><button className="grid size-10 place-items-center rounded-full hover:bg-ink/5" aria-label="Notifications"><Bell className="size-4" /></button><div className="ms-2 grid size-8 place-items-center rounded-full bg-mist text-xs font-bold text-[#121116]">RK</div></div></header>;
}

