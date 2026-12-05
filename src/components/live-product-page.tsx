"use client";

import { useEffect, useState } from "react";
import { ProductDetail } from "@/components/product-detail";
import { products, type Product } from "@/data/products";
import { mapApiProduct } from "@/lib/catalog";

export function LiveProductPage({ slug }: { slug: string }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/products/${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "This piece could not be loaded.");
        if (active) setProduct(mapApiProduct(result.product));
      })
      .catch((cause: unknown) => {
        if (!active) return;
        const previewProduct = products.find((item) => item.slug === slug);
        if (previewProduct) setProduct(previewProduct);
        else setError(cause instanceof Error ? cause.message : "This piece could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) return <p className="catalog-inline-state" role="status">Loading this piece…</p>;
  if (error || !product) {
    return <p className="catalog-inline-error" role="alert">{error || "This piece is unavailable."}</p>;
  }
  return <ProductDetail product={product} />;
}
