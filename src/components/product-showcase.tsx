"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUp } from "lucide-react";
import { CollectionLink } from "@/components/collection-link";
import { ProductCard } from "@/components/product-card";
import { SectionHeading } from "@/components/section-heading";
import { useStorefront } from "@/components/storefront-provider";
import { products, type AudienceFilter } from "@/data/products";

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
  const filteredProducts = useMemo(
    () =>
      audienceFilter === "All"
        ? products
        : products.filter((product) => product.audience === audienceFilter),
    [audienceFilter],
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
        <CollectionLink className="text-link arrivals-heading__link" href="#categories">
          Shop the edit <ArrowRight size={15} strokeWidth={1.4} />
        </CollectionLink>
      </div>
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
        {visibleProducts.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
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
        <CollectionLink className="text-link" href="#categories">
          Browse all collections <ArrowRight size={15} strokeWidth={1.4} />
        </CollectionLink>
      </div>
    </section>
  );
}
