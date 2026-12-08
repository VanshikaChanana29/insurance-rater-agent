/** @type {import('next').NextConfig} */
const nextConfig = {
  serverExternalPackages: ["pdfjs-dist", "xlsx"],
  experimental: { serverActions: { bodySizeLimit: "25mb" } },
};
export default nextConfig;
