import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ApiError } from "@/lib/api-error";
import { apiErrorResponse } from "@/lib/api-response";
import { verifyPassword } from "@/lib/auth/password";
import { createSessionToken, setSessionCookie } from "@/lib/auth/session";
import { trustedClientIp } from "@/lib/auth/authorization";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getPrisma } from "@/lib/prisma";
import { parseJson } from "@/lib/request";
import { isDemoEmail } from "@/lib/demo-accounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(8).max(128),
}).strict();

export async function POST(request: NextRequest) {
  try {
    const body = await parseJson(request, requestSchema);
    const emailKey = createHash("sha256").update(body.email).digest("hex");
    await Promise.all([
      enforceRateLimit(`auth:login:ip:${trustedClientIp(request)}`, 30, 15 * 60),
      enforceRateLimit(`auth:login:email:${emailKey}`, 10, 15 * 60),
    ]);

    const user = await getPrisma().user.findUnique({
      where: { email: body.email },
      select: { id: true, name: true, phone: true, email: true, role: true, mfaEnabled: true, passwordHash: true },
    });
    const passwordMatches = await verifyPassword(body.password, user?.passwordHash ?? null);
    if (!user || !passwordMatches || !user.email) {
      throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
    }

    const demo = isDemoEmail(user.email);
    const token = await createSessionToken({
      userId: user.id,
      role: user.role,
      // Public demo staff accounts skip MFA so anyone can explore the admin console.
      mfaVerified: user.role === "CUSTOMER" || demo,
      demo,
    });
    const response = NextResponse.json({
      ok: true,
      mfaRequired: user.mfaEnabled && !demo,
      user: { name: user.name ?? "", phone: user.phone, email: user.email, role: user.role },
    }, { headers: { "Cache-Control": "no-store" } });
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    return apiErrorResponse(error);
  }
}
