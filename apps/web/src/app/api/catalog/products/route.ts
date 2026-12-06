import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-response";
import { trustedClientIp } from "@/lib/auth/authorization";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  q: z.string().trim().max(100).default(""),
  category: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(24),
  sort: z.enum(["popular", "price-asc", "price-desc"]).default("popular"),
});

export async function GET(request: NextRequest) {
  try {
    await enforceRateLimit(`catalog:products:${trustedClientIp(request)}`, 120, 60);
    const parsed = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
    if (!parsed.success) {
      return NextResponse.json({ error: { code: "INVALID_QUERY", message: "Invalid product search parameters" } }, { status: 400 });
    }

    const { q, category, page, limit, sort } = parsed.data;
    const where = {
      isActive: true,
      ...(category ? { category: { slug: category } } : {}),
      ...(q ? {
        OR: [
          { name: { contains: q, mode: "insensitive" as const } },
          { brand: { contains: q, mode: "insensitive" as const } },
          { tags: { has: q.toLowerCase() } },
          { category: { name: { contains: q, mode: "insensitive" as const } } },
        ],
      } : {}),
    };
    const prisma = getPrisma();
    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: sort === "popular"
          ? [{ stock: "desc" }, { name: "asc" }]
          : { pricePaise: sort === "price-asc" ? "asc" : "desc" },
        select: {
          id: true,
          sku: true,
          name: true,
          description: true,
          brand: true,
          unit: true,
          pricePaise: true,
          mrpPaise: true,
          imageUrl: true,
          tags: true,
          stock: true,
          category: { select: { slug: true, name: true } },
        },
      }),
      prisma.product.count({ where }),
    ]);

    return NextResponse.json({
      items: products.map(({ stock, ...product }) => ({ ...product, available: stock > 0 })),
      page,
      limit,
      total,
      hasMore: page * limit < total,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
