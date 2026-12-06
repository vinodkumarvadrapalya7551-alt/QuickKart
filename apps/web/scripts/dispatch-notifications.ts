import { NotificationStatus } from "@prisma/client";
import { getNotificationProviderConfig, sendOrderConfirmation } from "../src/lib/notifications/provider";
import { disconnectPrisma, getPrisma } from "../src/lib/prisma";

async function dispatchNotifications(): Promise<void> {
  getNotificationProviderConfig();
  const prisma = getPrisma();
  const staleLock = new Date(Date.now() - 2 * 60 * 1000);
  await prisma.notificationOutbox.updateMany({
    where: { status: NotificationStatus.PROCESSING, lockedAt: { lt: staleLock } },
    data: { status: NotificationStatus.PENDING, lockedAt: null },
  });

  const pending = await prisma.notificationOutbox.findMany({
    where: { status: NotificationStatus.PENDING, nextAttemptAt: { lte: new Date() } },
    orderBy: { createdAt: "asc" },
    take: 25,
    select: { id: true, attemptCount: true },
  });
  let delivered = 0;
  let failed = 0;

  for (const candidate of pending) {
    const claimed = await prisma.notificationOutbox.updateMany({
      where: { id: candidate.id, status: NotificationStatus.PENDING },
      data: { status: NotificationStatus.PROCESSING, lockedAt: new Date(), attemptCount: { increment: 1 } },
    });
    if (claimed.count !== 1) continue;

    try {
      const event = await prisma.notificationOutbox.findUniqueOrThrow({
        where: { id: candidate.id },
        select: {
          id: true,
          attemptCount: true,
          user: { select: { phone: true } },
          order: { select: { publicId: true } },
        },
      });
      const providerMessageId = await sendOrderConfirmation(event.user.phone, event.order.publicId);
      await prisma.notificationOutbox.update({
        where: { id: event.id },
        data: {
          status: NotificationStatus.DELIVERED,
          deliveredAt: new Date(),
          lockedAt: null,
          lastError: null,
        },
      });
      if (providerMessageId) console.info("Notification delivered", { eventId: event.id, providerMessageId });
      delivered += 1;
    } catch (error) {
      const attemptCount = candidate.attemptCount + 1;
      const message = error instanceof Error ? error.message.slice(0, 500) : "Unknown notification delivery error";
      await prisma.notificationOutbox.update({
        where: { id: candidate.id },
        data: {
          status: attemptCount >= 5 ? NotificationStatus.FAILED : NotificationStatus.PENDING,
          nextAttemptAt: new Date(Date.now() + Math.min(60 * 60, 30 * 2 ** attemptCount) * 1000),
          lockedAt: null,
          lastError: message,
        },
      });
      console.error("Notification delivery failed", { eventId: candidate.id, attemptCount, message });
      failed += 1;
    }
  }

  console.info("Notification dispatch finished", { examined: pending.length, delivered, failed });
  if (failed) process.exitCode = 1;
}

async function main(): Promise<void> {
  try {
    await dispatchNotifications();
  } catch (error) {
    console.error("Notification dispatch could not complete", error);
    process.exitCode = 1;
  } finally {
    await disconnectPrisma();
  }
}

void main().catch((error: unknown) => {
  console.error("Notification dispatcher shutdown failed", error);
  process.exitCode = 1;
});
