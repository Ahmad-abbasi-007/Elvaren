"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { Heart, Plus } from "lucide-react";
import { useStorefront } from "@/components/storefront-provider";
import type { Product } from "@/data/products";
import { formatPrice } from "@/lib/format-price";

export function ProductCard({ product }: { product: Product }) {
  const { addToBag, toggleWishlist, wishlist } = useStorefront();
  const shouldReduceMotion = useReducedMotion();
  const isWishlisted = wishlist.includes(product.id);

  return (
    <motion.article
      className="product-card"
      initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
      whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="product-card__visual">
        <Image
          alt={product.name}
          className="product-card__image"
          fill
          sizes="(max-width: 620px) 50vw, (max-width: 1000px) 33vw, 25vw"
          src={product.image}
        />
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
          onClick={() => addToBag(product, product.sizes[0])}
          type="button"
        >
          <Plus size={16} strokeWidth={1.5} />
          <span>Quick add · {product.sizes[0]}</span>
        </button>
      </div>
      <div className="product-card__info">
        <div className="product-card__meta">
          <span>{product.audience} · {product.category}</span>
          <span className="product-card__sizes">{product.sizes.join("  ")}</span>
        </div>
        <h3>{product.name}</h3>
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
