import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { ApiError } from "@/lib/api-error";

const razorpayOrderSchema = z.object({
  id: z.string().min(1),
  amount: z.number().int().positive(),
  currency: z.string().length(3),
});

const razorpayPaymentSchema = z.object({
  id: z.string(),
  order_id: z.string(),
  amount: z.number().int(),
  currency: z.string(),
  status: z.enum(["created", "authorized", "captured", "refunded", "failed"]),
});

function credentials() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new ApiError(503, "PAYMENT_NOT_CONFIGURED", "Online payments are not configured");
  }
  return { keyId, keySecret, authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` };
}

function safeHexEqual(expected: string, received: string): boolean {
  if (!/^[\da-f]+$/i.test(received) || received.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(received, "hex"));
}

export async function createRazorpayOrder(input: {
  amountPaise: number;
  receipt: string;
  internalOrderId: string;
}) {
  const config = credentials();
  let response: Response;
  try {
    response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: { Authorization: config.authorization, "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: input.amountPaise,
        currency: "INR",
        receipt: input.receipt,
        notes: { quickkartOrderId: input.internalOrderId },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ApiError(502, "PAYMENT_PROVIDER_UNAVAILABLE", "Payment provider could not be reached");
  }
  if (!response.ok) throw new ApiError(502, "PAYMENT_ORDER_FAILED", "Payment provider could not create an order");
  const parsed = razorpayOrderSchema.safeParse(await response.json());
  if (
    !parsed.success ||
    parsed.data.amount !== input.amountPaise ||
    parsed.data.currency !== "INR"
  ) {
    throw new ApiError(502, "PAYMENT_ORDER_INVALID", "Payment provider returned an invalid order");
  }
  return { ...parsed.data, keyId: config.keyId };
}

export async function fetchRazorpayPayment(paymentId: string) {
  const config = credentials();
  let response: Response;
  try {
    response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: config.authorization },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new ApiError(502, "PAYMENT_PROVIDER_UNAVAILABLE", "Payment provider could not be reached");
  }
  if (!response.ok) throw new ApiError(502, "PAYMENT_STATUS_UNAVAILABLE", "Payment status could not be verified");
  const parsed = razorpayPaymentSchema.safeParse(await response.json());
  if (!parsed.success) throw new ApiError(502, "PAYMENT_STATUS_INVALID", "Payment provider returned an invalid status");
  return parsed.data;
}

export function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!secret) throw new ApiError(503, "PAYMENT_NOT_CONFIGURED", "Online payments are not configured");
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");
  return safeHexEqual(expected, signature);
}

export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) throw new ApiError(503, "WEBHOOK_NOT_CONFIGURED", "Payment webhooks are not configured");
  const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
  return safeHexEqual(expected, signature);
}
