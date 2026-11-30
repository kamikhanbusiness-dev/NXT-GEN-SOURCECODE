import type { NextConfig } from "next";

/** Uploaded CMS images are served from Supabase Storage (NEXT_PUBLIC_MEDIA_URL, e.g. https://<ref>.supabase.co). */
const mediaUrl = process.env.NEXT_PUBLIC_MEDIA_URL ? new URL(process.env.NEXT_PUBLIC_MEDIA_URL) : null;

const nextConfig: NextConfig = {
  images: {
    remotePatterns: mediaUrl
      ? [
          {
            protocol: mediaUrl.protocol.replace(":", "") as "http" | "https",
            hostname: mediaUrl.hostname,
            port: mediaUrl.port,
            pathname: "/storage/v1/object/public/**",
          },
        ]
      : [],
  },
  // The admin portal lists the illustration library from this manifest (public, read-only data).
  async headers() {
    return [
      {
        source: "/illustrations/:file*",
        headers: [
          { key: "Access-Control-Allow-Origin", value: "*" },
          { key: "Cache-Control", value: "public, max-age=300, stale-while-revalidate=86400" },
          { key: "Content-Security-Policy", value: "default-src 'none'; style-src 'unsafe-inline'; sandbox" },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    agentUpgrade: "security",
    // Browser tabs re-check prerendered pages after 30 s (default 5 min), so CMS edits show up on
    // in-site navigation quickly. Pages stay cached on the server; this only affects the client cache.
    staleTimes: { static: 30 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
