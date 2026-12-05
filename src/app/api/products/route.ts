import { ApiError, apiErrorResponse } from "@/lib/api";
import { withPublicImageUrl } from "@/lib/product-media";
import { applyPromotionToPrice, getActivePromotion } from "@/lib/promotions";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const audiences = new Set(["men", "women", "kids"]);
const sortFields = {
  latest: { column: "created_at", ascending: false },
  price_asc: { column: "price_paisa", ascending: true },
  price_desc: { column: "price_paisa", ascending: false },
  name: { column: "name", ascending: true },
} as const;

function isSortKey(value: string): value is keyof typeof sortFields {
  return Object.hasOwn(sortFields, value);
}

function parsePaisa(value: string | null, field: string) {
  if (value === null) return undefined;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new ApiError(`${field} must be a non-negative integer amount in paisa.`, 400);
  }
  return parsed;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const audience = url.searchParams.get("audience")?.toLowerCase();
    const categorySlug = url.searchParams.get("category")?.trim().toLowerCase();
    const stockFilter = url.searchParams.get("inStock");
    const query = url.searchParams.get("q")?.trim().slice(0, 100);
    const minPrice = parsePaisa(url.searchParams.get("minPricePaisa"), "minPricePaisa");
    const maxPrice = parsePaisa(url.searchParams.get("maxPricePaisa"), "maxPricePaisa");
    const sort = url.searchParams.get("sort") ?? "latest";
    if (audience && !audiences.has(audience)) throw new ApiError("Audience must be men, women, or kids.", 400);
    if (!isSortKey(sort)) throw new ApiError("Unsupported product sort order.", 400);
    if (stockFilter !== null && stockFilter !== "true" && stockFilter !== "false") {
      throw new ApiError("inStock must be true or false.", 400);
    }
    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      throw new ApiError("Minimum price cannot exceed maximum price.", 400);
    }

    const supabase = await createSupabaseServerClient();
    const promotion = await getActivePromotion(supabase);
    let categoryIds: string[] | undefined;
    if (audience || categorySlug) {
      let categoriesQuery = supabase
        .from("categories")
        .select("id")
        .eq("is_active", true);
      if (audience) categoriesQuery = categoriesQuery.eq("audience", audience);
      if (categorySlug) categoriesQuery = categoriesQuery.eq("slug", categorySlug);
      const { data: categories, error: categoryError } = await categoriesQuery;
      if (categoryError) throw categoryError;
      categoryIds = (categories ?? []).map((category) => category.id);
      if (!categoryIds.length) return Response.json({ products: [] });
    }

    const ordering = sortFields[sort];
    let productsQuery = supabase
      .from("products")
      .select("id, category_id, name, slug, description, price_paisa, compare_at_price_paisa, created_at, categories(id, name, slug, audience), product_variants(id, sku, size, colour, price_paisa), product_images(id, storage_path, alt_text, sort_order, is_primary)")
      .eq("status", "active")
      .order(ordering.column, { ascending: ordering.ascending })
      .limit(100);

    if (categoryIds) productsQuery = productsQuery.in("category_id", categoryIds);
    if (query) productsQuery = productsQuery.textSearch("search_document", query, { type: "websearch", config: "simple" });
    if (minPrice !== undefined) productsQuery = productsQuery.gte("price_paisa", minPrice);
    if (maxPrice !== undefined) productsQuery = productsQuery.lte("price_paisa", maxPrice);

    const { data, error } = await productsQuery;
    if (error) throw error;

    const variantIds = (data ?? []).flatMap((product) =>
      (product.product_variants ?? []).map((variant) => variant.id),
    );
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

    const products = (data ?? []).map((product) => ({
      ...product,
      price_paisa: promotion
        ? applyPromotionToPrice(product.price_paisa, promotion.discount_percent)
        : product.price_paisa,
      compare_at_price_paisa: promotion
        ? product.compare_at_price_paisa ?? product.price_paisa
        : product.compare_at_price_paisa,
      product_variants: (product.product_variants ?? []).map((variant) => ({
        ...variant,
        price_paisa: promotion && variant.price_paisa !== null
          ? applyPromotionToPrice(variant.price_paisa, promotion.discount_percent)
          : variant.price_paisa,
        in_stock: inStock.has(variant.id),
        available_quantity: availableQuantityById.get(variant.id) ?? null,
      })),
      product_images: [...(product.product_images ?? [])].sort(
        (left, right) => Number(right.is_primary) - Number(left.is_primary) || left.sort_order - right.sort_order,
      ).map((image) => withPublicImageUrl(supabase, image)),
    }));
    return Response.json({
      products: stockFilter === "true"
        ? products.filter((product) => product.product_variants.some((variant) => variant.in_stock))
        : stockFilter === "false"
          ? products.filter((product) => product.product_variants.length > 0 && product.product_variants.every((variant) => !variant.in_stock))
          : products,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
