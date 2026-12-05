import { apiErrorResponse, requireAdmin } from "@/lib/api";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const status = url.searchParams.get("status");
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 50) || 50));
    const { supabase } = await requireAdmin();
    let query = supabase
      .from("orders")
      .select("id, order_number, user_id, status, payment_method, currency, customer_name, customer_email, customer_phone, shipping_address, subtotal_paisa, discount_paisa, shipping_paisa, total_paisa, created_at, order_items(product_name, sku, size, colour, unit_price_paisa, quantity), payments(id, status, provider, amount_paisa, receipt_path)", { count: "exact" })
      .order("created_at", { ascending: false })
      .limit(limit);
    if (status) query = query.eq("status", status);
    const { data, error, count } = await query;
    if (error) throw error;
    const orders = (data ?? []).map((order) => ({
      ...order,
      payments: Array.isArray(order.payments) ? order.payments : order.payments ? [order.payments] : [],
    }));
    return Response.json({ orders, total: count ?? 0 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
