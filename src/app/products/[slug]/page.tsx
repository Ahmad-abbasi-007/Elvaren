import type { Metadata } from "next";
import { LiveProductPage } from "@/components/live-product-page";
import { StorefrontShell } from "@/components/storefront-shell";
import { getProductBySlug } from "@/data/products";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) {
    return { title: "Product not found | ELVAREN" };
  }
  return {
    title: `${product.name} | ELVAREN`,
    description: product.description,
    openGraph: {
      title: `${product.name} | ELVAREN`,
      description: product.description,
      images: [product.images[0].src],
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  return <StorefrontShell><LiveProductPage slug={slug} /></StorefrontShell>;
}
