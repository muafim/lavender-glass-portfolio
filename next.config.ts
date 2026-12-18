import type { NextConfig } from "next";

const config: NextConfig = {
  devIndicators: false,
  poweredByHeader: false,
  // Static rendering requires inline Next.js bootstrap scripts. Restrict the remaining sources.
  async headers() {
    const dev = process.env.NODE_ENV === "development";
    const policy = [
      "default-src 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
      "form-action 'self'", "img-src 'self' data:", "font-src 'self'", "style-src 'self' 'unsafe-inline'",
      "script-src 'self' 'unsafe-inline'" + (dev ? " 'unsafe-eval'" : ""),
      "connect-src 'self'" + (dev ? " ws: wss:" : ""),
    ].join("; ");
    return [
      {source:"/:path*",headers:[
        {key:"Content-Security-Policy", value:policy},
        {key:"X-Content-Type-Options", value:"nosniff"},
        {key:"X-Frame-Options", value:"DENY"},
        {key:"Referrer-Policy", value:"strict-origin-when-cross-origin"},
        {key:"Permissions-Policy", value:"camera=(), microphone=(), geolocation=()"},
      ]},
      {source:"/api/:path*", headers:[{key:"Cache-Control",value:"no-store"}]},
      {source:"/images/:path*",headers:[{key:"Cache-Control",value:"public, max-age=86400"}]},
      {source:"/logos/:path*",headers:[{key:"Cache-Control",value:"public, max-age=86400"}]},
    ];
  },
  turbopack: { root: process.cwd() },
};

export default config;
