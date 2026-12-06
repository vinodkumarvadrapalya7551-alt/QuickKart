import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { clearSessionCookie } from "@/lib/auth/session";
import { getRedis } from "@/lib/redis";

const COOKIE_NAME = "quickkart_session";

export async function POST() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  let sessionId: string | undefined;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET), {
        algorithms: ["HS256"],
        issuer: "quickkart",
        audience: "quickkart-web",
      });
      if (typeof payload.jti === "string") sessionId = payload.jti;
    } catch {
      // An invalid or expired session still needs its browser cookie cleared.
    }
  }
  let revokeFailed = false;
  if (sessionId) {
    try {
      await getRedis().del(`session:${sessionId}`);
    } catch {
      revokeFailed = true;
    }
  }
  const response = NextResponse.json(
    revokeFailed
      ? { error: { code: "SESSION_STORE_UNAVAILABLE", message: "Session could not be revoked; try again" } }
      : { ok: true },
    { status: revokeFailed ? 503 : 200 },
  );
  clearSessionCookie(response);
  return response;
}
