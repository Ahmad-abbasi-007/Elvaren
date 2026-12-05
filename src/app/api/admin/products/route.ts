import { ApiError, apiErrorResponse, readJson, requireAdmin } from "@/lib/api";
import { withPublicImageUrl } from "@/lib/product-media";
import { productCreateSchema } from "@/lib/schemas";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const page = Math.max(0, Number(url.searchParams.get("page") ?? 0) || 0);
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 50) || 50));
    const { supabase } = await requireAdmin();
    const { data, error, count } = await supabase
      .from("products")
      .select("id, category_id, name, slug, description, status, price_paisa, compare_at_price_paisa, created_at, updated_at, product_variants(id, sku, size, colour, price_paisa, is_active, inventory(quantity_on_hand, reserved_quantity)), product_images(id, storage_path, alt_text, sort_order, is_primary)", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(page * limit, page * limit + limit - 1);
    if (error) throw error;
    const products = (data ?? []).map((product) => ({
      ...product,
      product_variants: product.product_variants ?? [],
      product_images: [...(product.product_images ?? [])]
        .sort((left, right) => Number(right.is_primary) - Number(left.is_primary) || left.sort_order - right.sort_order)
        .map((image) => withPublicImageUrl(supabase, image)),
    }));
    return Response.json({ products, total: count ?? 0, page, limit });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = await readJson(request, productCreateSchema);
    if (
      input.compare_at_price_paisa !== undefined &&
      input.compare_at_price_paisa !== null &&
      input.compare_at_price_paisa < input.price_paisa
    ) {
      throw new ApiError("Original price must be equal to or higher than the selling price.", 400);
    }
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase.from("products").insert(input).select().single();
    if (error) throw error;
    return Response.json({ product: data }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
