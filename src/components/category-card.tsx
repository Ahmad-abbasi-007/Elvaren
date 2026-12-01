"use client";

import Image from "next/image";
import Link from "next/link";
import { useStorefront } from "@/components/storefront-provider";
import type { Audience } from "@/data/products";

type CategoryCardProps = {
  id: string;
  audience: Audience;
  title: string;
  image: string;
  href: string;
};

export function CategoryCard({
  id,
  audience,
  title,
  image,
  href,
}: CategoryCardProps) {
  const { setAudienceFilter } = useStorefront();

  return (
    <Link
      className="category-card"
      href={href}
      id={id}
      onClick={() => setAudienceFilter(audience)}
    >
      <Image
        alt={`ELVAREN ${title} collection poster`}
        className="category-card__image"
        fill
        sizes={id === "kids" ? "100vw" : "50vw"}
        src={image}
      />
    </Link>
  );
}
