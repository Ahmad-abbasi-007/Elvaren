import { apiErrorResponse, requireAdmin } from "@/lib/api";

export async function GET() {
  try {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase.rpc("admin_store_report");
    if (error) throw error;
    return Response.json({ report: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
