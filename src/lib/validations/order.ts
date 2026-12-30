import { z } from "zod";
import { ORDER_STAGES } from "@/domain/order-rules";

export const performedBySchema = z
  .string({ error: "Employee name is required." })
  .trim()
  .min(2, "Employee name must be at least 2 characters.")
  .max(80, "Employee name must be 80 characters or fewer.");

export const optionalVersionSchema = z.number().int().positive().optional();

export const advanceOrderSchema = z.object({
  performedBy: performedBySchema,
  targetStage: z.enum(ORDER_STAGES).optional(),
  expectedVersion: optionalVersionSchema,
});

export const holdOrderSchema = z.object({
  performedBy: performedBySchema,
  reason: z
    .string({ error: "A hold reason is required." })
    .trim()
    .min(3, "Please provide a clear hold reason (at least 3 characters).")
    .max(500, "Hold reason must be 500 characters or fewer."),
  expectedVersion: optionalVersionSchema,
});

export const releaseOrderSchema = z.object({
  performedBy: performedBySchema,
  note: z.string().trim().max(500).optional(),
  expectedVersion: optionalVersionSchema,
});

export const trackOrderSchema = z.object({
  reference: z
    .string({ error: "Order reference is required." })
    .trim()
    .min(3, "Please enter a valid order reference.")
    .max(40),
  email: z
    .string({ error: "Email address is required." })
    .trim()
    .email("Please enter a valid email address."),
});

export const orderQuerySchema = z.object({
  stage: z.enum(["ALL", ...ORDER_STAGES]).optional().default("ALL"),
  risk: z.enum(["ALL", "LATE", "AT_RISK", "ON_TRACK", "DELIVERED"]).optional().default("ALL"),
  search: z.string().trim().optional().default(""),
  sort: z.enum(["dueDate_asc", "dueDate_desc", "received_asc", "reference_asc"]).optional().default("dueDate_asc"),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(25),
});
