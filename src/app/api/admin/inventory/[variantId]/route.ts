import { apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { z } from "zod";

const inventorySchema = z.object({
  quantity_on_hand: z.number().int().min(0),
  note: z.string().trim().max(500).optional(),
});

type RouteParams = { params: Promise<{ variantId: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { variantId } = await params;
    const input = await readJson(request, inventorySchema);
    const { supabase } = await requireAdmin();
    const { error } = await supabase.rpc("admin_adjust_inventory", {
      p_variant_id: variantId,
      p_quantity_on_hand: input.quantity_on_hand,
      p_note: input.note ?? null,
    });
    if (error) throw error;
    return Response.json({ message: "Inventory updated." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
