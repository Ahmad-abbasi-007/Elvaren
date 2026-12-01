import { apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { categoryCreateSchema } from "@/lib/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("categories")
      .select("id, parent_id, name, slug, description, audience, image_path, sort_order")
      .eq("is_active", true)
      .order("sort_order");
    if (error) throw error;
    return Response.json({ categories: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = await readJson(request, categoryCreateSchema);
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase.from("categories").insert(input).select().single();
    if (error) throw error;
    return Response.json({ category: data }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
