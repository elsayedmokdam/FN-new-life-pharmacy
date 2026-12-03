import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    staleTimes: {
      // Reuse recently visited dynamic pages instantaneously during navigation;
      // financially critical views (Daily Closing, Active Shift, Sales Returns)
      // always force live client revalidation (`staleTimeMs: 0`) on mount.
      dynamic: 30,
      static: 180,
    },
    serverActions: {
      // Invoice OCR, expense receipts, and cash vouchers allow up to 10MB in BN-new-life-pharmacy
      bodySizeLimit: "12mb",
    },
  },
};

export default nextConfig;
