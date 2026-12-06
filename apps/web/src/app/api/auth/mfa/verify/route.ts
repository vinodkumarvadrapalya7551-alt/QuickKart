import { NextResponse, type NextRequest } from "next/server";
import { TOTP, Secret } from "otpauth";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-response";
import { ApiError } from "@/lib/api-error";
import { requireAdminMfaSession } from "@/lib/auth/authorization";
import { decryptMfaSecret } from "@/lib/auth/mfa";
import { createSessionToken, setSessionCookie } from "@/lib/auth/session";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";
import { parseJson } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({ code: z.string().regex(/^\d{6}$/) });

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdminMfaSession(request);
    if (session.mfaVerified) return NextResponse.json({ ok: true });
    await enforceRateLimit(`admin:mfa:${session.userId}`, 8, 10 * 60);
    const { code } = await parseJson(request, requestSchema);
    const user = await getPrisma().user.findUnique({
      where: { id: session.userId },
      select: { mfaEnabled: true, mfaSecretEncrypted: true },
    });
    if (!user?.mfaEnabled || !user.mfaSecretEncrypted) {
      throw new ApiError(409, "MFA_NOT_CONFIGURED", "Set up administrator MFA before signing in");
    }
    const totp = new TOTP({
      issuer: "QuickKart",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: Secret.fromBase32(decryptMfaSecret(user.mfaSecretEncrypted)),
    });
    if (totp.validate({ token: code, window: 1 }) === null) {
      throw new ApiError(401, "INVALID_MFA_CODE", "The authenticator code is invalid");
    }

    const token = await createSessionToken({ ...session, mfaVerified: true });
    const response = NextResponse.json({ ok: true });
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    return apiErrorResponse(error);
  }
}
