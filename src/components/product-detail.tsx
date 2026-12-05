"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, Heart, Minus, Plus, Truck, X } from "lucide-react";
import { ProductCard } from "@/components/product-card";
import { useStorefront } from "@/components/storefront-provider";
import {
  getProductColours,
  getProductSizes,
  type Product,
} from "@/data/products";
import { formatPrice } from "@/lib/format-price";
import { fetchCatalog } from "@/lib/catalog";

const colourSwatches: Record<string, string> = {
  Black: "#191817",
  Blush: "#d7a4a0",
  Blue: "#627d9b",
  Champagne: "#c5a873",
  Coral: "#d78068",
  Emerald: "#2c6858",
  Gold: "#b79b56",
  Ivory: "#eee9dc",
  Lilac: "#b6a5ca",
  Midnight: "#252d3b",
  Navy: "#263c59",
  Olive: "#777b51",
  Rose: "#b87883",
  Sage: "#9daa8d",
  Sand: "#c4b39b",
  Stone: "#a7a196",
  Teal: "#37847e",
  White: "#fffefa",
  Wine: "#743a4a",
};

export function ProductDetail({ product }: { product: Product }) {
  const { addToBag, toggleWishlist, wishlist } = useStorefront();
  const initialVariant = product.variants.find((variant) => variant.stock > 0);
  const [selectedSize, setSelectedSize] = useState(initialVariant?.size ?? "");
  const [selectedColour, setSelectedColour] = useState(initialVariant?.colour ?? "");
  const [quantity, setQuantity] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [relatedError, setRelatedError] = useState("");
  const isWishlisted = wishlist.includes(product.id);
  const sizes = getProductSizes(product);
  const colours = getProductColours(product);
  const selectedVariant = product.variants.find(
    (variant) =>
      variant.size === selectedSize &&
      variant.colour === selectedColour &&
      variant.stock > 0,
  );
  const image = product.images[activeImage] ?? product.images[0];

  useEffect(() => {
    let active = true;
    fetchCatalog(product.audience)
      .then((items) => {
        if (active) {
          setRelatedProducts(items.filter((item) => item.id !== product.id).slice(0, 4));
          setRelatedError("");
        }
      })
      .catch(() => {
        if (active) {
          setRelatedProducts([]);
          setRelatedError("Related pieces could not be loaded.");
        }
      });
    return () => {
      active = false;
    };
  }, [product.audience, product.id]);

  useEffect(() => {
    if (!isZoomed) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsZoomed(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isZoomed]);

  const selectSize = (size: string) => {
    const variant = product.variants.find(
      (item) => item.size === size && item.colour === selectedColour && item.stock > 0,
    );
    if (!variant) return;
    setSelectedSize(variant.size);
    setQuantity(1);
  };

  const selectColour = (colour: string) => {
    const sameSizeVariant = product.variants.find(
      (item) => item.colour === colour && item.size === selectedSize && item.stock > 0,
    );
    const firstAvailableVariant = product.variants.find(
      (item) => item.colour === colour && item.stock > 0,
    );
    if (!sameSizeVariant && !firstAvailableVariant) return;
    setSelectedColour(colour);
    setSelectedSize((sameSizeVariant ?? firstAvailableVariant)?.size ?? "");
    setQuantity(1);
  };

  const discount = product.compareAtPrice
    ? Math.round((1 - product.price / product.compareAtPrice) * 100)
    : 0;

  return (
    <>
      <main className="product-detail-page">
        <nav aria-label="Breadcrumb" className="breadcrumbs">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href="/shop">Shop</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/${product.audience.toLowerCase()}`}>{product.audience}</Link>
          <span aria-hidden="true">/</span>
          <span>{product.name}</span>
        </nav>

        <div className="product-detail-layout">
          <section aria-label={`${product.name} images`} className="product-gallery">
            <div className="product-gallery__main">
              <button
                aria-label={`Zoom image ${activeImage + 1} of ${product.images.length}`}
                className="product-gallery__zoom-trigger"
                onClick={() => setIsZoomed(true)}
                type="button"
              >
                <Image
                  alt={image.alt}
                  className="product-gallery__image"
                  fill
                  preload
                  sizes="(max-width: 760px) 100vw, 58vw"
                  src={image.src}
                />
                <span>Click to enlarge</span>
              </button>
            </div>
            <div aria-label="Choose product image" className="product-gallery__thumbnails">
              {product.images.map((item, index) => (
                <button
                  aria-label={`Show image ${index + 1}: ${item.alt}`}
                  aria-pressed={activeImage === index}
                  className={activeImage === index ? "product-thumbnail is-active" : "product-thumbnail"}
                  key={item.src}
                  onClick={() => setActiveImage(index)}
                  type="button"
                >
                  <Image alt="" fill sizes="100px" src={item.src} />
                </button>
              ))}
            </div>
          </section>

          <section aria-labelledby="product-title" className="product-detail-copy">
            <nav aria-label="Product category" className="product-detail-kicker">
              <span>{product.collection}</span>
              <span aria-hidden="true">·</span>
              <span>{product.category}</span>
            </nav>
            <h1 id="product-title">{product.name}</h1>
            <div className="product-detail-price">
              <strong>{formatPrice(product.price)}</strong>
              {product.compareAtPrice && (
                <>
                  <del>{formatPrice(product.compareAtPrice)}</del>
                  <span>{discount}% off</span>
                </>
              )}
            </div>
            <p className="product-detail-description">{product.description}</p>

            <fieldset className="product-option">
              <legend>Colour <span>{selectedColour}</span></legend>
              <div className="product-colour-options">
                {colours.map((colour) => {
                  const available = product.variants.some(
                    (variant) => variant.colour === colour && variant.stock > 0,
                  );
                  return (
                    <button
                      aria-label={`${colour}${available ? "" : " - out of stock"}`}
                      aria-pressed={selectedColour === colour}
                      className={selectedColour === colour ? "product-colour is-active" : "product-colour"}
                      disabled={!available}
                      key={colour}
                      onClick={() => selectColour(colour)}
                      style={{ backgroundColor: colourSwatches[colour] ?? "#c4b39b" }}
                      title={colour}
                      type="button"
                    />
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="product-option">
              <legend>Size <span>{selectedSize || "Select a size"}</span></legend>
              <div className="product-size-options">
                {sizes.map((size) => {
                  const available = product.variants.some(
                    (variant) =>
                      variant.size === size &&
                      variant.colour === selectedColour &&
                      variant.stock > 0,
                  );
                  return (
                    <button
                      aria-pressed={selectedSize === size}
                      className={selectedSize === size ? "product-size is-active" : "product-size"}
                      disabled={!available}
                      key={size}
                      onClick={() => selectSize(size)}
                      type="button"
                    >
                      {size}
                    </button>
                  );
                })}
              </div>
              <span className="product-size-note">Select an available size in your chosen colour.</span>
            </fieldset>

            <p aria-live="polite" className={selectedVariant ? "product-stock is-available" : "product-stock"}>
              {selectedVariant
                ? selectedVariant.stockExact === false
                  ? "In stock · availability confirmed when added to your bag"
                  : selectedVariant.stock <= 3
                  ? `Only ${selectedVariant.stock} left in this size`
                  : "In stock · ready to wear"
                : "This colour and size combination is unavailable"}
            </p>

            <div className="product-purchase-row">
              <div aria-label="Quantity" className="product-quantity">
                <button
                  aria-label="Decrease quantity"
                  disabled={quantity <= 1}
                  onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                  type="button"
                >
                  <Minus size={14} />
                </button>
                <span aria-live="polite">{quantity}</span>
                <button
                  aria-label="Increase quantity"
                  disabled={!selectedVariant || quantity >= Math.min(selectedVariant.stock, 99)}
                  onClick={() => setQuantity((current) => current + 1)}
                  type="button"
                >
                  <Plus size={14} />
                </button>
              </div>
              <button
                className="button button--dark product-add-button"
                disabled={!selectedVariant}
                onClick={() => {
                  if (selectedVariant) addToBag(product, selectedVariant, quantity);
                }}
                type="button"
              >
                Add to bag <ArrowRight size={15} />
              </button>
              <button
                aria-label={`${isWishlisted ? "Remove from" : "Add to"} wishlist`}
                aria-pressed={isWishlisted}
                className={`product-detail-wishlist${isWishlisted ? " is-active" : ""}`}
                onClick={() => toggleWishlist(product.id)}
                type="button"
              >
                <Heart fill={isWishlisted ? "currentColor" : "none"} size={19} />
              </button>
            </div>

            <div className="product-delivery-note">
              <Truck aria-hidden="true" size={18} strokeWidth={1.5} />
              <div>
                <strong>Delivery across Pakistan</strong>
                <span>Shipping and payment options are confirmed securely at checkout.</span>
              </div>
            </div>
            <div className="product-detail-assurance">
              <span>Thoughtful design</span>
              <span>Comfort-led fit</span>
              <span>Made for your moments</span>
            </div>
          </section>
        </div>

        {relatedError && <p className="catalog-inline-error" role="status">{relatedError}</p>}
        {relatedProducts.length > 0 && (
          <section aria-labelledby="related-products-title" className="related-products">
            <div className="related-products__heading">
              <span className="eyebrow">CONTINUE EXPLORING</span>
              <h2 id="related-products-title">You may also like</h2>
            </div>
            <div className="product-grid">
              {relatedProducts.map((item) => <ProductCard key={item.id} product={item} />)}
            </div>
          </section>
        )}
      </main>

      {isZoomed && (
        <div
          aria-label="Product image enlarged"
          aria-modal="true"
          className="product-zoom"
          onClick={() => setIsZoomed(false)}
          role="dialog"
        >
          <button
            aria-label="Close enlarged image"
            className="product-zoom__close"
            onClick={() => setIsZoomed(false)}
            type="button"
          >
            <X size={22} />
          </button>
          <div className="product-zoom__image" onClick={(event) => event.stopPropagation()}>
            <Image alt={image.alt} fill sizes="95vw" src={image.src} />
          </div>
        </div>
      )}
    </>
  );
}
