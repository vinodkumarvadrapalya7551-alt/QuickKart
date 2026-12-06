import { NextResponse, type NextRequest } from "next/server";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-response";
import { ApiError } from "@/lib/api-error";
import { requireUserSession } from "@/lib/auth/authorization";
import { cancelUnpaidOrder } from "@/lib/orders/inventory";
import { fetchRazorpayPayment, verifyCheckoutSignature } from "@/lib/payments/razorpay";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";
import { parseJson } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const requestSchema = z.object({
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_signature: z.string().regex(/^[\da-f]{64}$/i),
}).strict();

export async function POST(request: NextRequest) {
  try {
    const session = await requireUserSession();
    await enforceRateLimit(`payment:verify:${session.userId}`, 20, 60 * 60);
    const body = await parseJson(request, requestSchema);
    if (!verifyCheckoutSignature(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature)) {
      throw new ApiError(400, "INVALID_PAYMENT_SIGNATURE", "Payment could not be verified");
    }

    const prisma = getPrisma();
    const payment = await prisma.payment.findUnique({
      where: { gatewayOrderId: body.razorpay_order_id },
      include: { order: { select: { id: true, publicId: true, userId: true, status: true } } },
    });
    if (!payment || payment.order.userId !== session.userId) {
      throw new ApiError(404, "PAYMENT_NOT_FOUND", "Payment was not found");
    }
    const providerPayment = await fetchRazorpayPayment(body.razorpay_payment_id);
    if (
      providerPayment.order_id !== body.razorpay_order_id ||
      providerPayment.amount !== payment.amountPaise ||
      providerPayment.currency !== "INR"
    ) {
      throw new ApiError(409, "PAYMENT_DETAILS_MISMATCH", "Payment details did not match the order");
    }

    if (providerPayment.status === "captured") {
      const alreadyCapturedForThisOrder =
        payment.status === PaymentStatus.CAPTURED &&
        payment.gatewayPaymentId === providerPayment.id &&
        payment.order.status === OrderStatus.CONFIRMED;
      const needsRefund = payment.order.status !== OrderStatus.PAYMENT_PENDING && !alreadyCapturedForThisOrder;
      await prisma.$transaction(async (transaction) => {
        await transaction.payment.update({
          where: { id: payment.id },
          data: {
            gatewayPaymentId: providerPayment.id,
            status: needsRefund ? PaymentStatus.REFUND_PENDING : PaymentStatus.CAPTURED,
          },
        });
        await transaction.order.update({
          where: { id: payment.order.id },
          data: { status: needsRefund ? OrderStatus.REFUND_PENDING : OrderStatus.CONFIRMED },
        });
        await transaction.auditLog.create({
          data: {
            actorId: session.userId,
            action: needsRefund ? "payment.refund.required" : "payment.captured",
            resource: "order",
            resourceId: payment.order.id,
            details: { provider: "razorpay", amountPaise: payment.amountPaise },
          },
        });
        if (!needsRefund) {
          await transaction.notificationOutbox.upsert({
            where: { eventKey: `order-confirmed:${payment.order.id}` },
            create: {
              eventKey: `order-confirmed:${payment.order.id}`,
              userId: session.userId,
              orderId: payment.order.id,
            },
            update: {},
          });
        }
      });
      return NextResponse.json({
        status: needsRefund ? "REFUND_PENDING" : "CONFIRMED",
        orderId: payment.order.publicId,
      }, { headers: { "Cache-Control": "no-store" } });
    }

    if (providerPayment.status === "authorized") {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { gatewayPaymentId: providerPayment.id, status: PaymentStatus.AUTHORIZED },
      });
      return NextResponse.json({
        status: "PAYMENT_AUTHORIZED",
        message: "Payment authorization received; waiting for capture confirmation",
        orderId: payment.order.publicId,
      }, { headers: { "Cache-Control": "no-store" } });
    }

    if (providerPayment.status === "failed") {
      await cancelUnpaidOrder(payment.order.id);
      await prisma.payment.update({
        where: { id: payment.id },
        data: { gatewayPaymentId: providerPayment.id, status: PaymentStatus.FAILED },
      });
      return NextResponse.json(
        { status: "FAILED", orderId: payment.order.publicId },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    throw new ApiError(409, "PAYMENT_NOT_COMPLETE", "Payment has not completed");
  } catch (error) {
    return apiErrorResponse(error);
  }
}
