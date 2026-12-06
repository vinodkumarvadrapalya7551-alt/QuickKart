import { NextResponse, type NextRequest } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-response";
import { ApiError } from "@/lib/api-error";
import { cancelUnpaidOrder } from "@/lib/orders/inventory";
import { verifyWebhookSignature } from "@/lib/payments/razorpay";
import { getPrisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const eventSchema = z.object({
  event: z.enum(["payment.captured", "payment.failed"]),
  payload: z.object({
    payment: z.object({
      entity: z.object({
        id: z.string(),
        order_id: z.string(),
        amount: z.number().int().positive(),
        currency: z.string(),
      }),
    }),
  }),
});

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");
    const eventId = request.headers.get("x-razorpay-event-id");
    if (!signature || !eventId || eventId.length > 120 || !verifyWebhookSignature(rawBody, signature)) {
      throw new ApiError(400, "INVALID_WEBHOOK_SIGNATURE", "Webhook signature is invalid");
    }

    let json: unknown;
    try {
      json = JSON.parse(rawBody);
    } catch {
      throw new ApiError(400, "INVALID_WEBHOOK_BODY", "Webhook body is invalid");
    }
    const parsed = eventSchema.safeParse(json);
    if (!parsed.success) return NextResponse.json({ ok: true, ignored: true });

    const entity = parsed.data.payload.payment.entity;
    const prisma = getPrisma();
    const payment = await prisma.payment.findUnique({
      where: { gatewayOrderId: entity.order_id },
      include: { order: { select: { id: true, status: true, userId: true } } },
    });
    if (!payment) return NextResponse.json({ ok: true, ignored: true });
    if (payment.lastWebhookEventId === eventId) return NextResponse.json({ ok: true, duplicate: true });
    if (entity.amount !== payment.amountPaise || entity.currency !== "INR") {
      throw new ApiError(400, "WEBHOOK_AMOUNT_MISMATCH", "Webhook payment does not match the order");
    }
    if (
      payment.status === PaymentStatus.CAPTURED &&
      payment.gatewayPaymentId === entity.id &&
      payment.order.status === OrderStatus.CONFIRMED
    ) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { lastWebhookEventId: eventId },
      });
      return NextResponse.json({ ok: true, duplicate: true });
    }

    if (parsed.data.event === "payment.failed") {
      await cancelUnpaidOrder(payment.order.id);
      await prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: payment.status === PaymentStatus.CAPTURED ? PaymentStatus.REFUND_PENDING : PaymentStatus.FAILED,
          gatewayPaymentId: entity.id,
          lastWebhookEventId: eventId,
        },
      });
      if (payment.status === PaymentStatus.CAPTURED) {
        await prisma.order.update({
          where: { id: payment.order.id },
          data: { status: OrderStatus.REFUND_PENDING },
        });
      }
      return NextResponse.json({ ok: true });
    }

    const needsRefund = payment.order.status !== OrderStatus.PAYMENT_PENDING
      || payment.status === PaymentStatus.FAILED;
    await prisma.$transaction(async (transaction) => {
      await transaction.payment.update({
        where: { id: payment.id },
        data: {
          status: needsRefund ? PaymentStatus.REFUND_PENDING : PaymentStatus.CAPTURED,
          gatewayPaymentId: entity.id,
          lastWebhookEventId: eventId,
        },
      });
      await transaction.order.update({
        where: { id: payment.order.id },
        data: { status: needsRefund ? OrderStatus.REFUND_PENDING : OrderStatus.CONFIRMED },
      });
      await transaction.auditLog.create({
        data: {
          action: needsRefund ? "payment.refund.required" : "payment.captured",
          resource: "order",
          resourceId: payment.order.id,
          details: { provider: "razorpay", amountPaise: payment.amountPaise, eventId },
        },
      });
      if (!needsRefund) {
        await transaction.notificationOutbox.upsert({
          where: { eventKey: `order-confirmed:${payment.order.id}` },
          create: {
            eventKey: `order-confirmed:${payment.order.id}`,
            userId: payment.order.userId,
            orderId: payment.order.id,
          },
          update: {},
        });
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
