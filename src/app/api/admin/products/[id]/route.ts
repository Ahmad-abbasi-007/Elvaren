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
    const { data, error } = await supabase
      .from("products")
      .update({ status: "archived" })
      .eq("id", id)
      .select("id, status")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError("Product not found.", 404);
    return Response.json({ product: data });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
