import type { NextConfig } from "next";
import { HTML_LIMITED_BOT_UA_RE } from "next/dist/shared/lib/router/utils/html-bots";

/** Uploaded CMS images are served from Supabase Storage (NEXT_PUBLIC_MEDIA_URL, e.g. https://<ref>.supabase.co). */
const mediaUrl = process.env.NEXT_PUBLIC_MEDIA_URL ? new URL(process.env.NEXT_PUBLIC_MEDIA_URL) : null;

/** The admin portal may frame /get-a-quote (Quote estimator → Preview); every other page stays same-origin only. */
const adminOrigin = process.env.NEXT_PUBLIC_ADMIN_URL ? new URL(process.env.NEXT_PUBLIC_ADMIN_URL).origin : null;

const nextConfig: NextConfig = {
  images: {
    // Local Supabase (127.0.0.1) only: Next refuses to optimise images from private IPs. Production media is on supabase.co.
    dangerouslyAllowLocalIP: !!mediaUrl && ["127.0.0.1", "localhost"].includes(mediaUrl.hostname),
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
  // Dev server only: extra hostnames (e.g. this machine's LAN IP, to test on a phone) allowed to load dev assets.
  // DEV_ALLOWED_ORIGINS=192.168.1.20 pnpm dev:website  (comma-separated, hostnames without scheme or port)
  allowedDevOrigins: process.env.DEV_ALLOWED_ORIGINS?.split(",").map((h) => h.trim()).filter(Boolean),
  // The admin portal lists the illustration library from this manifest (public, read-only data).
  poweredByHeader: false,
  // Next streams page metadata (<title>, description, robots, canonical) after </head> for any user agent not on its
  // HTML-limited list, and Googlebot is not on it. Google ignores a canonical outside <head>, so on-demand pages
  // (e.g. a guide published after the last build) showed "no user-declared canonical". Next's own list plus Googlebot
  // (built from the source so upgrades keep Next's list); matched case-insensitively. Trade-off: these bots get a
  // fresh render instead of the cached page (slightly slower for them, no change for visitors). See DR-001.
  htmlLimitedBots: new RegExp(`${HTML_LIMITED_BOT_UA_RE.source}|Googlebot`, "i"),
  async headers() {
    return [
      {
        // Baseline security headers on every response (no CSP yet: GA4 and Next's inline scripts need a nonce setup).
        source: "/:path*",
        headers: [
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
        ],
      },
      {
        source: "/:path((?!get-a-quote$).*)",
        headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }],
      },
      {
        source: "/get-a-quote",
        headers: [
          adminOrigin
            ? { key: "Content-Security-Policy", value: `frame-ancestors 'self' ${adminOrigin}` }
            : { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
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
