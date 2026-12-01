import type { createSupabaseServerClient } from "@/lib/supabase/server";

type SupabaseServerClient = Awaited<ReturnType<typeof createSupabaseServerClient>>;
type ProductImage = { storage_path: string; [key: string]: unknown };

const publicBuckets = new Set(["product-images", "product-galleries"]);

export function withPublicImageUrl<T extends ProductImage>(supabase: SupabaseServerClient, image: T) {
  const [bucket, ...pathParts] = image.storage_path.split("/");
  if (!publicBuckets.has(bucket) || pathParts.length === 0) {
    throw new Error("Product image storage path is invalid.");
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(pathParts.join("/"));
  return { ...image, url: data.publicUrl };
}
