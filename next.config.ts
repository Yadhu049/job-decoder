import type { NextConfig } from "next";

// Security headers, following the "Without Nonces" setup in Next's CSP guide
// (nonces would force every page to render per request and undo the static pages).
// React already escapes all text, so the CSP is a second line of defence: it limits
// where scripts, styles and fonts may come from, and stops other sites framing ours.
const isDev = process.env.NODE_ENV === "development";

const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`, // Next's inline bootstrap + the mode script
  "style-src 'self' 'unsafe-inline' https://api.fontshare.com", // General Sans stylesheet
  "font-src 'self' https://cdn.fontshare.com", // General Sans files (Geist Mono is self-hosted)
  "img-src 'self' data: blob:",
  `connect-src 'self'${isDev ? " ws: wss:" : ""}`, // our own API; dev hot reload uses a websocket
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'", // no one may embed JobDecoder in a frame (clickjacking)
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" }, // older browsers' version of frame-ancestors
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  devIndicators: false, // hide the dev-only "N" badge (errors still show)
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
