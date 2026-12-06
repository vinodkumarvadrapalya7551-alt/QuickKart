import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-response";
import { requireUserSession } from "@/lib/auth/authorization";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({ page: z.coerce.number().int().min(1).max(10_000).default(1) });

export async function GET(request: NextRequest) {
  try {
    const session = await requireUserSession();
    await enforceRateLimit(`orders:history:${session.userId}`, 60, 60);
    const query = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!query.success) {
      return NextResponse.json({ error: { code: "INVALID_QUERY", message: "Invalid page number" } }, { status: 400 });
    }
    const page = query.data.page;
    const [items, total] = await Promise.all([
      getPrisma().order.findMany({
        where: { userId: session.userId },
        skip: (page - 1) * 20,
        take: 20,
        orderBy: { createdAt: "desc" },
        select: {
          publicId: true,
          status: true,
          totalPaise: true,
          createdAt: true,
          address: { select: { locality: true, pincode: true } },
          items: { select: { nameSnapshot: true, quantity: true, unitPricePaise: true } },
          payment: { select: { status: true } },
        },
      }),
      getPrisma().order.count({ where: { userId: session.userId } }),
    ]);
    return NextResponse.json({ items, page, total, pageSize: 20 }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
