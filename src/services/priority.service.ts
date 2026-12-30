import { FIXED_TODAY, PRIORITY_QUEUE_LIMIT } from "@/config/business";
import { prisma } from "@/lib/prisma";
import {
  buildPriorityRecommendations,
  type PriorityQueueResult,
} from "@/domain/priority-scoring";

export async function getPriorityRecommendations(
  limit: number = PRIORITY_QUEUE_LIMIT
): Promise<PriorityQueueResult> {
  const orders = await prisma.order.findMany({
    where: {
      stage: {
        not: "DELIVERED",
      },
    },
    select: {
      reference: true,
      customerName: true,
      service: true,
      stage: true,
      receivedOn: true,
      stageSince: true,
      neededBy: true,
      heldFrom: true,
      holdReason: true,
    },
  });

  return buildPriorityRecommendations(orders, FIXED_TODAY, limit);
}
