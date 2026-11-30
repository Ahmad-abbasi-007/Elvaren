"use client";

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { useStorefront } from "@/components/storefront-provider";
import type { Audience } from "@/data/products";

type CategoryCardProps = {
  id: string;
  audience: Audience;
  title: string;
  subtitle: string;
  image: string;
  href: string;
  imagePosition?: string;
};

export function CategoryCard({
  id,
  audience,
  title,
  subtitle,
  image,
  href,
  imagePosition = "center",
}: CategoryCardProps) {
  const { setAudienceFilter } = useStorefront();

  return (
    <a
      className="category-card"
      href={href}
      id={id}
      onClick={() => setAudienceFilter(audience)}
    >
      <Image
        alt={`${title} collection`}
        className="category-card__image"
        fill
        sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 33vw"
        src={image}
        style={{ objectPosition: imagePosition }}
      />
      <span className="category-card__shade" />
      <span className="category-card__copy">
        <span className="eyebrow">{subtitle}</span>
        <span className="category-card__title">{title}</span>
      </span>
      <span aria-hidden="true" className="category-card__arrow">
        <ArrowUpRight size={18} strokeWidth={1.4} />
      </span>
    </a>
  );
}
