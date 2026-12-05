import { ApiError, apiErrorResponse, requireUser } from "@/lib/api";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase
      .from("orders")
      .select("id, order_number, status, payment_method, currency, customer_name, customer_email, customer_phone, shipping_address, subtotal_paisa, discount_paisa, shipping_paisa, total_paisa, created_at, order_items(product_name, sku, size, colour, unit_price_paisa, quantity, line_total_paisa), payments(status, provider, amount_paisa, receipt_path)")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError("Order not found.", 404);
    const order = {
      ...data,
      payments: Array.isArray(data.payments) ? data.payments : data.payments ? [data.payments] : [],
    };
    return Response.json({ order });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
