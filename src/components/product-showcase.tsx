"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import { CollectionLink } from "@/components/collection-link";
import { ProductCard } from "@/components/product-card";
import { SectionHeading } from "@/components/section-heading";
import { useStorefront } from "@/components/storefront-provider";
import { type AudienceFilter, type Product } from "@/data/products";
import { fetchCatalog } from "@/lib/catalog";

const filters: { label: string; value: AudienceFilter }[] = [
  { label: "All", value: "All" },
  { label: "Men", value: "Men" },
  { label: "Women", value: "Women" },
  { label: "Kids", value: "Kids" },
];

const initialProductCount = 12;

export function ProductShowcase() {
  const { audienceFilter, setAudienceFilter } = useStorefront();
  const [expanded, setExpanded] = useState(false);
  const [catalogue, setCatalogue] = useState<Product[]>([]);
  const [catalogueLoading, setCatalogueLoading] = useState(true);
  const [catalogueError, setCatalogueError] = useState("");

  useEffect(() => {
    let active = true;
    fetchCatalog()
      .then((liveProducts) => {
        if (active) {
          setCatalogue(liveProducts.length ? liveProducts : []);
          setCatalogueError("");
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setCatalogue([]);
          setCatalogueError(error instanceof Error ? error.message : "The live collection could not be loaded.");
        }
      })
      .finally(() => {
        if (active) setCatalogueLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(
    () =>
      audienceFilter === "All"
        ? catalogue
        : catalogue.filter((product) => product.audience === audienceFilter),
    [audienceFilter, catalogue],
  );
  const visibleProducts =
    audienceFilter === "All" && !expanded
      ? filteredProducts.slice(0, initialProductCount)
      : filteredProducts;

  return (
    <section
      aria-labelledby="arrivals-title"
      className="arrivals-section section-pad"
      id="new-arrivals"
    >
      <div className="arrivals-heading">
        <SectionHeading
          description="New expressions in considered tailoring. Discover the pieces we can’t wait to wear."
          eyebrow="JUST ARRIVED"
          titleId="arrivals-title"
          title="The latest, with intention."
        />
        <CollectionLink className="text-link arrivals-heading__link" href="/shop">
          Shop the edit <ArrowRight size={15} strokeWidth={1.4} />
        </CollectionLink>
      </div>
      {catalogueError && <p className="catalog-inline-error" role="alert">{catalogueError}</p>}
      <div aria-label="Filter products by audience" className="product-filter-tabs" role="group">
        {filters.map((filter) => (
          <button
            aria-pressed={audienceFilter === filter.value}
            className={`product-filter-tab${audienceFilter === filter.value ? " product-filter-tab--active" : ""}`}
            key={filter.value}
            onClick={() => {
              setAudienceFilter(filter.value);
              setExpanded(false);
            }}
            type="button"
          >
            {filter.label}
          </button>
        ))}
      </div>
      <div className="product-grid">
        {catalogueLoading && <p className="catalog-inline-state" role="status">Loading the latest pieces…</p>}
        {visibleProducts.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
        {!catalogueLoading && !catalogueError && !catalogue.length && (
          <p className="admin-empty">No published pieces yet. Please check back soon.</p>
        )}
        {!catalogueLoading && catalogueError && (
          <p className="catalog-inline-error" role="status">Published pieces are temporarily unavailable.</p>
        )}
      </div>
      {audienceFilter === "All" && filteredProducts.length > initialProductCount && (
        <div className="product-grid-expand">
          <button
            aria-expanded={expanded}
            className="product-grid-expand__button"
            onClick={() => setExpanded((current) => !current)}
            type="button"
          >
            {expanded ? "Show fewer pieces" : "Expand the edit"}
            {expanded ? <ArrowUp size={14} /> : <ArrowDown size={14} />}
          </button>
        </div>
      )}
      <div className="arrivals-bottom">
        <span>
          THE ELVAREN EDIT · SHOWING {visibleProducts.length} OF {filteredProducts.length}
        </span>
        <CollectionLink className="text-link" href="/shop">
          Browse all collections <ArrowRight size={15} strokeWidth={1.4} />
        </CollectionLink>
      </div>
    </section>
  );
}
