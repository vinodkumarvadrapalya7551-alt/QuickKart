import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-response";
import { ApiError } from "@/lib/api-error";
import { requireUserSession } from "@/lib/auth/authorization";
import { getPrisma } from "@/lib/prisma";
import { getRedis } from "@/lib/redis";
import { enforceRateLimit } from "@/lib/rate-limit";
import { parseJson } from "@/lib/request";
import { MAX_CART_LINES, MAX_ITEM_QUANTITY } from "@/lib/orders/pricing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const itemsSchema = z.array(z.object({
  sku: z.string().trim().min(1).max(80),
  quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
}).strict()).max(MAX_CART_LINES).refine((items) => new Set(items.map((item) => item.sku)).size === items.length);

function cartKey(userId: string): string {
  return `cart:v1:${userId}`;
}

export async function GET() {
  try {
    const session = await requireUserSession();
    await enforceRateLimit(`cart:read:${session.userId}`, 120, 60);
    const raw = await getRedis().get(cartKey(session.userId));
    const items = raw ? itemsSchema.safeParse(JSON.parse(raw)) : { success: true as const, data: [] };
    if (!items.success) throw new ApiError(500, "CART_DATA_INVALID", "Stored cart data is invalid");

    const products = await getPrisma().product.findMany({
      where: { sku: { in: items.data.map((item) => item.sku) }, isActive: true },
      select: { sku: true, name: true, unit: true, pricePaise: true, stock: true },
    });
    const bySku = new Map(products.map((product) => [product.sku, product]));
    const lines = items.data.map((item) => {
      const product = bySku.get(item.sku);
      return {
        sku: item.sku,
        quantity: item.quantity,
        product: product ? {
          name: product.name,
          unit: product.unit,
          pricePaise: product.pricePaise,
          available: product.stock >= item.quantity,
        } : null,
      };
    });
    return NextResponse.json({ items: lines }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireUserSession();
    await enforceRateLimit(`cart:update:${session.userId}`, 60, 60);
    const items = await parseJson(request, itemsSchema);
    const products = await getPrisma().product.findMany({
      where: { sku: { in: items.map((item) => item.sku) }, isActive: true },
      select: { sku: true, stock: true },
    });
    if (products.length !== items.length) {
      throw new ApiError(409, "PRODUCT_UNAVAILABLE", "One or more products are no longer available");
    }
    const availableBySku = new Map(products.map((product) => [product.sku, product.stock]));
    if (items.some((item) => (availableBySku.get(item.sku) || 0) < item.quantity)) {
      throw new ApiError(409, "OUT_OF_STOCK", "A product no longer has enough stock");
    }
    await getRedis().set(cartKey(session.userId), JSON.stringify(items), "EX", 7 * 24 * 60 * 60);
    return NextResponse.json({ ok: true, itemCount: items.reduce((sum, item) => sum + item.quantity, 0) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE() {
  try {
    const session = await requireUserSession();
    await enforceRateLimit(`cart:clear:${session.userId}`, 30, 60);
    await getRedis().del(cartKey(session.userId));
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
