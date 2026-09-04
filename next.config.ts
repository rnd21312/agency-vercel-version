import type { NextConfig } from "next";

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
};

export default nextConfig;
