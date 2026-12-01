import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/product-detail";
import { StorefrontShell } from "@/components/storefront-shell";
import { getProductBySlug, products } from "@/data/products";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return products.map((product) => ({ slug: product.slug }));
}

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
  const product = getProductBySlug(slug);
  if (!product) notFound();
  return <StorefrontShell><ProductDetail product={product} /></StorefrontShell>;
}
