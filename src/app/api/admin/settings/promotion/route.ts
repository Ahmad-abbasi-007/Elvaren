import { ApiError, apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { z } from "zod";

const promotionSchema = z.object({
  title: z.string().trim().min(2).max(100),
  discount_percent: z.number().int().min(1).max(100),
  duration_days: z.number().int().min(1).max(365),
});

function promotionErrorResponse(error: unknown) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof error.code === "string" &&
    ["42703", "PGRST204"].includes(error.code)
  ) {
    return apiErrorResponse(new ApiError("Apply the seasonal promotions Supabase migration to manage store offers.", 503));
  }
  return apiErrorResponse(error);
}

export async function GET() {
  try {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("store_settings")
      .select("promotion_title, promotion_discount_percent, promotion_starts_at, promotion_ends_at")
      .eq("id", true)
      .single();
    if (error) throw error;
    return Response.json({ promotion: data });
  } catch (error) {
    return promotionErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const input = await readJson(request, promotionSchema);
    const { supabase } = await requireAdmin();
    const startsAt = new Date();
    const endsAt = new Date(startsAt.getTime() + input.duration_days * 24 * 60 * 60 * 1000);
    const { data, error } = await supabase
      .from("store_settings")
      .update({
        promotion_title: input.title,
        promotion_discount_percent: input.discount_percent,
        promotion_starts_at: startsAt.toISOString(),
        promotion_ends_at: endsAt.toISOString(),
      })
      .eq("id", true)
      .select("promotion_title, promotion_discount_percent, promotion_starts_at, promotion_ends_at")
      .single();
    if (error) throw error;
    return Response.json({ promotion: data });
  } catch (error) {
    return promotionErrorResponse(error);
  }
}

export async function DELETE() {
  try {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("store_settings")
      .update({
        promotion_title: null,
        promotion_discount_percent: null,
        promotion_starts_at: null,
        promotion_ends_at: null,
      })
      .eq("id", true)
      .select("promotion_title, promotion_discount_percent, promotion_starts_at, promotion_ends_at")
      .single();
    if (error) throw error;
    return Response.json({ promotion: data });
  } catch (error) {
    return promotionErrorResponse(error);
  }
}
