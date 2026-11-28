import { NextResponse } from "next/server";

const API_BASE_URL = process.env.API_URL || "http://127.0.0.1:8080";

/**
 * Proxies liveness and running version metadata from iconfigly-api to the client shell.
 */
export async function GET() {
  const fallbackVersion = (process.env.NEXT_PUBLIC_APP_VERSION || "1.0.0").replace(/^v/, "");

  try {
    const upstreamRes = await fetch(`${API_BASE_URL}/health`, {
      method: "GET",
      cache: "no-store",
    });

    if (!upstreamRes.ok) {
      return NextResponse.json(
        { status: "degraded", service: "iconfigly-api", version: fallbackVersion },
        { status: upstreamRes.status }
      );
    }

    const payload = (await upstreamRes.json()) as {
      status?: string;
      service?: string;
      version?: string;
    };

    const rawVersion = payload.version?.trim();
    const resolvedVersion =
      rawVersion && rawVersion !== "dev" ? rawVersion.replace(/^v/, "") : fallbackVersion;

    return NextResponse.json({
      status: payload.status || "ok",
      service: payload.service || "iconfigly-api",
      version: resolvedVersion,
    });
  } catch {
    return NextResponse.json(
      { status: "offline", service: "iconfigly-web", version: fallbackVersion },
      { status: 503 }
    );
  }
}
