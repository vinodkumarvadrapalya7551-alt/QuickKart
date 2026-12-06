import { NextResponse, type NextRequest } from "next/server";
import { Secret, TOTP } from "otpauth";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-response";
import { ApiError } from "@/lib/api-error";
import { requireAdminSetupSession } from "@/lib/auth/authorization";
import { encryptMfaSecret } from "@/lib/auth/mfa";
import { getPrisma } from "@/lib/prisma";
import { getRedis } from "@/lib/redis";
import { enforceRateLimit } from "@/lib/rate-limit";
import { parseJson } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const verifySchema = z.object({ code: z.string().regex(/^\d{6}$/) }).strict();

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdminSetupSession(request);
    await enforceRateLimit(`admin:mfa:setup:${session.userId}`, 3, 60 * 60);
    const prisma = getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { phone: true, mfaEnabled: true },
    });
    if (!user) throw new ApiError(404, "USER_NOT_FOUND", "Account was not found");
    if (user.mfaEnabled) throw new ApiError(409, "MFA_ALREADY_CONFIGURED", "Administrator MFA is already configured");

    const secret = new Secret();
    const totp = new TOTP({
      issuer: "QuickKart",
      label: user.phone,
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret,
    });
    try {
      await getRedis().set(`mfa:pending:${session.userId}`, secret.base32, "EX", 600);
    } catch {
      throw new ApiError(503, "MFA_SETUP_UNAVAILABLE", "Administrator MFA setup is temporarily unavailable");
    }
    return NextResponse.json(
      { ok: true, secret: secret.base32, otpauthUri: totp.toString(), expiresInSeconds: 600 },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireAdminSetupSession(request);
    const { code } = await parseJson(request, verifySchema);
    await enforceRateLimit(`admin:mfa:setup:verify:${session.userId}`, 8, 10 * 60);
    const redis = getRedis();
    const pendingSecret = await redis.get(`mfa:pending:${session.userId}`);
    if (!pendingSecret) throw new ApiError(410, "MFA_SETUP_EXPIRED", "Restart administrator MFA setup");

    const totp = new TOTP({
      issuer: "QuickKart",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: Secret.fromBase32(pendingSecret),
    });
    if (totp.validate({ token: code, window: 1 }) === null) {
      throw new ApiError(401, "INVALID_MFA_CODE", "The authenticator code is invalid");
    }

    await getPrisma().user.update({
      where: { id: session.userId },
      data: { mfaEnabled: true, mfaSecretEncrypted: encryptMfaSecret(pendingSecret) },
    });
    await redis.del(`mfa:pending:${session.userId}`);
    return NextResponse.json({ ok: true, message: "Administrator MFA is enabled" });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
