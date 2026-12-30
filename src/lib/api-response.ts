import { NextResponse } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { OrderServiceError } from "@/services/order.service";

export function apiSuccess<T>(data: T, status: number = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function apiError(status: number, code: string, message: string, details?: unknown) {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details !== undefined ? { details } : {}),
      },
    },
    { status }
  );
}

export function handleApiError(error: unknown) {
  unstable_rethrow(error);

  if (error instanceof OrderServiceError) {
    return apiError(error.status, error.code, error.message);
  }

  if (error instanceof ZodError) {
    const firstIssue = error.issues[0];
    return apiError(
      400,
      "VALIDATION_ERROR",
      firstIssue?.message ?? "Invalid request payload.",
      error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      }))
    );
  }

  if (error instanceof SyntaxError) {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  console.error("Unhandled API error:", error);
  return apiError(500, "INTERNAL_SERVER_ERROR", "An unexpected server error occurred.");
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  const raw = await request.text();
  if (!raw.trim()) {
    return {};
  }
  return JSON.parse(raw);
}
