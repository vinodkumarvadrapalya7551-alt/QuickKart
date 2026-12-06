import type { NextRequest } from "next/server";
import type { UserRole } from "@prisma/client";
import { ApiError } from "@/lib/api-error";
import { getSession } from "@/lib/auth/session";

const ADMIN_ROLES: UserRole[] = ["ADMIN", "CATALOG_MANAGER", "ORDER_MANAGER", "SUPPORT"];

export function trustedClientIp(request: NextRequest): string {
  return request.headers.get("cf-connecting-ip")
    || request.headers.get("x-real-ip")
    || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "127.0.0.1";
}

export function assertAdminIp(request: NextRequest, session?: { demo?: boolean }): void {
  if (session?.demo) return;
  const allowList = (process.env.ADMIN_ALLOWED_IPS || "")
    .split(",")
    .map((ip) => ip.trim())
    .filter(Boolean);
  const ip = trustedClientIp(request);
  if (allowList.length === 0 || !allowList.includes(ip)) {
    throw new ApiError(403, "ADMIN_IP_DENIED", "This network is not allowed to access admin tools");
  }
}

export async function requireUserSession(): Promise<NonNullable<Awaited<ReturnType<typeof getSession>>>> {
  const session = await getSession();
  if (!session) throw new ApiError(401, "UNAUTHENTICATED", "Sign in to continue");
  return session;
}

export async function requireAdminSetupSession(request: NextRequest) {
  const session = await requireUserSession();
  if (!ADMIN_ROLES.includes(session.role)) throw new ApiError(403, "FORBIDDEN", "Administrator access is required");
  assertAdminIp(request, session);
  return session;
}

export async function requireAdminMfaSession(request: NextRequest) {
  const session = await requireUserSession();
  if (!ADMIN_ROLES.includes(session.role)) throw new ApiError(403, "FORBIDDEN", "Administrator access is required");
  assertAdminIp(request, session);
  return session;
}

export async function requireAdminSession(request: NextRequest) {
  const session = await requireAdminMfaSession(request);
  if (!session.mfaVerified) throw new ApiError(403, "MFA_REQUIRED", "Complete administrator MFA to continue");
  return session;
}
