import { ApiError, apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { z } from "zod";

const variantUpdateSchema = z.object({
  sku: z.string().trim().min(2).max(100).optional(),
  size: z.string().trim().min(1).max(40).optional(),
  colour: z.string().trim().max(80).optional(),
  price_paisa: z.number().int().min(0).nullable().optional(),
  is_active: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0, "At least one variant field must be provided.");

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const input = await readJson(request, variantUpdateSchema);
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("product_variants")
      .update(input)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError("Product variant not found.", 404);
    return Response.json({ variant: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
