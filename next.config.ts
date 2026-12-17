import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  images: {
    // The only image is the GitHub avatar, which GitHub already serves at the
    // requested size, so there's no need for an image optimization service.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "avatars.githubusercontent.com",
      },
    ],
  },
};

export default nextConfig;

// Makes Cloudflare bindings (D1) available to `next dev`.
initOpenNextCloudflareForDev();
