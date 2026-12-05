"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { ProductCard } from "@/components/product-card";
import {
  type AudienceFilter,
  type Product,
  type ProductCategory,
  type ProductCollection,
} from "@/data/products";
import { fetchCatalog } from "@/lib/catalog";

type SortOrder = "featured" | "price-low" | "price-high" | "name";

const audiences: { label: string; href: string; value: AudienceFilter }[] = [
  { label: "All pieces", href: "/shop", value: "All" },
  { label: "Men", href: "/men", value: "Men" },
  { label: "Women", href: "/women", value: "Women" },
  { label: "Kids", href: "/kids", value: "Kids" },
];

const audienceCopy: Record<AudienceFilter, { title: string; eyebrow: string; description: string }> = {
  All: {
    title: "The complete collection",
    eyebrow: "THE ELVAREN WARDROBE",
    description: "Considered clothing for every generation, occasion and chapter.",
  },
  Men: {
    title: "Modern menswear",
    eyebrow: "THE MEN'S EDIT",
    description: "Shalwar kameez and occasionwear, shaped with a modern point of view.",
  },
  Women: {
    title: "Made for her moments",
    eyebrow: "THE WOMEN'S EDIT",
    description: "Pakistani formal and everyday suits with considered details and graceful ease.",
  },
  Kids: {
    title: "Little ones, lasting memories",
    eyebrow: "THE KIDS' EDIT",
    description: "Comfortable, occasion-ready pieces for the smallest members of the family.",
  },
};

function uniqueValues<T extends string>(items: Product[], pick: (product: Product) => T) {
  return [...new Set(items.map(pick))];
}

export function CollectionPage({ audience }: { audience: AudienceFilter }) {
  const [catalogueProducts, setCatalogueProducts] = useState<Product[]>([]);
  const [loadedAudience, setLoadedAudience] = useState<AudienceFilter | null>(null);
  const [catalogueError, setCatalogueError] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ProductCategory | "">("");
  const [collection, setCollection] = useState<ProductCollection | "">("");
  const [size, setSize] = useState("");
  const [colour, setColour] = useState("");
  const [minimumPrice, setMinimumPrice] = useState("");
  const [maximumPrice, setMaximumPrice] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>("featured");

  useEffect(() => {
    let active = true;
    fetchCatalog(audience)
      .then((items) => {
        if (active) {
          setCatalogueProducts(items);
          setCatalogueError("");
          setLoadedAudience(audience);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setCatalogueProducts([]);
          setCatalogueError(error instanceof Error ? error.message : "The live collection could not be loaded.");
          setLoadedAudience(audience);
        }
      });
    return () => {
      active = false;
    };
  }, [audience]);
  const catalogueLoading = loadedAudience !== audience;

  const collectionProducts = useMemo(
    () => catalogueProducts,
    [catalogueProducts],
  );
  const categories = uniqueValues(collectionProducts, (product) => product.category);
  const collections = uniqueValues(collectionProducts, (product) => product.collection);
  const sizes = [...new Set(collectionProducts.flatMap((product) => product.variants.map((variant) => variant.size)))];
  const colours = [...new Set(collectionProducts.flatMap((product) => product.variants.map((variant) => variant.colour)))];

  const filteredProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const minimum = minimumPrice === "" ? 0 : Number(minimumPrice);
    const maximum = maximumPrice === "" ? Number.POSITIVE_INFINITY : Number(maximumPrice);
    const filtered = collectionProducts.filter((product) => {
      const matchesSearch =
        !normalizedQuery ||
        `${product.name} ${product.audience} ${product.category} ${product.collection} ${product.description}`
          .toLowerCase()
          .includes(normalizedQuery);
      const matchesVariant = product.variants.some(
        (variant) =>
          variant.stock > 0 &&
          (!size || variant.size === size) &&
          (!colour || variant.colour === colour),
      );
      return (
        matchesSearch &&
        (!category || product.category === category) &&
        (!collection || product.collection === collection) &&
        product.price >= minimum &&
        product.price <= maximum &&
        (!size && !colour ? true : matchesVariant) &&
        (!inStockOnly || product.variants.some((variant) => variant.stock > 0))
      );
    });

    if (sortOrder === "price-low") return filtered.sort((a, b) => a.price - b.price);
    if (sortOrder === "price-high") return filtered.sort((a, b) => b.price - a.price);
    if (sortOrder === "name") return filtered.sort((a, b) => a.name.localeCompare(b.name));
    return filtered;
  }, [
    collectionProducts,
    query,
    category,
    collection,
    size,
    colour,
    minimumPrice,
    maximumPrice,
    inStockOnly,
    sortOrder,
  ]);

  const resetFilters = () => {
    setQuery("");
    setCategory("");
    setCollection("");
    setSize("");
    setColour("");
    setMinimumPrice("");
    setMaximumPrice("");
    setInStockOnly(false);
    setSortOrder("featured");
  };
  const copy = audienceCopy[audience];

  return (
    <main className="catalog-page">
        <div className="catalog-intro">
          <nav aria-label="Breadcrumb" className="breadcrumbs">
            <Link href="/">Home</Link>
            <span aria-hidden="true">/</span>
            <span>{audience === "All" ? "Shop" : audience}</span>
          </nav>
          <span className="eyebrow">{copy.eyebrow}</span>
          <h1>{copy.title}</h1>
          <p>{copy.description}</p>
        </div>

        <div className="catalog-audience-links" aria-label="Shop by audience">
          {audiences.map((item) => (
            <Link
              aria-current={audience === item.value ? "page" : undefined}
              className={audience === item.value ? "catalog-audience-link is-active" : "catalog-audience-link"}
              href={item.href}
              key={item.value}
            >
              {item.label}
              <ArrowRight aria-hidden="true" size={13} />
            </Link>
          ))}
        </div>

        <div className="catalog-layout">
          <aside aria-label="Filter products" className="catalog-filters">
            <div className="catalog-filter-heading">
              <span className="eyebrow">REFINE THE EDIT</span>
              <button className="text-button" onClick={resetFilters} type="button">Clear all</button>
            </div>

            <label className="catalog-search">
              <Search aria-hidden="true" size={16} />
              <span className="visually-hidden">Search products</span>
              <input
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search the collection"
                type="search"
                value={query}
              />
            </label>

            <label className="catalog-filter">
              <span>Garment</span>
              <select onChange={(event) => setCategory(event.target.value as ProductCategory | "")} value={category}>
                <option value="">All garment types</option>
                {categories.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="catalog-filter">
              <span>Collection</span>
              <select onChange={(event) => setCollection(event.target.value as ProductCollection | "")} value={collection}>
                <option value="">All collections</option>
                {collections.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <fieldset className="catalog-filter catalog-price-filter">
              <legend>Price range · Rs.</legend>
              <label>
                <span className="visually-hidden">Minimum price</span>
                <input
                  min="0"
                  onChange={(event) => setMinimumPrice(event.target.value)}
                  placeholder="Min"
                  type="number"
                  value={minimumPrice}
                />
              </label>
              <span aria-hidden="true">–</span>
              <label>
                <span className="visually-hidden">Maximum price</span>
                <input
                  min="0"
                  onChange={(event) => setMaximumPrice(event.target.value)}
                  placeholder="Max"
                  type="number"
                  value={maximumPrice}
                />
              </label>
            </fieldset>
            <label className="catalog-filter">
              <span>Size</span>
              <select onChange={(event) => setSize(event.target.value)} value={size}>
                <option value="">All sizes</option>
                {sizes.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="catalog-filter">
              <span>Colour</span>
              <select onChange={(event) => setColour(event.target.value)} value={colour}>
                <option value="">All colours</option>
                {colours.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="catalog-stock-filter">
              <input
                checked={inStockOnly}
                onChange={(event) => setInStockOnly(event.target.checked)}
                type="checkbox"
              />
              <span>In-stock pieces only</span>
            </label>
          </aside>

          <section aria-label="Products" className="catalog-results">
            <div className="catalog-results-toolbar">
              <p aria-live="polite">
                {filteredProducts.length} {filteredProducts.length === 1 ? "piece" : "pieces"}
              </p>
              <label className="catalog-sort">
                <span>Sort by</span>
                <select
                  onChange={(event) => setSortOrder(event.target.value as SortOrder)}
                  value={sortOrder}
                >
                  <option value="featured">Featured</option>
                  <option value="price-low">Price: low to high</option>
                  <option value="price-high">Price: high to low</option>
                  <option value="name">Name</option>
                </select>
              </label>
            </div>
            {catalogueError && <p className="catalog-inline-error" role="alert">{catalogueError}</p>}
            {catalogueLoading ? (
              <p className="catalog-inline-state" role="status">Loading the collection…</p>
            ) : catalogueError ? (
              <div className="catalog-empty-state">
                <span className="eyebrow">COLLECTION UNAVAILABLE</span>
                <h2>We couldn’t load the collection.</h2>
                <p>Please try again shortly.</p>
              </div>
            ) : !collectionProducts.length ? (
              <div className="catalog-empty-state">
                <span className="eyebrow">THE NEXT EDIT IS IN THE MAKING</span>
                <h2>New pieces are coming soon.</h2>
                <p>Our next collection will be available here shortly.</p>
              </div>
            ) : filteredProducts.length ? (
              <div className="product-grid">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="catalog-empty-state">
                <span className="eyebrow">NOTHING MATCHED THIS TIME</span>
                <h2>Try a different combination.</h2>
                <p>Adjust your filters or clear them to see the full edit.</p>
                <button className="button button--dark" onClick={resetFilters} type="button">
                  Clear filters <ArrowRight size={15} />
                </button>
              </div>
            )}
          </section>
        </div>
    </main>
  );
}
