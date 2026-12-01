import { apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { orderStatusSchema } from "@/lib/schemas";

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const input = await readJson(request, orderStatusSchema);
    const { supabase } = await requireAdmin();
    const { error } = await supabase.rpc("admin_update_order_status", {
      p_order_id: id,
      p_status: input.status,
    });
    if (error) throw error;
    return Response.json({ message: "Order status updated." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
