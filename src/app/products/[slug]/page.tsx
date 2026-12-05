import type { Metadata } from "next";
import { LiveProductPage } from "@/components/live-product-page";
import { StorefrontShell } from "@/components/storefront-shell";
import { withPublicImageUrl } from "@/lib/product-media";
import { createSupabaseServerClient } from "@/lib/supabase/server";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("products")
      .select("name, description, product_images(storage_path, alt_text, sort_order, is_primary)")
      .eq("slug", slug)
      .eq("status", "active")
      .maybeSingle();
    if (error) throw error;
    if (!data) return { title: "ELVAREN | Considered Pakistani fashion" };
    const image = [...(data.product_images ?? [])].sort(
      (left, right) => Number(right.is_primary) - Number(left.is_primary) || left.sort_order - right.sort_order,
    )[0];
    const imageUrl = image ? withPublicImageUrl(supabase, image).url : undefined;
    return {
      title: `${data.name} | ELVAREN`,
      description: data.description,
      openGraph: {
        title: `${data.name} | ELVAREN`,
        description: data.description,
        ...(imageUrl ? { images: [imageUrl] } : {}),
      },
    };
  } catch (error) {
    console.error("[products] Failed to load product metadata", error);
    return { title: "ELVAREN | Considered Pakistani fashion" };
  }
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  return <StorefrontShell><LiveProductPage key={slug} slug={slug} /></StorefrontShell>;
}
