import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { OrderStatus, PaymentProvider, PaymentStatus } from "@prisma/client";
import { z } from "zod";
import { apiErrorResponse } from "@/lib/api-response";
import { ApiError } from "@/lib/api-error";
import { requireUserSession } from "@/lib/auth/authorization";
import { normalizeIndianPhone } from "@/lib/auth/phone";
import { cancelUnpaidOrder } from "@/lib/orders/inventory";
import { calculateOrderFees, MAX_CART_LINES, MAX_ITEM_QUANTITY } from "@/lib/orders/pricing";
import { createRazorpayOrder } from "@/lib/payments/razorpay";
import { getPrisma } from "@/lib/prisma";
import { enforceRateLimit } from "@/lib/rate-limit";
import { parseJson } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const checkoutSchema = z.object({
  address: z.object({
    recipient: z.string().trim().min(2).max(120),
    phone: z.string().trim().min(10).max(16),
    street: z.string().trim().min(4).max(240),
    locality: z.string().trim().min(2).max(120),
    landmark: z.string().trim().max(160).optional(),
    pincode: z.string().regex(/^\d{6}$/),
  }).strict(),
  items: z.array(z.object({
    sku: z.string().trim().min(1).max(80),
    quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
  }).strict()).min(1).max(MAX_CART_LINES).refine((items) => new Set(items.map((item) => item.sku)).size === items.length),
  couponCode: z.string().trim().max(40).optional(),
}).strict();

export async function POST(request: NextRequest) {
  let createdOrderId: string | undefined;
  try {
    const session = await requireUserSession();
    await enforceRateLimit(`orders:create:${session.userId}`, 8, 60 * 60);
    const body = await parseJson(request, checkoutSchema);
    const phone = normalizeIndianPhone(body.address.phone);
    const prisma = getPrisma();

    const created = await prisma.$transaction(async (transaction) => {
      const requestedSkus = body.items.map((item) => item.sku);
      const products = await transaction.product.findMany({
        where: { sku: { in: requestedSkus }, isActive: true },
        select: { id: true, sku: true, name: true, unit: true, pricePaise: true, stock: true },
      });
      if (products.length !== body.items.length) {
        throw new ApiError(409, "PRODUCT_UNAVAILABLE", "One or more products are no longer available");
      }

      const productBySku = new Map(products.map((product) => [product.sku, product]));
      let subtotalPaise = 0;
      const orderItems = body.items.map((item) => {
        const product = productBySku.get(item.sku);
        if (!product || product.stock < item.quantity) {
          throw new ApiError(409, "OUT_OF_STOCK", "A product no longer has enough stock");
        }
        subtotalPaise += product.pricePaise * item.quantity;
        return {
          productId: product.id,
          skuSnapshot: product.sku,
          nameSnapshot: product.name,
          unitSnapshot: product.unit,
          quantity: item.quantity,
          unitPricePaise: product.pricePaise,
        };
      });
      if (!Number.isSafeInteger(subtotalPaise)) throw new ApiError(400, "ORDER_TOTAL_TOO_LARGE", "Order total is invalid");

      let discountPaise = 0;
      let couponCode: string | undefined;
      if (body.couponCode) {
        const coupon = await transaction.coupon.findUnique({ where: { code: body.couponCode.toUpperCase() } });
        if (!coupon || !coupon.active || (coupon.expiresAt && coupon.expiresAt <= new Date())) {
          throw new ApiError(400, "INVALID_COUPON", "Coupon is invalid or expired");
        }
        if (subtotalPaise < coupon.minimumPaise) {
          throw new ApiError(400, "COUPON_MINIMUM_NOT_MET", "Order does not meet the coupon minimum");
        }
        discountPaise = Math.min(
          subtotalPaise,
          Math.floor((subtotalPaise * coupon.discountBps) / 10_000),
          coupon.maxDiscountPaise,
        );
        couponCode = coupon.code;
      }
      const { deliveryPaise, handlingPaise } = calculateOrderFees(subtotalPaise);
      const totalPaise = subtotalPaise - discountPaise + deliveryPaise + handlingPaise;
      const address = await transaction.address.create({
        data: {
          userId: session.userId,
          recipient: body.address.recipient,
          phone,
          street: body.address.street,
          locality: body.address.locality,
          landmark: body.address.landmark,
          pincode: body.address.pincode,
        },
      });

      for (const item of body.items) {
        const product = productBySku.get(item.sku);
        if (!product) throw new ApiError(409, "PRODUCT_UNAVAILABLE", "A product is no longer available");
        const updated = await transaction.product.updateMany({
          where: { id: product.id, isActive: true, stock: { gte: item.quantity } },
          data: { stock: { decrement: item.quantity } },
        });
        if (updated.count !== 1) throw new ApiError(409, "OUT_OF_STOCK", "A product no longer has enough stock");
      }

      const publicId = `QK${randomBytes(5).toString("hex").toUpperCase()}`;
      const order = await transaction.order.create({
        data: {
          publicId,
          userId: session.userId,
          addressId: address.id,
          status: OrderStatus.PAYMENT_PENDING,
          subtotalPaise,
          discountPaise,
          deliveryPaise,
          handlingPaise,
          totalPaise,
          couponCode,
          items: { create: orderItems },
          payment: {
            create: {
              provider: PaymentProvider.RAZORPAY,
              status: PaymentStatus.CREATED,
              amountPaise: totalPaise,
            },
          },
        },
        select: { id: true, publicId: true, totalPaise: true },
      });
      return order;
    });
    createdOrderId = created.id;

    const gatewayOrder = await createRazorpayOrder({
      amountPaise: created.totalPaise,
      receipt: created.publicId,
      internalOrderId: created.id,
    });
    await prisma.payment.update({
      where: { orderId: created.id },
      data: { gatewayOrderId: gatewayOrder.id },
    });

    return NextResponse.json({
      orderId: created.publicId,
      gatewayOrderId: gatewayOrder.id,
      amountPaise: gatewayOrder.amount,
      currency: gatewayOrder.currency,
      razorpayKeyId: gatewayOrder.keyId,
    }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (createdOrderId) {
      try {
        await cancelUnpaidOrder(createdOrderId);
      } catch {
        console.error("Could not release reserved inventory after payment setup failure");
      }
    }
    return apiErrorResponse(error);
  }
}
