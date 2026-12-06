import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { UserRole } from "@prisma/client";
import { apiErrorResponse } from "@/lib/api-response";
import { ApiError } from "@/lib/api-error";
import { requireAdminSession, trustedClientIp } from "@/lib/auth/authorization";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";
import { parseJson } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const patchSchema = z.object({
  name: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().max(1000).optional(),
  brand: z.string().trim().max(100).optional(),
  unit: z.string().trim().min(1).max(60).optional(),
  pricePaise: z.number().int().min(1).max(10_000_000).optional(),
  mrpPaise: z.number().int().min(1).max(10_000_000).optional(),
  stock: z.number().int().min(0).max(1_000_000).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).optional(),
  imageUrl: z.string().url().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
  categoryId: z.string().uuid().optional(),
}).strict().refine((value) => Object.keys(value).length > 0);

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdminSession(request);
    if (session.role !== UserRole.ADMIN && session.role !== UserRole.CATALOG_MANAGER) {
      throw new ApiError(403, "FORBIDDEN", "Catalog manager access is required");
    }
    await enforceRateLimit(`admin:product-update:${session.userId}`, 60, 60);
    const { id } = await context.params;
    const changes = await parseJson(request, patchSchema);
    const prisma = getPrisma();
    const current = await prisma.product.findUnique({ where: { id } });
    if (!current) throw new ApiError(404, "PRODUCT_NOT_FOUND", "Product was not found");

    const pricePaise = changes.pricePaise ?? current.pricePaise;
    const mrpPaise = changes.mrpPaise ?? current.mrpPaise;
    if (mrpPaise < pricePaise) {
      throw new ApiError(400, "INVALID_PRICE", "MRP must be equal to or greater than the selling price");
    }
    if (changes.categoryId) {
      const categoryExists = await prisma.category.findUnique({ where: { id: changes.categoryId }, select: { id: true } });
      if (!categoryExists) throw new ApiError(400, "INVALID_CATEGORY", "Selected category does not exist");
    }

    const product = await prisma.$transaction(async (transaction) => {
      const updated = await transaction.product.update({ where: { id }, data: changes });
      await transaction.auditLog.create({
        data: {
          actorId: session.userId,
          action: "catalog.product.updated",
          resource: "product",
          resourceId: id,
          ipAddress: trustedClientIp(request),
          details: { fields: Object.keys(changes) },
        },
      });
      return updated;
    });

    return NextResponse.json({ item: product }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
