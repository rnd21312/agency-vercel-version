import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://nawa.studio"),
  title: { default: "Nawa Studio — Brand & Digital", template: "%s — Nawa Studio" },
  description: "An independent bilingual brand and digital studio.",
};

/**
 * `viewport-fit=cover` is what makes `env(safe-area-inset-*)` return real values
 * on notched devices; without it the bottom navigation sits under the home
 * indicator.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f5f8" },
    { media: "(prefers-color-scheme: dark)", color: "#081120" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning><body><Providers>{children}</Providers></body></html>;
}
