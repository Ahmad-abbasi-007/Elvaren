import { ApiError, apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { categoryCreateSchema } from "@/lib/schemas";

const categoryUpdateSchema = categoryCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "At least one category field must be provided.",
);

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const input = await readJson(request, categoryUpdateSchema);
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("categories")
      .update(input)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError("Category not found.", 404);
    return Response.json({ category: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase
      .from("categories")
      .update({ is_active: false })
      .eq("id", id)
      .select("id, is_active")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError("Category not found.", 404);
    return Response.json({ category: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
