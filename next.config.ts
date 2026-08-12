import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Silences Turbopack's lockfile-root warning — this project sits inside
  // a parent folder that isn't itself a git repo alongside sibling projects.
  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;
