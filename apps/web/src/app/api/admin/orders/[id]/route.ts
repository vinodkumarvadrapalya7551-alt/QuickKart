import { NextResponse, type NextRequest } from "next/server";
import { OrderStatus, UserRole } from "@prisma/client";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-response";
import { ApiError } from "@/lib/api-error";
import { requireAdminSession, trustedClientIp } from "@/lib/auth/authorization";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";
import { parseJson } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const statusSchema = z.object({
  status: z.enum(["PICKING", "PACKED", "OUT_FOR_DELIVERY", "DELIVERED"]),
}).strict();

const transitions: Partial<Record<OrderStatus, OrderStatus[]>> = {
  CONFIRMED: [OrderStatus.PICKING],
  PICKING: [OrderStatus.PACKED],
  PACKED: [OrderStatus.OUT_FOR_DELIVERY],
  OUT_FOR_DELIVERY: [OrderStatus.DELIVERED],
};

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await requireAdminSession(request);
    if (session.role !== UserRole.ADMIN && session.role !== UserRole.ORDER_MANAGER) {
      throw new ApiError(403, "FORBIDDEN", "Order manager access is required");
    }
    await enforceRateLimit(`admin:order-update:${session.userId}`, 60, 60);
    const { id } = await context.params;
    const { status } = await parseJson(request, statusSchema);
    const prisma = getPrisma();
    const order = await prisma.order.findUnique({ where: { id }, select: { id: true, status: true } });
    if (!order) throw new ApiError(404, "ORDER_NOT_FOUND", "Order was not found");
    const allowed = transitions[order.status] || [];
    if (!allowed.includes(status)) {
      throw new ApiError(409, "INVALID_ORDER_TRANSITION", "Order cannot move to the requested status");
    }

    const updated = await prisma.$transaction(async (transaction) => {
      const next = await transaction.order.update({ where: { id }, data: { status } });
      await transaction.auditLog.create({
        data: {
          actorId: session.userId,
          action: "order.status.updated",
          resource: "order",
          resourceId: id,
          ipAddress: trustedClientIp(request),
          details: { from: order.status, to: status },
        },
      });
      return next;
    });
    return NextResponse.json({ item: updated }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
