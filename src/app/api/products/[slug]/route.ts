import { ApiError, apiErrorResponse } from "@/lib/api";
import { withPublicImageUrl } from "@/lib/product-media";
import { applyPromotionToPrice, getActivePromotion } from "@/lib/promotions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type RouteParams = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, { params }: RouteParams) {
  try {
    const { slug } = await params;
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("products")
      .select("id, category_id, name, slug, description, price_paisa, compare_at_price_paisa, created_at, categories(id, name, slug, audience), product_variants(id, sku, size, colour, price_paisa), product_images(id, storage_path, alt_text, sort_order, is_primary)")
      .eq("slug", slug)
      .eq("status", "active")
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new ApiError("Product not found.", 404);
    const promotion = await getActivePromotion(supabase);
    const variantIds = (data.product_variants ?? []).map((variant) => variant.id);
    const availability = variantIds.length
      ? await supabase.rpc("get_variant_availability", { p_variant_ids: variantIds })
      : { data: [], error: null };
    if (availability.error) throw availability.error;
    const inStock = new Set(
      (availability.data ?? [])
        .filter((item: { in_stock: boolean; variant_id: string }) => item.in_stock)
        .map((item: { in_stock: boolean; variant_id: string }) => item.variant_id),
    );
    const availableQuantityById = new Map(
      (availability.data ?? []).map((item: { available_quantity: number; variant_id: string }) => [
        item.variant_id,
        item.available_quantity,
      ]),
    );

    return Response.json({
      product: {
        ...data,
        price_paisa: promotion
          ? applyPromotionToPrice(data.price_paisa, promotion.discount_percent)
          : data.price_paisa,
        compare_at_price_paisa: promotion
          ? data.compare_at_price_paisa ?? data.price_paisa
          : data.compare_at_price_paisa,
        product_variants: (data.product_variants ?? []).map((variant) => ({
          ...variant,
          price_paisa: promotion && variant.price_paisa !== null
            ? applyPromotionToPrice(variant.price_paisa, promotion.discount_percent)
            : variant.price_paisa,
          in_stock: inStock.has(variant.id),
          available_quantity: availableQuantityById.get(variant.id) ?? null,
        })),
        product_images: [...(data.product_images ?? [])].sort(
          (left, right) => Number(right.is_primary) - Number(left.is_primary) || left.sort_order - right.sort_order,
        ).map((image) => withPublicImageUrl(supabase, image)),
      },
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
