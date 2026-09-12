import { networkInterfaces } from "node:os";

import type { NextConfig } from "next";

/**
 * Every LAN address this machine currently answers on.
 *
 * Next blocks cross-origin requests to dev-only assets, and "cross-origin"
 * includes reaching the dev server by its LAN IP instead of `localhost`. The
 * symptom is not an error page: the HTML renders, then the client chunks and
 * the HMR socket are refused, so nothing hydrates - which looks like "the
 * dashboard does not load" when you open it from a phone.
 *
 * Detected rather than hard-coded, because a DHCP lease changes and a stale
 * literal in this file would silently stop working.
 */
function localNetworkOrigins(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((net) => net && net.family === "IPv4" && !net.internal)
    .map((net) => net!.address);
}

/**
 * Content Security Policy.
 *
 * `'unsafe-inline'` on styles is required: Next injects inline `<style>` for
 * critical CSS and `next/image` sets inline styles on the element. Scripts do
 * NOT get `'unsafe-inline'` in production — the nonce-less inline bootstrap
 * Next emits is covered by `'strict-dynamic'` in modern browsers, and
 * `'unsafe-eval'` is allowed only in development, where React Refresh needs it.
 *
 * `frame-ancestors 'none'` is the modern replacement for X-Frame-Options and
 * is what actually stops clickjacking of the CMS.
 */
function contentSecurityPolicy(isDev: boolean): string {
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", ...(isDev ? ["'unsafe-eval'", "'unsafe-inline'"] : ["'unsafe-inline'"])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "media-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    // Plausible is the only third party the app talks to, and only when set up.
    //
    // `blob:` and `data:` are required by three.js: the USD loader unpacks the
    // texture out of the .usdz into an object URL and reads it back with
    // ImageBitmapLoader, which is a `fetch()` and therefore governed by
    // connect-src, not img-src. Without them the range renders untextured
    // white. Neither widens network egress - both can only address bytes the
    // page already holds.
    "connect-src": [
      "'self'",
      "blob:",
      "data:",
      "https://plausible.io",
      ...(isDev ? ["ws:"] : []),
    ],
    "frame-src": ["'none'"],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
  };

  // Production only, for the same reason HSTS is below. Browsers exempt
  // `localhost` from this directive but NOT a LAN IP, so in development it
  // rewrites every asset on http://192.168.x.x to https:// and the dev server
  // — which speaks plain HTTP — fails them all, serving an unstyled page to
  // anyone testing from a phone on the local network.
  if (!isDev) directives["upgrade-insecure-requests"] = [];

  return Object.entries(directives)
    .map(([key, values]) => (values.length ? `${key} ${values.join(" ")}` : key))
    .join("; ");
}

const nextConfig: NextConfig = {
  /* The dev-only badge sits over the bottom bar on a phone, where it reads as a
     stray control in the navigation. Nothing about it ships. */
  devIndicators: false,
  // Dev-only setting; it has no effect on a production build.
  allowedDevOrigins: localNetworkOrigins(),

  /**
   * Native and WASM packages must not be bundled. PGlite in particular loads
   * its WASM build through Node's fs APIs and breaks when Turbopack rewrites
   * those paths ("The path argument must be of type string ... Received an
   * instance of URL"). argon2 and sharp are native addons; pg opens sockets.
   */
  serverExternalPackages: ["@electric-sql/pglite", "pg", "@node-rs/argon2", "sharp"],

  images: {
    remotePatterns: [{ protocol: "https", hostname: "images.unsplash.com" }],
  },

  // Do not advertise the framework to every scanner on the internet.
  poweredByHeader: false,

  async headers() {
    const isDev = process.env.NODE_ENV !== "production";
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy(isDev) },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
          },
          // Also TLS-only: browsers ignore COOP on an untrustworthy origin and
          // log an error for it, which is just noise in a LAN dev session.
          ...(isDev ? [] : [{ key: "Cross-Origin-Opener-Policy", value: "same-origin" }]),
          // HSTS is only meaningful over TLS, and would lock a developer out of
          // http://localhost, so it is production-only.
          ...(isDev
            ? []
            : [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
              ]),
        ],
      },
      {
        // Uploaded files are served from the app in the local driver. Never let
        // a browser sniff one into something executable.
        source: "/uploads/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Content-Disposition", value: "inline" },
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
    ];
  },
};

export default nextConfig;
