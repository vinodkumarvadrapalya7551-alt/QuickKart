import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-response";
import { ApiError } from "@/lib/api-error";
import { requireUserSession } from "@/lib/auth/authorization";
import { normalizeIndianPhone } from "@/lib/auth/phone";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";
import { parseJson } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Home"),
  recipient: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(10).max(16),
  street: z.string().trim().min(4).max(240),
  locality: z.string().trim().min(2).max(120),
  landmark: z.string().trim().max(160).optional(),
  pincode: z.string().regex(/^\d{6}$/),
}).strict();

export async function GET() {
  try {
    const session = await requireUserSession();
    await enforceRateLimit(`addresses:read:${session.userId}`, 60, 60);
    const items = await getPrisma().address.findMany({
      where: { userId: session.userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, label: true, recipient: true, phone: true, street: true, locality: true, landmark: true, pincode: true },
    });
    return NextResponse.json({ items }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireUserSession();
    await enforceRateLimit(`addresses:create:${session.userId}`, 20, 60 * 60);
    const body = await parseJson(request, addressSchema);
    const count = await getPrisma().address.count({ where: { userId: session.userId } });
    if (count >= 20) throw new ApiError(409, "ADDRESS_LIMIT", "Remove an address before saving another");
    const item = await getPrisma().address.create({
      data: { ...body, phone: normalizeIndianPhone(body.phone), userId: session.userId },
      select: { id: true, label: true, recipient: true, phone: true, street: true, locality: true, landmark: true, pincode: true },
    });
    return NextResponse.json({ item }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
