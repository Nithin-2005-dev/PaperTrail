import { apiError, apiSuccess, handleApiError, parseJsonBody } from "@/lib/api-response";
import { trackOrderSchema } from "@/lib/validations/order";
import { trackCustomerOrder } from "@/services/order.service";

export async function POST(request: Request) {
  try {
    const body = await parseJsonBody(request);
    const parsed = trackOrderSchema.parse(body);

    const tracking = await trackCustomerOrder({
      reference: parsed.reference,
      email: parsed.email,
    });

    if (!tracking) {
      return apiError(
        404,
        "TRACKING_NOT_FOUND",
        "We could not find an order matching that reference and email address."
      );
    }

    return apiSuccess(tracking);
  } catch (error) {
    return handleApiError(error);
  }
}
