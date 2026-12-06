import { SignJWT, jwtVerify } from "jose";
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import type { UserRole } from "@prisma/client";
import { getRedis } from "@/lib/redis";
import { ApiError } from "@/lib/api-error";

const COOKIE_NAME = "quickkart_session";
const SESSION_TTL_SECONDS = 30 * 60;
const SESSION_ISSUER = "quickkart";

export type Session = {
  userId: string;
  role: UserRole;
  mfaVerified: boolean;
};

function sessionKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters");
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(session: Session): Promise<string> {
  const sessionId = randomUUID();
  try {
    await getRedis().set(`session:${sessionId}`, session.userId, "EX", SESSION_TTL_SECONDS);
  } catch {
    throw new ApiError(503, "SESSION_STORE_UNAVAILABLE", "Sign-in is temporarily unavailable");
  }
  return new SignJWT({ role: session.role, mfa: session.mfaVerified })
    .setProtectedHeader({ alg: "HS256" })
    .setJti(sessionId)
    .setSubject(session.userId)
    .setIssuer(SESSION_ISSUER)
    .setAudience("quickkart-web")
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(sessionKey());
}

export function setSessionCookie(response: Response, token: string): void {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.headers.append(
    "Set-Cookie",
    `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}${secure}`,
  );
}

export function clearSessionCookie(response: Response): void {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  response.headers.append(
    "Set-Cookie",
    `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`,
  );
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;

  let payload;
  try {
    ({ payload } = await jwtVerify(token, sessionKey(), {
      algorithms: ["HS256"],
      issuer: SESSION_ISSUER,
      audience: "quickkart-web",
    }));
  } catch {
    return null;
  }

  if (
    typeof payload.sub !== "string" ||
    typeof payload.role !== "string" ||
    typeof payload.mfa !== "boolean" ||
    typeof payload.jti !== "string"
  ) return null;
  const roles: UserRole[] = ["CUSTOMER", "ADMIN", "CATALOG_MANAGER", "ORDER_MANAGER", "SUPPORT"];
  if (!roles.includes(payload.role as UserRole)) return null;
  try {
    if (await getRedis().get(`session:${payload.jti}`) !== payload.sub) return null;
  } catch {
    throw new ApiError(503, "SESSION_STORE_UNAVAILABLE", "Session service is temporarily unavailable");
  }
  return { userId: payload.sub, role: payload.role as UserRole, mfaVerified: payload.mfa };
}
