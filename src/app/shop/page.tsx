import type { Metadata } from "next";
import { CollectionPage } from "@/components/collection-page";
import { StorefrontShell } from "@/components/storefront-shell";

export const metadata: Metadata = {
  title: "Shop the Collection | ELVAREN",
  description: "Explore considered Pakistani clothing for men, women and kids.",
};

export default function ShopPage() {
  return <StorefrontShell><CollectionPage audience="All" /></StorefrontShell>;
}
