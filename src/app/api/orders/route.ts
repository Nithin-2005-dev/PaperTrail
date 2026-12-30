import { connection, type NextRequest } from "next/server";
import { apiSuccess, handleApiError } from "@/lib/api-response";
import { orderQuerySchema } from "@/lib/validations/order";
import { listOrders } from "@/services/order.service";

export async function GET(request: NextRequest) {
  try {
    await connection();
    const sp = request.nextUrl.searchParams;
    const query = orderQuerySchema.parse({
      stage: sp.get("stage") ?? undefined,
      risk: sp.get("risk") ?? undefined,
      search: sp.get("search") ?? undefined,
      sort: sp.get("sort") ?? undefined,
      page: sp.get("page") ?? undefined,
      pageSize: sp.get("pageSize") ?? undefined,
    });

    const result = await listOrders(query);
    return apiSuccess(result);
  } catch (error) {
    return handleApiError(error);
  }
}
