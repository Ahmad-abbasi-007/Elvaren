import { ApiError, apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { productCreateSchema } from "@/lib/schemas";

const productUpdateSchema = productCreateSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  "At least one product field must be provided.",
);

type RouteParams = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const input = await readJson(request, productUpdateSchema);
    const { supabase } = await requireAdmin();
    if (input.status === "active") {
      const { data: product, error: productError } = await supabase
        .from("products")
        .select("id, category_id")
        .eq("id", id)
        .maybeSingle();
      if (productError) throw productError;
      if (!product) throw new ApiError("Product not found.", 404);
      const categoryId = "category_id" in input ? input.category_id : product.category_id;
      if (!categoryId) {
        throw new ApiError("Choose a category before publishing this product.", 400);
      }

      const [categoryResult, imageResult, variantResult] = await Promise.all([
        supabase
          .from("categories")
          .select("id")
          .eq("id", categoryId)
          .eq("is_active", true)
          .maybeSingle(),
        supabase
          .from("product_images")
          .select("id")
          .eq("product_id", id)
          .limit(1),
        supabase
          .from("product_variants")
          .select("id, is_active, inventory(quantity_on_hand, reserved_quantity)")
          .eq("product_id", id)
          .eq("is_active", true),
      ]);
      if (categoryResult.error) throw categoryResult.error;
      if (imageResult.error) throw imageResult.error;
      if (variantResult.error) throw variantResult.error;
      if (!categoryResult.data) {
        throw new ApiError("Choose an active category before publishing this product.", 400);
      }
      if (!imageResult.data?.length) {
        throw new ApiError("Upload at least one product image before publishing.", 400);
      }

      const variants = (variantResult.data ?? []) as Array<{
        is_active: boolean;
        inventory: { quantity_on_hand: number; reserved_quantity: number } |
          { quantity_on_hand: number; reserved_quantity: number }[] |
          null;
      }>;
      const hasStock = variants.some((variant) => {
        const inventory = Array.isArray(variant.inventory)
          ? variant.inventory[0]
          : variant.inventory;
        return Boolean(inventory && inventory.quantity_on_hand > inventory.reserved_quantity);
      });
      if (!hasStock) {
        throw new ApiError("Add at least one size/colour variant and save positive stock before publishing.", 400);
      }
    }

    const { data, error } = await supabase
      .from("products")
      .update(input)
      .eq("id", id)
      .select()
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError("Product not found.", 404);
    return Response.json({ product: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteParams) {
  try {
    const { id } = await params;
    const { supabase } = await requireAdmin();
    const { data: product, error: productError } = await supabase
      .from("products")
      .select("id")
      .eq("id", id)
      .maybeSingle();
    if (productError) throw productError;
    if (!product) throw new ApiError("Product not found.", 404);

    const [{ data: orderItem, error: orderItemError }, { data: variants, error: variantError }] = await Promise.all([
      supabase
        .from("order_items")
        .select("id")
        .eq("product_id", id)
        .limit(1)
        .maybeSingle(),
      supabase
        .from("product_variants")
        .select("id")
        .eq("product_id", id),
    ]);
    if (orderItemError) throw orderItemError;
    if (variantError) throw variantError;
    if (orderItem) {
      throw new ApiError("This product has order history and cannot be permanently deleted. Archive it instead.", 409);
    }
    if (variants?.length) {
      const { data: variantOrderItem, error: variantOrderItemError } = await supabase
        .from("order_items")
        .select("id")
        .in("variant_id", variants.map((variant) => variant.id))
        .limit(1)
        .maybeSingle();
      if (variantOrderItemError) throw variantOrderItemError;
      if (variantOrderItem) {
        throw new ApiError("This product has order history and cannot be permanently deleted. Archive it instead.", 409);
      }
    }

    const { data: images, error: imageError } = await supabase
      .from("product_images")
      .select("storage_path")
      .eq("product_id", id);
    if (imageError) throw imageError;
    const filesByBucket = new Map<string, Set<string>>();
    for (const image of images ?? []) {
      const [bucket, ...pathParts] = image.storage_path.split("/");
      if (!["product-images", "product-galleries"].includes(bucket) || pathParts.length === 0) {
        throw new ApiError("A product image has an invalid storage path; the product was not deleted.", 409);
      }
      const paths = filesByBucket.get(bucket) ?? new Set<string>();
      paths.add(pathParts.join("/"));
      filesByBucket.set(bucket, paths);
    }
    const { error } = await supabase.rpc("admin_delete_product", { p_product_id: id });
    if (error?.code === "P0001") throw new ApiError(error.message, 409);
    if (error) throw error;

    let cleanupWarning = false;
    for (const [bucket, paths] of filesByBucket) {
      try {
        const { error: storageError } = await supabase.storage.from(bucket).remove([...paths]);
        if (storageError) {
          console.error("[admin] Could not clean up deleted product images", storageError.message);
          cleanupWarning = true;
        }
      } catch (storageError) {
        console.error("[admin] Could not clean up deleted product images", storageError);
        cleanupWarning = true;
      }
    }
    return Response.json({
      message: cleanupWarning
        ? "Product deleted, but some image files could not be removed."
        : "Product permanently deleted.",
      cleanupWarning,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
