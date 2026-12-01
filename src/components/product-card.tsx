"use client";

import Image from "next/image";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Heart, Plus } from "lucide-react";
import { useStorefront } from "@/components/storefront-provider";
import {
  getAvailableVariants,
  getProductImage,
  getProductSizes,
  type Product,
} from "@/data/products";
import { formatPrice } from "@/lib/format-price";

export function ProductCard({ product }: { product: Product }) {
  const { addToBag, toggleWishlist, wishlist } = useStorefront();
  const shouldReduceMotion = useReducedMotion();
  const isWishlisted = wishlist.includes(product.id);
  const firstVariant = getAvailableVariants(product)[0];
  const sizes = getProductSizes(product);
  const coverImage = getProductImage(product);

  return (
    <motion.article
      className="product-card"
      initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="product-card__visual">
        <Link
          aria-label={`View ${product.name}`}
          className="product-card__image-link"
          href={`/products/${product.slug}`}
        >
          <Image
            alt={coverImage.alt}
            className="product-card__image"
            fill
            sizes="(max-width: 620px) 50vw, (max-width: 1000px) 33vw, 25vw"
            src={coverImage.src}
          />
        </Link>
        {product.badge && <span className="product-badge">{product.badge}</span>}
        <button
          aria-label={`${isWishlisted ? "Remove from" : "Add to"} wishlist: ${product.name}`}
          aria-pressed={isWishlisted}
          className={`product-wishlist${isWishlisted ? " product-wishlist--active" : ""}`}
          onClick={() => toggleWishlist(product.id)}
          type="button"
        >
          <Heart fill={isWishlisted ? "currentColor" : "none"} size={18} strokeWidth={1.5} />
        </button>
        <button
          className="quick-add"
          disabled={!firstVariant}
          onClick={() => {
            if (firstVariant) addToBag(product, firstVariant);
          }}
          type="button"
        >
          <Plus size={16} strokeWidth={1.5} />
          <span>{firstVariant ? `Quick add · ${firstVariant.size} · ${firstVariant.colour}` : "Out of stock"}</span>
        </button>
      </div>
      <div className="product-card__info">
        <div className="product-card__meta">
          <span>{product.audience} · {product.collection}</span>
          <span className="product-card__sizes">{sizes.join("  ")}</span>
        </div>
        <h3><Link href={`/products/${product.slug}`}>{product.name}</Link></h3>
        <div className="product-card__prices">
          <span>{formatPrice(product.price)}</span>
          {product.compareAtPrice && (
            <del>{formatPrice(product.compareAtPrice)}</del>
          )}
        </div>
      </div>
    </motion.article>
  );
}
