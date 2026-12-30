import { apiSuccess, handleApiError, parseJsonBody } from "@/lib/api-response";
import { holdOrderSchema } from "@/lib/validations/order";
import { placeOrderOnHold } from "@/services/order.service";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  try {
    const { reference } = await params;
    const body = await parseJsonBody(request);
    const parsed = holdOrderSchema.parse(body);

    const updated = await placeOrderOnHold({
      reference,
      performedBy: parsed.performedBy,
      reason: parsed.reason,
      expectedVersion: parsed.expectedVersion,
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
