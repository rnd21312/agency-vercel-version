"use client";

import Link from "next/link";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { LogOut, Menu, UserRound, X } from "lucide-react";

import { ThemeToggle } from "@/components/theme-toggle";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { logoutAction } from "@/lib/actions/auth";
import { ROLE_LABELS, type Resource } from "@/lib/auth/permissions";
import type { Role } from "@/db/schema";

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

/**
 * Every control here performs a real action. The demo search field and
 * notification bell were removed rather than left as decoration; they return
 * once the command palette and notification feed are backed by real queries.
 */
export function DashboardHeader({
  user,
  allowed,
  role,
}: {
  user: { name: string; email: string; role: Role };
  allowed: Resource[];
  role: Role;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-line bg-canvas/90 px-4 backdrop-blur-xl md:px-7">
      <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <Dialog.Trigger asChild>
          <button
            type="button"
            aria-label="Open dashboard navigation"
            className="grid size-10 place-items-center rounded-lg hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal lg:hidden dark:hover:bg-white/10"
          >
            <Menu className="size-5" aria-hidden />
          </button>
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 lg:hidden" />
          <Dialog.Content className="fixed inset-y-0 start-0 z-50 lg:hidden">
            <Dialog.Title className="sr-only">Dashboard navigation</Dialog.Title>
            <div className="relative h-full">
              <Dialog.Close
                aria-label="Close navigation"
                className="absolute end-3 top-4 z-10 grid size-9 place-items-center rounded-lg text-on-brand/70 hover:bg-on-brand/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
              >
                <X className="size-5" aria-hidden />
              </Dialog.Close>
              <DashboardSidebar
                allowed={allowed}
                role={role}
                onNavigate={() => setMobileOpen(false)}
              />
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <div className="ms-auto flex items-center gap-1">
        <ThemeToggle />

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              type="button"
              className="ms-2 flex items-center gap-2 rounded-full py-1 pe-2 ps-1 hover:bg-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal dark:hover:bg-white/10"
            >
              <span
                aria-hidden
                className="grid size-8 place-items-center rounded-full bg-accent-soft text-xs font-bold text-ink"
              >
                {initials(user.name)}
              </span>
              <span className="sr-only">Account menu for {user.name}</span>
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={8}
              className="z-50 min-w-56 rounded-xl border border-line bg-canvas p-1.5 text-ink shadow-lg"
            >
              <div className="px-3 py-2">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-muted">{user.email}</p>
                <p className="mt-1 text-[11px] uppercase tracking-[.16em] text-muted">
                  {ROLE_LABELS[user.role].en}
                </p>
              </div>
              <DropdownMenu.Separator className="my-1 h-px bg-line" />
              <DropdownMenu.Item asChild>
                <Link
                  href="/dashboard/profile"
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none data-[highlighted]:bg-ink/5 dark:data-[highlighted]:bg-white/10"
                >
                  <UserRound className="size-4" aria-hidden />
                  Your profile
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="my-1 h-px bg-line" />
              {/*
                A real POST, so signing out revokes the session row server-side.
                The form must be the *parent* of the menu item, and `onSelect`
                must be prevented: Radix closes the menu on select, which
                unmounts a nested form before the submit is dispatched.
              */}
              <form action={logoutAction}>
                <DropdownMenu.Item asChild onSelect={(event) => event.preventDefault()}>
                  <button
                    type="submit"
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-start text-sm outline-none data-[highlighted]:bg-ink/5 dark:data-[highlighted]:bg-white/10"
                  >
                    <LogOut className="size-4" aria-hidden />
                    Sign out
                  </button>
                </DropdownMenu.Item>
              </form>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}
