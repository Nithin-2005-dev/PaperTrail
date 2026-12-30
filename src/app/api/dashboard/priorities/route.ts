import { connection } from "next/server";
import { apiSuccess, handleApiError } from "@/lib/api-response";
import { getPriorityRecommendations } from "@/services/priority.service";

export async function GET() {
  try {
    await connection();
    const priorities = await getPriorityRecommendations();
    return apiSuccess(priorities);
  } catch (error) {
    return handleApiError(error);
  }
}
