import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Readex_Pro, Space_Grotesk } from "next/font/google";

import "./globals.css";
import { Providers } from "@/components/providers";
import { direction, isLocale } from "@/lib/i18n";

/**
 * Typeface pairing.
 *
 * Space Grotesk gives Latin copy a technical, futuristic voice without hurting
 * body readability. Readex Pro supplies the requested contemporary Arabic
 * voice while preserving correct joins and a complete Arabic character set.
 *
 * `next/font` self-hosts both, so there is no render-blocking request to
 * Google, no layout shift (`display: swap` with a matched fallback), and no
 * third-party connection from the visitor's browser.
 */
const latin = Space_Grotesk({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-latin",
  weight: ["400", "500", "600", "700"],
});

const arabic = Readex_Pro({
  subsets: ["arabic"],
  display: "swap",
  variable: "--font-arabic",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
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

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // The locale is published by proxy.ts. Setting `dir` here rather than on an
  // inner <div> is what makes RTL correct for portalled UI - dialogs, dropdown
  // menus and sheets are rendered into <body>, outside any wrapper element, so
  // a `dir` on a wrapper never reaches them.
  const requestHeaders = await headers();
  const header = requestHeaders.get("x-nawa-locale") ?? "en";
  const locale = isLocale(header) ? header : "en";
  const dir = direction(locale);

  return (
    <html
      lang={locale}
      dir={dir}
      data-scroll-behavior="smooth"
      className={`${latin.variable} ${arabic.variable}`}
      suppressHydrationWarning
    >
      <body>
        <Providers dir={dir}>{children}</Providers>
      </body>
    </html>
  );
}
