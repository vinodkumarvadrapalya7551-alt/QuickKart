import { NextRequest, NextResponse } from "next/server";

function normalizeOrigin(value: string): string | undefined {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : undefined;
  } catch {
    return undefined;
  }
}

function getAllowedOrigins(): Set<string> {
  const vercelOrigins = [
    process.env.VERCEL_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]
    .filter((value): value is string => Boolean(value))
    .map((value) => normalizeOrigin(value.includes("://") ? value : `https://${value}`));

  return new Set(
    [
      process.env.APP_ORIGIN || "http://localhost:3000",
      ...(process.env.CORS_ALLOWED_ORIGINS || "").split(",").map((value) => value.trim()).filter(Boolean),
      ...vercelOrigins,
    ]
      .map((value) => (value ? normalizeOrigin(value) : undefined))
      .filter((value): value is string => Boolean(value)),
  );
}

export function proxy(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    const forwardedProtocol = request.headers.get("x-forwarded-proto");
    if (request.nextUrl.protocol !== "https:" && forwardedProtocol !== "https") {
      const httpsUrl = request.nextUrl.clone();
      httpsUrl.protocol = "https:";
      return NextResponse.redirect(httpsUrl, 308);
    }
  }

  const isApiRequest = request.nextUrl.pathname.startsWith("/api/");
  const origin = request.headers.get("origin");
  if (isApiRequest && origin !== null) {
    const requestOrigin = normalizeOrigin(origin);
    if (!requestOrigin || !getAllowedOrigins().has(requestOrigin)) {
      return NextResponse.json({ error: { code: "ORIGIN_DENIED", message: "Origin is not allowed" } }, { status: 403 });
    }
    if (request.method === "OPTIONS") {
      return new NextResponse(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": requestOrigin,
          "Access-Control-Allow-Credentials": "true",
          "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, X-Request-Id",
          "Access-Control-Max-Age": "600",
          Vary: "Origin",
        },
      });
    }
    const response = NextResponse.next();
    response.headers.set("Access-Control-Allow-Origin", requestOrigin);
    response.headers.set("Access-Control-Allow-Credentials", "true");
    response.headers.set("Vary", "Origin");
    return response;
  }
  if (isApiRequest && request.method === "OPTIONS") return new NextResponse(null, { status: 204 });
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
