import { NextResponse, type NextRequest } from "next/server";
import { apiErrorResponse } from "@/lib/api-response";
import { trustedClientIp } from "@/lib/auth/authorization";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await enforceRateLimit(`catalog:categories:${trustedClientIp(request)}`, 120, 60);
    const categories = await getPrisma().category.findMany({
      where: { products: { some: { isActive: true } } },
      orderBy: { name: "asc" },
      select: { slug: true, name: true, _count: { select: { products: { where: { isActive: true } } } } },
    });
    return NextResponse.json({
      items: categories.map(({ _count, ...category }) => ({ ...category, productCount: _count.products })),
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
