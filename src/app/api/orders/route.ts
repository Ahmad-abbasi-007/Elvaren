import { apiErrorResponse, requireUser } from "@/lib/api";

export async function GET() {
  try {
    const { supabase, user } = await requireUser();
    const { data, error } = await supabase
      .from("orders")
      .select("id, order_number, status, payment_method, currency, subtotal_paisa, discount_paisa, shipping_paisa, total_paisa, created_at, order_items(product_name, sku, size, colour, unit_price_paisa, quantity, line_total_paisa), payments(status, provider, amount_paisa, receipt_path)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) throw error;
    const orders = (data ?? []).map((order) => ({
      ...order,
      payments: Array.isArray(order.payments) ? order.payments : order.payments ? [order.payments] : [],
    }));
    return Response.json({ orders });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
