import { NextResponse, type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { ApiError } from "@/lib/api-error";
import { apiErrorResponse } from "@/lib/api-response";
import { normalizeIndianPhone } from "@/lib/auth/phone";
import { hashPassword } from "@/lib/auth/password";
import { createSessionToken, setSessionCookie } from "@/lib/auth/session";
import { trustedClientIp } from "@/lib/auth/authorization";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getPrisma } from "@/lib/prisma";
import { parseJson } from "@/lib/request";
import { isDemoEmail } from "@/lib/demo-accounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(10).max(16),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(8).max(128),
}).strict();

export async function POST(request: NextRequest) {
  try {
    await enforceRateLimit(`auth:register:${trustedClientIp(request)}`, 8, 60 * 60);
    const body = await parseJson(request, requestSchema);
    if (isDemoEmail(body.email)) {
      throw new ApiError(400, "RESERVED_EMAIL", "This email domain is reserved for demo accounts");
    }
    const phone = normalizeIndianPhone(body.phone);
    const prisma = getPrisma();
    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: body.email }, { phone }] },
      select: { id: true },
    });
    if (existing) {
      throw new ApiError(409, "ACCOUNT_ALREADY_EXISTS", "An account already exists for that email or mobile number");
    }

    const passwordHash = await hashPassword(body.password);
    let user;
    try {
      user = await prisma.user.create({
        data: { name: body.name, phone, email: body.email, passwordHash },
        select: { id: true, name: true, phone: true, email: true, role: true },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new ApiError(409, "ACCOUNT_ALREADY_EXISTS", "An account already exists for that email or mobile number");
      }
      throw error;
    }

    const token = await createSessionToken({
      userId: user.id,
      role: user.role,
      mfaVerified: user.role === "CUSTOMER",
    });
    const response = NextResponse.json({
      ok: true,
      user: { name: user.name ?? body.name, phone: user.phone, email: user.email ?? body.email, role: user.role },
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
    setSessionCookie(response, token);
    return response;
  } catch (error) {
    return apiErrorResponse(error);
  }
}
