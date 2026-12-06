import { NextRequest, NextResponse } from "next/server";

function normalizeOrigin(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    return new URL(value.trim()).origin;
  } catch {
    return null;
  }
}

function isAllowedOrigin(request: NextRequest, origin: string): boolean {
  const normalized = normalizeOrigin(origin);
  if (!normalized) return false;

  // Same-origin requests (the web app calling its own API) are always allowed.
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (host && new URL(normalized).host === host) return true;
  if (normalized === request.nextUrl.origin) return true;

  const allowed = [
    process.env.APP_ORIGIN || "http://localhost:3000",
    // Netlify-provided site URLs (production, deploy previews, branch deploys).
    process.env.URL,
    process.env.DEPLOY_PRIME_URL,
    process.env.DEPLOY_URL,
    ...(process.env.CORS_ALLOWED_ORIGINS || "").split(","),
  ]
    .map(normalizeOrigin)
    .filter((value): value is string => Boolean(value));

  return allowed.includes(normalized);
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
  if (isApiRequest && origin) {
    if (!isAllowedOrigin(request, origin)) {
      return NextResponse.json({ error: { code: "ORIGIN_DENIED", message: "Origin is not allowed" } }, { status: 403 });
    }
    if (request.method === "OPTIONS") {
      return new NextResponse(null, {
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": origin,
          "Access-Control-Allow-Credentials": "true",
          "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type, X-Request-Id",
          "Access-Control-Max-Age": "600",
          Vary: "Origin",
        },
      });
    }
    const response = NextResponse.next();
    response.headers.set("Access-Control-Allow-Origin", origin);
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
