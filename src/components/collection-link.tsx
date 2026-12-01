"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useStorefront } from "@/components/storefront-provider";

type CollectionLinkProps = {
  children: ReactNode;
  className: string;
  href: string;
};

export function CollectionLink({ children, className, href }: CollectionLinkProps) {
  const { setAudienceFilter } = useStorefront();

  return (
    <Link className={className} href={href} onClick={() => setAudienceFilter("All")}>
      {children}
    </Link>
  );
}
