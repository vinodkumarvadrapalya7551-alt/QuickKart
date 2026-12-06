import { NextResponse, type NextRequest } from "next/server";
import { UserRole } from "@prisma/client";
import { apiErrorResponse } from "@/lib/api-response";
import { ApiError } from "@/lib/api-error";
import { requireAdminSession } from "@/lib/auth/authorization";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await requireAdminSession(request);
    if (
      session.role !== UserRole.ADMIN &&
      session.role !== UserRole.ORDER_MANAGER &&
      session.role !== UserRole.SUPPORT
    ) {
      throw new ApiError(403, "FORBIDDEN", "Order support access is required");
    }
    await enforceRateLimit(`admin:orders:${session.userId}`, 60, 60);
    const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || "1"));
    if (!Number.isSafeInteger(page) || page > 10_000) {
      throw new ApiError(400, "INVALID_PAGE", "Page must be a positive integer");
    }
    const prisma = getPrisma();
    const [items, total] = await Promise.all([
      prisma.order.findMany({
        skip: (page - 1) * 25,
        take: 25,
        orderBy: { createdAt: "desc" },
        select: {
          publicId: true,
          status: true,
          totalPaise: true,
          createdAt: true,
          user: { select: { id: true, name: true, phone: true } },
          address: { select: { locality: true, pincode: true } },
          items: { select: { nameSnapshot: true, quantity: true, unitPricePaise: true } },
          payment: { select: { status: true, provider: true } },
        },
      }),
      prisma.order.count(),
    ]);
    return NextResponse.json({ items, page, total, pageSize: 25 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
