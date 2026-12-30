import { connection } from "next/server";
import { apiError, apiSuccess, handleApiError } from "@/lib/api-response";
import { getOrderByReference } from "@/services/order.service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ reference: string }> }
) {
  try {
    await connection();
    const { reference } = await params;
    const order = await getOrderByReference(reference);
    if (!order) {
      return apiError(404, "ORDER_NOT_FOUND", `Order ${reference} was not found.`);
    }
    return apiSuccess(order);
  } catch (error) {
    return handleApiError(error);
  }
}
