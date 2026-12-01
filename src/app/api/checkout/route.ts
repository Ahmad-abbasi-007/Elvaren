import { ApiError, apiErrorResponse, readJson, requireUser } from "@/lib/api";
import { checkoutSchema } from "@/lib/schemas";

export async function POST(request: Request) {
  try {
    const input = await readJson(request, checkoutSchema);
    const idempotencyKey = request.headers.get("idempotency-key");
    if (!idempotencyKey || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) {
      throw new ApiError("A UUID Idempotency-Key header is required.", 400);
    }

    if (["jazzcash", "easypaisa", "card"].includes(input.paymentMethod)) {
      throw new ApiError(
        "This payment provider is not configured. Choose COD or manual bank transfer until merchant setup is complete.",
        503,
      );
    }

    const { supabase, user } = await requireUser();
    const { data: cart, error: cartError } = await supabase
      .from("carts")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (cartError) throw cartError;
    if (!cart) throw new ApiError("Your cart is empty.", 400);

    const { data: orderId, error } = await supabase.rpc("create_order_from_cart", {
      p_cart_id: cart.id,
      p_customer: input.customer,
      p_shipping_address: input.shippingAddress,
      p_payment_method: input.paymentMethod,
      p_coupon_code: input.couponCode ?? null,
      p_idempotency_key: idempotencyKey,
    });
    if (error) {
      console.error("[checkout] Order creation failed", error.message);
      throw new ApiError("Order could not be completed. Check your cart, coupon, and delivery details.", 409);
    }
    if (!orderId) throw new Error("Order creation did not return an order ID.");

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("id, order_number, status, payment_method, currency, subtotal_paisa, discount_paisa, shipping_paisa, total_paisa, created_at, order_items(product_name, sku, size, colour, unit_price_paisa, quantity, line_total_paisa), payments(id, status, provider)")
      .eq("id", orderId)
      .single();
    if (orderError) throw orderError;
    return Response.json({ order }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
