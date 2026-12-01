import { apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { couponCreateSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("coupons")
      .select("id, code, discount_type, discount_value, minimum_subtotal_paisa, maximum_discount_paisa, usage_limit, usage_count, starts_at, expires_at, is_active, created_at")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return Response.json({ coupons: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = await readJson(request, couponCreateSchema);
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase.from("coupons").insert(input).select().single();
    if (error) throw error;
    return Response.json({ coupon: data }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
