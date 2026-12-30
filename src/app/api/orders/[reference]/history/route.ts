import { connection } from "next/server";
import { apiError, apiSuccess, handleApiError } from "@/lib/api-response";
import { getOrderHistoryByReference } from "@/services/order.service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  try {
    await connection();
    const { reference } = await params;
    const history = await getOrderHistoryByReference(reference);
    if (!history) {
      return apiError(404, "ORDER_NOT_FOUND", `Order ${reference} was not found.`);
    }
    return apiSuccess(history);
  } catch (error) {
    return handleApiError(error);
  }
}
