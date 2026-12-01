import { randomUUID } from "node:crypto";
import { apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { z } from "zod";

const paymentStatusSchema = z.object({
  status: z.enum(["pending", "awaiting_verification", "paid", "failed", "refunded"]),
});

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const input = await readJson(request, paymentStatusSchema);
    const { supabase } = await requireAdmin();
    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("provider")
      .eq("id", id)
      .maybeSingle();
    if (paymentError) throw paymentError;
    if (!payment) return Response.json({ error: "Payment not found." }, { status: 404 });

    const { error } = await supabase.rpc("admin_set_payment_status", {
      p_payment_id: id,
      p_status: input.status,
      p_provider_event_id: randomUUID(),
      p_event_type:
        input.status === "paid" && payment.provider === "cod"
          ? "cod_collected"
          : input.status === "paid" && payment.provider === "manual_bank_transfer"
            ? "bank_transfer_verified"
            : input.status === "paid"
              ? "admin_verified_payment"
              : "admin_updated_payment",
      p_event_payload: {},
    });
    if (error) throw error;
    return Response.json({ message: "Payment status updated." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
