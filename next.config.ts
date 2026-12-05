import { withWorkflow } from "workflow/next";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  typedRoutes: true,
  experimental: {
    globalNotFound: true,
    useOffline: true,
    exposeTestingApiInProductionBuild: process.env.EXPOSE_TESTING_API === "1",
  },
  images: {
    // Illustration replacements receive new Convex Storage URLs.
    minimumCacheTTL: 31536000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.convex.cloud",
        pathname: "/api/storage/**",
      },
      {
        protocol: "https",
        hostname: "*.convex.site",
      },
    ],
  },
  serverExternalPackages: ["sharp", "@fal-ai/client"],
};

export default withWorkflow(withNextIntl(nextConfig));
