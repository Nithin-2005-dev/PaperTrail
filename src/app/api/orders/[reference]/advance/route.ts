import { apiSuccess, handleApiError, parseJsonBody } from "@/lib/api-response";
import { advanceOrderSchema } from "@/lib/validations/order";
import { advanceOrderStage } from "@/services/order.service";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  try {
    const { reference } = await params;
    const body = await parseJsonBody(request);
    const parsed = advanceOrderSchema.parse(body);

    const updated = await advanceOrderStage({
      reference,
      performedBy: parsed.performedBy,
      targetStage: parsed.targetStage,
      expectedVersion: parsed.expectedVersion,
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
