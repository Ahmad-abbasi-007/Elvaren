import { apiErrorResponse, ApiError } from "@/lib/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.rpc("get_public_shipping_settings");
    if (error?.code === "PGRST202") {
      throw new ApiError("Apply the latest shopping-flow Supabase migration to enable live shipping estimates.", 503);
    }
    if (error) throw error;
    const shipping = data?.[0];
    if (!shipping) throw new ApiError("Shipping settings are not available.", 503);
    return Response.json({ shipping });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
