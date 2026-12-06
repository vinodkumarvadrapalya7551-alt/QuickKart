import { OrderStatus, PaymentStatus } from "@prisma/client";
import { getPrisma } from "@/lib/prisma";

export async function cancelUnpaidOrder(orderId: string): Promise<void> {
  const prisma = getPrisma();
  await prisma.$transaction(async (transaction) => {
    const order = await transaction.order.findUnique({
      where: { id: orderId },
      include: { items: true, payment: true },
    });
    if (!order || order.status !== OrderStatus.PAYMENT_PENDING) return;
    if (
      !order.payment ||
      order.payment.status === PaymentStatus.CAPTURED ||
      order.payment.status === PaymentStatus.FAILED
    ) return;

    for (const item of order.items) {
      await transaction.product.update({
        where: { id: item.productId },
        data: { stock: { increment: item.quantity } },
      });
    }
    await transaction.payment.update({
      where: { orderId },
      data: { status: PaymentStatus.FAILED },
    });
    await transaction.order.update({
      where: { id: orderId },
      data: { status: OrderStatus.CANCELLED },
    });
  });
}
