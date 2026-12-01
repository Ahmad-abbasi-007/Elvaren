import { apiErrorResponse } from "@/lib/api";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST() {
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    return Response.json({ message: "Signed out." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
