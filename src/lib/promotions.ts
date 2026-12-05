import type { SupabaseClient } from "@supabase/supabase-js";

export type ActivePromotion = {
  title: string;
  discount_percent: number;
  ends_at: string;
};

export async function getActivePromotion(supabase: SupabaseClient): Promise<ActivePromotion | null> {
  const { data, error } = await supabase.rpc("get_public_promotion");
  if (error?.code === "PGRST202") {
    return null;
  }
  if (error) throw error;
  return data?.[0] ?? null;
}

export function applyPromotionToPrice(pricePaisa: number, discountPercent: number) {
  return Math.round((pricePaisa * (100 - discountPercent)) / 100);
}
