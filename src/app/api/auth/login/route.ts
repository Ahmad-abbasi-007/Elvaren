import { ApiError, apiErrorResponse, readJson } from "@/lib/api";
import { loginSchema } from "@/lib/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const input = await readJson(request, loginSchema);
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithPassword(input);

    if (error) {
      if (error.code === "email_not_confirmed") {
        throw new ApiError("Please confirm your email before signing in.", 401);
      }
      if (error.status === 429) {
        throw new ApiError("Too many sign-in attempts. Please wait and try again.", 429);
      }
      if (error.status === undefined || error.status >= 500) {
        console.error("[auth] Sign-in service failed", error.message);
        throw new ApiError("Sign in is temporarily unavailable. Please try again.", 503);
      }
      throw new ApiError("Invalid email or password.", 401);
    }
    if (!data.user) throw new ApiError("Invalid email or password.", 401);

    const { data: adminRole, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (roleError) throw roleError;

    return Response.json({
      user: { id: data.user.id, email: data.user.email },
      isAdmin: Boolean(adminRole),
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
