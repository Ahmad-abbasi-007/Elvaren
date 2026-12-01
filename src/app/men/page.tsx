import type { Metadata } from "next";
import { CollectionPage } from "@/components/collection-page";
import { StorefrontShell } from "@/components/storefront-shell";

export const metadata: Metadata = {
  title: "Men's Collection | ELVAREN",
  description: "Discover modern shalwar kameez and considered menswear from ELVAREN.",
};

export default function MenPage() {
  return <StorefrontShell><CollectionPage audience="Men" /></StorefrontShell>;
}
