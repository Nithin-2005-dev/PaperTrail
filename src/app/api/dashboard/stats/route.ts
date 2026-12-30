import { connection } from "next/server";
import { apiSuccess, handleApiError } from "@/lib/api-response";
import { getDashboardStats } from "@/services/order.service";

export async function GET() {
  try {
    await connection();
    const stats = await getDashboardStats();
    return apiSuccess(stats);
  } catch (error) {
    return handleApiError(error);
  }
}
