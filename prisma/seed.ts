import fs from "node:fs";
import path from "node:path";
import { PrismaClient, OrderStage, ServiceType } from "@prisma/client";
import { z } from "zod";
import { toUtcDateOnly } from "../src/domain/business-calendar";
import { normalizeEmail } from "../src/domain/order-rules";

const prisma = new PrismaClient();

const rawOrderSchema = z.object({
  reference: z.string().min(1),
  customerName: z.string().min(1),
  email: z.string().min(1),
  service: z.enum(["POLICE_CERT", "APOSTILLE", "FINGERPRINT"]),
  receivedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  stage: z.enum(["RECEIVED", "DOCS_CHECKED", "SUBMITTED", "ISSUED", "DELIVERED", "ON_HOLD"]),
  stageSince: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  neededBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  heldFrom: z.enum(["RECEIVED", "DOCS_CHECKED", "SUBMITTED", "ISSUED", "DELIVERED", "ON_HOLD"]).nullable(),
  holdReason: z.string().nullable(),
});

async function main() {
  const ordersPath = path.resolve(process.cwd(), "orders.json");
  const rawJson = fs.readFileSync(ordersPath, "utf-8");
  const parsed = z.array(rawOrderSchema).parse(JSON.parse(rawJson));

  let createdCount = 0;
  let skippedCount = 0;

  for (const item of parsed) {
    const existing = await prisma.order.findUnique({
      where: { reference: item.reference },
      select: { id: true },
    });

    if (existing) {
      skippedCount += 1;
      continue;
    }

    const normalizedEmail = normalizeEmail(item.email);
    const emailWasCleaned = normalizedEmail !== item.email;
    const missingHoldReason = item.stage === "ON_HOLD" && !item.holdReason;

    const descriptionParts = [`Imported initial order state (${item.stage}).`];
    if (item.heldFrom) {
      descriptionParts.push(`Held from ${item.heldFrom}.`);
    }
    if (emailWasCleaned) {
      descriptionParts.push("Data cleaning: trimmed and lowercased customer email.");
    }
    if (missingHoldReason) {
      descriptionParts.push(
        "Data-quality issue recorded: order imported in ON_HOLD stage without a holdReason."
      );
    }

    await prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          reference: item.reference,
          customerName: item.customerName.trim(),
          email: normalizedEmail,
          service: item.service as ServiceType,
          receivedOn: toUtcDateOnly(item.receivedOn),
          stage: item.stage as OrderStage,
          stageSince: toUtcDateOnly(item.stageSince),
          neededBy: item.neededBy ? toUtcDateOnly(item.neededBy) : null,
          heldFrom: item.heldFrom ? (item.heldFrom as OrderStage) : null,
          holdReason: item.holdReason,
        },
      });

      await tx.orderHistory.create({
        data: {
          orderId: order.id,
          action: "IMPORTED",
          previousStage: null,
          newStage: item.stage as OrderStage,
          description: descriptionParts.join(" "),
          reason:
            item.holdReason ??
            (missingHoldReason
              ? "Data-quality issue: missing holdReason in source import"
              : null),
          performedBy: "System Import",
        },
      });
    });

    createdCount += 1;
  }

  console.log(
    `PaperTrail seed complete: ${createdCount} order(s) imported, ${skippedCount} existing order(s) skipped.`
  );
}

main()
  .catch((error) => {
    console.error("Failed to seed database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
