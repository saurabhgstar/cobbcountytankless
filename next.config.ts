import type { NextConfig } from "next";
const config: NextConfig = {
  trailingSlash: true,
  poweredByHeader: false,
  reactStrictMode: true,
  serverExternalPackages: ["sharp", "mysql2", "nodemailer"],
  experimental: { proxyClientMaxBodySize: "60mb" },
};
export default config;
