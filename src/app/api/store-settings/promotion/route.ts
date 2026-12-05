import { apiErrorResponse } from "@/lib/api";
import { getActivePromotion } from "@/lib/promotions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const promotion = await getActivePromotion(supabase);
    return Response.json({ promotion });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
