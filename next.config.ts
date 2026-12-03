import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  experimental: {
    serverActions: {
      // Invoice OCR, expense receipts, and cash vouchers allow up to 10MB in BN-new-life-pharmacy
      bodySizeLimit: "12mb",
    },
  },
};

export default nextConfig;
