import { execSync } from "node:child_process";
import type { NextConfig } from "next";
import packageJson from "./package.json";

const SEMVER_TAG_PATTERN = /^v?(\d+\.\d+(?:\.\d+)?(?:-[0-9A-Za-z.-]+)?)$/;

function resolveGitTagVersion(): string | undefined {
  try {
    const raw = execSync("git tag --list --sort=-v:refname", {
      stdio: ["ignore", "pipe", "ignore"],
      encoding: "utf8",
    });
    for (const line of raw.split(/\r?\n/)) {
      const match = SEMVER_TAG_PATTERN.exec(line.trim());
      if (match) {
        return match[1];
      }
    }
  } catch {
    // Git metadata may be unavailable in shallow CI or container builds.
  }
  return undefined;
}

function normalizeVersion(value: string | undefined): string | undefined {
  const trimmed = value?.trim().replace(/^v/, "");
  if (!trimmed || trimmed === "dev") return undefined;
  return trimmed;
}

const appVersion =
  normalizeVersion(process.env.NEXT_PUBLIC_APP_VERSION) ||
  normalizeVersion(process.env.ICONFIGLY_VERSION) ||
  resolveGitTagVersion() ||
  packageJson.version.replace(/^v/, "");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  devIndicators: false,
  env: {
    NEXT_PUBLIC_APP_VERSION: appVersion,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
