import { ApiError, apiErrorResponse, readJson, requireUser } from "@/lib/api";
import { passwordUpdateSchema } from "@/lib/schemas";

export async function PATCH(request: Request) {
  try {
    const input = await readJson(request, passwordUpdateSchema);
    const { supabase } = await requireUser();
    const { error } = await supabase.auth.updateUser({ password: input.password });
    if (error) throw new ApiError("Password does not meet the account security requirements.", 400);
    return Response.json({ message: "Your password has been updated." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
