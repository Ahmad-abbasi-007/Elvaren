import { apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { z } from "zod";

const shippingSettingsSchema = z.object({
  shipping_fee_paisa: z.number().int().min(0),
  free_shipping_threshold_paisa: z.number().int().min(0).nullable(),
});

export async function GET() {
  try {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("store_settings")
      .select("shipping_fee_paisa, free_shipping_threshold_paisa, updated_at")
      .eq("id", true)
      .single();
    if (error) throw error;
    return Response.json({ shipping: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const input = await readJson(request, shippingSettingsSchema);
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("store_settings")
      .update(input)
      .eq("id", true)
      .select("shipping_fee_paisa, free_shipping_threshold_paisa, updated_at")
      .single();
    if (error) throw error;
    return Response.json({ shipping: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
