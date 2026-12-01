import { ApiError, apiErrorResponse, readJson } from "@/lib/api";
import { passwordResetSchema } from "@/lib/schemas";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const input = await readJson(request, passwordResetSchema);
    const supabase = await createSupabaseServerClient();
    const callback = new URL(
      "/api/auth/callback?next=/account/reset-password",
      process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin,
    );
    const { error } = await supabase.auth.resetPasswordForEmail(input.email, {
      redirectTo: callback.toString(),
    });

    if (error) {
      console.error("[auth] Password reset request failed", error.message);
      if (error.status === 429) {
        throw new ApiError("Too many reset requests. Please wait before trying again.", 429);
      }
      throw new ApiError("We could not send the reset email. Please try again later.", 503);
    }
    return Response.json({
      message: "If an account exists for that email, password reset instructions will be sent.",
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
