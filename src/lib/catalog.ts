import type { Product } from "@/data/products";

type ApiProduct = {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_paisa: number;
  compare_at_price_paisa?: number | null;
  categories?: { audience: string; name: string } | null;
  product_variants?: Array<{
    id: string;
    sku: string;
    size: string;
    colour: string;
    in_stock: boolean;
    available_quantity?: number | null;
  }>;
  product_images?: Array<{ url?: string; alt_text: string }>;
};

export function mapApiProduct(product: ApiProduct): Product {
  const audience = product.categories?.audience;
  const categoryName = product.categories?.name;
  const category = categoryName || "Occasionwear";

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    audience: audience === "women" ? "Women" : audience === "kids" ? "Kids" : "Men",
    category,
    collection: "Everyday",
    price: product.price_paisa / 100,
    compareAtPrice: product.compare_at_price_paisa ? product.compare_at_price_paisa / 100 : undefined,
    description: product.description,
    images: (product.product_images ?? [])
      .map((image) => ({ src: image.url ?? "", alt: image.alt_text || product.name }))
      .filter((image) => Boolean(image.src)).length
      ? (product.product_images ?? [])
          .map((image) => ({ src: image.url ?? "", alt: image.alt_text || product.name }))
          .filter((image) => Boolean(image.src))
      : [{ src: "/elvaren-logo.png", alt: product.name }],
    variants: (product.product_variants ?? []).map((variant) => {
      const availableQuantity = variant.available_quantity;
      const stockExact =
        typeof availableQuantity === "number" && Number.isSafeInteger(availableQuantity);
      const stock =
        typeof availableQuantity === "number" && Number.isSafeInteger(availableQuantity)
          ? Math.max(0, Math.min(99, availableQuantity))
          : variant.in_stock
            ? 1
            : 0;
      return {
        id: variant.id,
        sku: variant.sku,
        size: variant.size,
        colour: variant.colour,
        stock,
        stockExact,
      };
    }),
    badge: "Just arrived",
  };
}

export async function fetchCatalog(audience?: string) {
  const query = audience && audience !== "All" ? `?audience=${audience.toLowerCase()}` : "";
  const response = await fetch(`/api/products${query}`, { cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error ?? "The collection could not be loaded.");
  if (!Array.isArray(result.products)) throw new Error("The collection response is invalid.");
  return (result.products as ApiProduct[]).map(mapApiProduct);
}
