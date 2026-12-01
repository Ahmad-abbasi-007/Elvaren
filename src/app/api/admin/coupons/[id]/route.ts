import { ApiError, apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { couponCreateSchema, couponPatchSchema } from "@/lib/schemas";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const input = await readJson(request, couponPatchSchema);
    const { supabase } = await requireAdmin();
    const { data: existing, error: existingError } = await supabase
      .from("coupons")
      .select("code, discount_type, discount_value, minimum_subtotal_paisa, maximum_discount_paisa, usage_limit, starts_at, expires_at, is_active")
      .eq("id", id)
      .maybeSingle();
    if (existingError) throw existingError;
    if (!existing) throw new ApiError("Coupon not found.", 404);

    const merged = couponCreateSchema.safeParse({ ...existing, ...input });
    if (!merged.success) throw new ApiError(merged.error.issues[0]?.message ?? "Coupon is invalid.", 400);
    const { data, error } = await supabase.from("coupons").update(input).eq("id", id).select().single();
    if (error) throw error;
    return Response.json({ coupon: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
