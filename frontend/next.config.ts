import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const isDev = process.env.NODE_ENV === "development";
// Django runserver, for `pnpm dev` only.
const DEV_API_ORIGIN = process.env.DEV_API_ORIGIN ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  // Production is a static export (`out/`) served by nginx, which also proxies /api to
  // Django. No Node server runs in production: no proxy/middleware, cookies(), rewrites or
  // dynamic routes without generateStaticParams. Detail pages use ?id= query params.
  output: isDev ? undefined : "export",
  trailingSlash: true, // /dashboard/ -> out/dashboard/index.html, simple for nginx
  images: { unoptimized: true }, // image optimization needs a server
  // Dev only: proxy the API so the browser sees ONE origin, exactly like nginx in production.
  // That keeps the Django session cookie and CSRF working without CORS.
  ...(isDev && {
    // With trailingSlash the slash must be in both source and destination; otherwise it is
    // stripped and Django (APPEND_SLASH) answers POSTs with a 500 and GETs with a 301.
    rewrites: async () => [
      { source: "/api/:path*/", destination: `${DEV_API_ORIGIN}/api/:path*/` },
      { source: "/admin/:path*/", destination: `${DEV_API_ORIGIN}/admin/:path*/` },
      { source: "/admin/", destination: `${DEV_API_ORIGIN}/admin/` },
      // Uploaded website photos (Django serves them in development; nginx in production).
      { source: "/media/:path*", destination: `${DEV_API_ORIGIN}/media/:path*` },
    ],
  }),
};

export default withNextIntl(nextConfig);
