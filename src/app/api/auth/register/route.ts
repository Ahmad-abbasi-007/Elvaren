import { ApiError, apiErrorResponse, readJson } from "@/lib/api";
import { registrationSchema } from "@/lib/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const input = await readJson(request, registrationSchema);
    const supabase = await createSupabaseServerClient();
    const callbackUrl = new URL(
      "/api/auth/callback",
      process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin,
    );
    const { error } = await supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        emailRedirectTo: callbackUrl.toString(),
        data: { full_name: input.fullName, phone: input.phone },
      },
    });

    if (error) {
      console.error("[auth] Registration failed", error.message);
      if (error.code === "user_already_exists" || error.code === "email_exists") {
        return Response.json(
          { message: "If this address can be registered, a confirmation email will be sent." },
          { status: 202 },
        );
      }
      if (error.status === 429) {
        throw new ApiError("Too many signup attempts. Please wait before trying again.", 429);
      }
      if (error.status === undefined || error.status >= 500) {
        throw new ApiError("Account creation is temporarily unavailable. Please try again.", 503);
      }
      throw new ApiError("We could not create your account. Check your details or try signing in.", 400);
    }
    return Response.json(
      { message: "If this address can be registered, a confirmation email will be sent." },
      { status: 202 },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
