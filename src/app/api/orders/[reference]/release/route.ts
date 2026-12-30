import { apiSuccess, handleApiError, parseJsonBody } from "@/lib/api-response";
import { releaseOrderSchema } from "@/lib/validations/order";
import { releaseOrderFromHold } from "@/services/order.service";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  try {
    const { reference } = await params;
    const body = await parseJsonBody(request);
    const parsed = releaseOrderSchema.parse(body);

    const updated = await releaseOrderFromHold({
      reference,
      performedBy: parsed.performedBy,
      note: parsed.note,
      expectedVersion: parsed.expectedVersion,
    });

    return apiSuccess(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
