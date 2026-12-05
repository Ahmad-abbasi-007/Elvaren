import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { ApiError, apiErrorResponse, readJson } from "@/lib/api";
import { cartItemSchema, cartQuantitySchema } from "@/lib/schemas";
import { withPublicImageUrl } from "@/lib/product-media";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const guestCookieName = "elv_guest_cart";
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getCartIdentity() {
  const store = await cookies();
  const cookie = store.get(guestCookieName)?.value;
  const token = cookie && uuidPattern.test(cookie) ? cookie : randomUUID();

  if (token !== cookie) {
    store.set(guestCookieName, token, {
      httpOnly: true,
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
  }

  return token;
}

async function getContext() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();

  if (data.user) {
    const token = (await cookies()).get(guestCookieName)?.value;
    if (token && uuidPattern.test(token)) {
      const { error } = await supabase.rpc("merge_guest_cart", { p_guest_token: token });
      if (error) throw error;
      (await cookies()).delete(guestCookieName);
    }
    return { supabase, user: data.user, guestToken: null };
  }

  return { supabase, user: null, guestToken: await getCartIdentity() };
}

export async function GET() {
  try {
    const { supabase, guestToken } = await getContext();
    const { error: pruneError } = await supabase.rpc("prune_cart", {
      p_guest_token: guestToken,
    });
    if (pruneError) throw pruneError;
    const { data, error } = await supabase.rpc("get_cart_contents", {
      p_guest_token: guestToken,
    });
    if (error) throw error;
    const cartItems = (data ?? []) as Array<{
      variant_id: string;
      product_id: string;
      sku: string;
      product_name: string;
      size: string;
      colour: string;
      unit_price_paisa: number;
      quantity: number;
      in_stock: boolean;
      available_quantity: number;
      image_path: string | null;
    }>;
    const productIds = [...new Set(cartItems.map((item) => item.product_id))];
    const { data: productSlugs, error: productError } = productIds.length
      ? await supabase.from("products").select("id, slug").in("id", productIds)
      : { data: [], error: null };
    if (productError) throw productError;
    const slugById = new Map((productSlugs ?? []).map((product) => [product.id, product.slug]));
    const items = cartItems.map((item) => ({
      ...item,
      available_quantity: Number.isSafeInteger(item.available_quantity)
        ? Math.max(0, item.available_quantity)
        : item.in_stock
          ? 1
          : 0,
      product_slug: slugById.get(item.product_id) ?? item.product_id,
      image_url: item.image_path
        ? withPublicImageUrl(supabase, { storage_path: item.image_path }).url
        : null,
    }));
    return Response.json({ items });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const input = await readJson(request, cartItemSchema);
    const { supabase, user, guestToken } = await getContext();
    const result = user
      ? await supabase.rpc("customer_cart_add_item", {
          p_variant_id: input.variantId,
          p_quantity: input.quantity,
        })
      : await supabase.rpc("guest_cart_add_item", {
          p_guest_token: guestToken,
          p_variant_id: input.variantId,
          p_quantity: input.quantity,
        });

    if (result.error) throw new ApiError("The item could not be added. Check its availability and try again.", 409);
    return Response.json({ message: "Item added to cart." }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const input = await readJson(request, cartQuantitySchema);
    const { supabase, guestToken } = await getContext();
    const { error } = await supabase.rpc("set_cart_item_quantity", {
      p_variant_id: input.variantId,
      p_quantity: input.quantity,
      p_guest_token: guestToken,
    });
    if (error) throw new ApiError("The cart quantity could not be updated. Check item availability.", 409);
    return Response.json({ message: "Cart updated." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE() {
  try {
    const { supabase, guestToken } = await getContext();
    const { error } = await supabase.rpc("clear_cart", { p_guest_token: guestToken });
    if (error) throw error;
    return Response.json({ message: "Cart cleared." });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
