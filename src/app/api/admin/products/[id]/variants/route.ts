import { apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { z } from "zod";

const variantSchema = z.object({
  sku: z.string().trim().min(2).max(100),
  size: z.string().trim().min(1).max(40),
  colour: z.string().trim().max(80).default(""),
  price_paisa: z.number().int().min(0).nullable().optional(),
  is_active: z.boolean().default(true),
});

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const { id: productId } = await params;
    const input = await readJson(request, variantSchema);
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("product_variants")
      .insert({ ...input, product_id: productId })
      .select()
      .single();
    if (error) throw error;
    return Response.json({ variant: data }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
