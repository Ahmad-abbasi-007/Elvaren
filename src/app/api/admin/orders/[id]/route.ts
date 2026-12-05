import { ApiError, apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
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

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const { supabase } = await requireAdmin();
    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("id, status, payment_method, payments(id, provider, status, receipt_path)")
      .eq("id", id)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order) throw new ApiError("Order not found.", 404);
    const payment = Array.isArray(order.payments) ? order.payments[0] : order.payments;
    if (
      order.status !== "cancelled" ||
      payment?.provider !== order.payment_method ||
      payment?.status !== "failed"
    ) {
      throw new ApiError("Only cancelled orders with a failed payment can be permanently deleted.", 409);
    }

    if (payment.receipt_path) {
      const pathParts = payment.receipt_path.split("/");
      if (pathParts.length !== 3 || pathParts[1] !== id) {
        throw new ApiError("The receipt has an invalid storage path; the order was not deleted.", 409);
      }
    }

    const { error } = await supabase.rpc("admin_delete_cancelled_failed_order", { p_order_id: id });
    if (error?.code === "PGRST202") {
      throw new ApiError("Apply the order-deletion Supabase migration before deleting cancelled orders with failed payments.", 503);
    }
    if (error?.code === "P0001") throw new ApiError(error.message, 409);
    if (error) throw error;

    let cleanupWarning = false;
    if (payment.receipt_path) {
      try {
        const { error: storageError } = await supabase.storage
          .from("payment-receipts")
          .remove([payment.receipt_path]);
        if (storageError) {
          console.error("[admin] Could not clean up deleted payment receipt", storageError.message);
          cleanupWarning = true;
        }
      } catch (storageError) {
        console.error("[admin] Could not clean up deleted payment receipt", storageError);
        cleanupWarning = true;
      }
    }
    return Response.json({
      message: cleanupWarning
        ? "Order deleted, but its payment receipt file could not be removed."
        : payment.receipt_path
          ? "Order and its payment receipt permanently deleted."
          : "Order permanently deleted.",
      cleanupWarning,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
