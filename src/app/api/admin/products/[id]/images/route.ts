import { randomUUID } from "node:crypto";
import { ApiError, apiErrorResponse, requireAdmin } from "@/lib/api";
import { assertFileSignature } from "@/lib/uploads";

const imageTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const { id: productId } = await params;
    const contentLength = Number(request.headers.get("content-length") ?? 0);
    if (contentLength > 11 * 1024 * 1024) throw new ApiError("Image upload exceeds the 10 MB limit.", 413);
    const { supabase } = await requireAdmin();
    const formData = await request.formData();
    const file = formData.get("image");
    const bucket = formData.get("gallery") === "true" ? "product-galleries" : "product-images";
    const altText = String(formData.get("altText") ?? "").trim().slice(0, 300);
    const isPrimary = formData.get("isPrimary") === "true";

    if (!(file instanceof File)) throw new ApiError("A product image file is required.", 400);
    const extension = imageTypes.get(file.type);
    if (!extension || file.size === 0 || file.size > 10 * 1024 * 1024) {
      throw new ApiError("Upload a JPEG, PNG, or WebP image under 10 MB.", 400);
    }
    await assertFileSignature(file);

    const { data: product, error: productError } = await supabase
      .from("products")
      .select("id")
      .eq("id", productId)
      .maybeSingle();
    if (productError) throw productError;
    if (!product) throw new ApiError("Product not found.", 404);

    const path = `${productId}/${randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(path, file, { contentType: file.type, upsert: false });
    if (uploadError) throw new ApiError("Product image upload failed.", 400);

    const { data, error } = await supabase
      .from("product_images")
      .insert({
        product_id: productId,
        storage_path: `${bucket}/${path}`,
        alt_text: altText,
        is_primary: isPrimary,
      })
      .select()
      .single();
    if (error) {
      const { error: cleanupError } = await supabase.storage.from(bucket).remove([path]);
      if (cleanupError) console.error("[admin] Could not clean up rejected product image", cleanupError.message);
      throw error;
    }

    return Response.json({ image: data }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
