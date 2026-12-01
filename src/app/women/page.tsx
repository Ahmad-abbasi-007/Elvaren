import type { Metadata } from "next";
import { CollectionPage } from "@/components/collection-page";
import { StorefrontShell } from "@/components/storefront-shell";

export const metadata: Metadata = {
  title: "Women's Collection | ELVAREN",
  description: "Explore modern Pakistani formal and everyday suits for women.",
};

export default function WomenPage() {
  return <StorefrontShell><CollectionPage audience="Women" /></StorefrontShell>;
}
