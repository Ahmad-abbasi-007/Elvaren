import { apiErrorResponse, readJson, requireUser } from "@/lib/api";
import { profileUpdateSchema } from "@/lib/schemas";

export async function GET() {
  try {
    const { supabase, user } = await requireUser();
    const [profileResult, roleResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, email, full_name, phone, created_at, updated_at")
        .eq("id", user.id)
        .single(),
      supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .maybeSingle(),
    ]);

    if (profileResult.error) throw profileResult.error;
    if (roleResult.error) throw roleResult.error;
    return Response.json({ profile: profileResult.data, isAdmin: Boolean(roleResult.data) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const input = await readJson(request, profileUpdateSchema);
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase
      .from("profiles")
      .update(input)
      .eq("id", user.id)
      .select("id, email, full_name, phone, updated_at")
      .single();

    if (error) throw error;
    return Response.json({ profile: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
