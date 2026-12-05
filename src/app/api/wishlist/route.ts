import { ApiError, apiErrorResponse, readJson, requireUser } from "@/lib/api";
import { applyPromotionToPrice, getActivePromotion } from "@/lib/promotions";
import { z } from "zod";

const wishlistItemSchema = z.object({ productId: z.string().uuid() });

export async function GET() {
  try {
    const { supabase, user } = await requireUser();
    const { data: wishlist, error: wishlistError } = await supabase
      .from("wishlists")
      .upsert({ user_id: user.id }, { onConflict: "user_id" })
      .select("id")
      .single();
    if (wishlistError) throw wishlistError;

    const { data, error } = await supabase
      .from("wishlist_items")
      .select("product_id, created_at, products(id, name, slug, price_paisa, compare_at_price_paisa, product_images(storage_path, alt_text))")
      .eq("wishlist_id", wishlist.id)
      .order("created_at", { ascending: false });
    if (error) throw error;
    const promotion = await getActivePromotion(supabase);
    const items = (data ?? []).map((item) => ({
      ...item,
      products: item.products.map((product) => promotion
        ? {
            ...product,
            price_paisa: applyPromotionToPrice(product.price_paisa, promotion.discount_percent),
            compare_at_price_paisa: product.compare_at_price_paisa ?? product.price_paisa,
          }
        : product),
    }));
    return Response.json({ items });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = await readJson(request, wishlistItemSchema);
    const { supabase, user } = await requireUser();
    const { data: wishlist, error: wishlistError } = await supabase
      .from("wishlists")
      .upsert({ user_id: user.id }, { onConflict: "user_id" })
      .select("id")
      .single();
    if (wishlistError) throw wishlistError;

    const { error } = await supabase
      .from("wishlist_items")
      .upsert({ wishlist_id: wishlist.id, product_id: input.productId }, { onConflict: "wishlist_id,product_id" });
    if (error) throw error;
    return Response.json({ message: "Item saved." }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const input = await readJson(request, wishlistItemSchema);
    const { supabase, user } = await requireUser();
    const { data: wishlist, error: wishlistError } = await supabase
      .from("wishlists")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (wishlistError) throw wishlistError;
    if (!wishlist) throw new ApiError("Wishlist item was not found.", 404);

    const { error } = await supabase
      .from("wishlist_items")
      .delete()
      .eq("wishlist_id", wishlist.id)
      .eq("product_id", input.productId);
    if (error) throw error;
    return Response.json({ message: "Item removed." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
