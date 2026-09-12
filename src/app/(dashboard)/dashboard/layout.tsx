import type { Metadata } from "next";
import { Toaster } from "sonner";

/**
 * Dashboard root. Deliberately chrome-free so the login screen can render
 * without a sidebar; the signed-in chrome lives in the `(app)` group.
 */
export const metadata: Metadata = {
  // Belt and braces alongside robots.ts: the CMS must never be indexed.
  robots: { index: false, follow: false, nocache: true },
  title: { default: "Nawa CMS", template: "%s · Nawa CMS" },
};

export default function DashboardRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      {/* One toaster for the whole CMS. Every action reports its real outcome
          through it, so it must exist on the login screen too. */}
      <Toaster
        position="bottom-center"
        closeButton
        toastOptions={{
          classNames: {
            toast: "border border-line bg-surface text-ink",
            description: "text-muted",
            error: "border-danger/40",
            success: "border-success/40",
          },
        }}
      />
    </>
  );
}
