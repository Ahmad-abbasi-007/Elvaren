import { ApiError, apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { productCreateSchema } from "@/lib/schemas";

const productUpdateSchema = productCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "At least one product field must be provided.",
);

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const input = await readJson(request, productUpdateSchema);
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("products")
      .update(input)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError("Product not found.", 404);
    return Response.json({ product: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("products")
      .update({ status: "archived" })
      .eq("id", id)
      .select("id, status")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError("Product not found.", 404);
    return Response.json({ product: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
