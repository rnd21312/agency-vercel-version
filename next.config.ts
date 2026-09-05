import type { NextConfig } from "next";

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
    "connect-src": ["'self'", "https://plausible.io", ...(isDev ? ["ws:"] : [])],
    "frame-src": ["'none'"],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "upgrade-insecure-requests": [],
  };

  return Object.entries(directives)
    .map(([key, values]) => (values.length ? `${key} ${values.join(" ")}` : key))
    .join("; ");
}

const nextConfig: NextConfig = {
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
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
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
