import { randomUUID } from "node:crypto";
import { ApiError, apiErrorResponse, requireUser } from "@/lib/api";
import { assertFileSignature } from "@/lib/uploads";

const acceptedTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["application/pdf", "pdf"],
]);

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { id: orderId } = await params;
    const { supabase, user } = await requireUser();
    const { data: role, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (roleError) throw roleError;

    let orderQuery = supabase.from("orders").select("id").eq("id", orderId);
    if (!role) orderQuery = orderQuery.eq("user_id", user.id);
    const { data: order, error: orderError } = await orderQuery.maybeSingle();
    if (orderError) throw orderError;
    if (!order) throw new ApiError("Order not found.", 404);

    const { data: payment, error: paymentError } = await supabase
      .from("payments")
      .select("receipt_path")
      .eq("order_id", orderId)
      .eq("provider", "manual_bank_transfer")
      .maybeSingle();
    if (paymentError) throw paymentError;
    if (!payment?.receipt_path) throw new ApiError("No bank transfer receipt is available.", 404);

    const { data, error } = await supabase.storage
      .from("payment-receipts")
      .createSignedUrl(payment.receipt_path, 60);
    if (error) throw error;
    return Response.json({ url: data.signedUrl, expiresIn: 60 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const { id: orderId } = await params;
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > 11 * 1024 * 1024) throw new ApiError("Receipt upload exceeds the 10 MB limit.", 413);
    const { supabase, user } = await requireUser();
    const formData = await request.formData();
    const file = formData.get("receipt");
    if (!(file instanceof File)) throw new ApiError("A payment receipt file is required.", 400);
    const extension = acceptedTypes.get(file.type);
    if (!extension || file.size === 0 || file.size > 10 * 1024 * 1024) {
      throw new ApiError("Upload a PDF, JPEG, PNG, or WebP receipt under 10 MB.", 400);
    }
    await assertFileSignature(file);

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("id, payment_method")
      .eq("id", orderId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order || order.payment_method !== "manual_bank_transfer") {
      throw new ApiError("No bank transfer payment was found for this order.", 404);
    }

    const path = `${user.id}/${orderId}/${randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("payment-receipts")
      .upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) throw new ApiError("The receipt could not be uploaded.", 400);

    const { error: receiptError } = await supabase.rpc("submit_bank_transfer_receipt", {
      p_order_id: orderId,
      p_receipt_path: path,
    });
    if (receiptError) {
      const { error: cleanupError } = await supabase.storage.from("payment-receipts").remove([path]);
      if (cleanupError) console.error("[payments] Could not clean up rejected receipt", cleanupError.message);
      throw new ApiError("The receipt could not be attached to this order.", 409);
    }

    return Response.json({ message: "Receipt submitted for verification." }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
