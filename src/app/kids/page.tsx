import type { Metadata } from "next";
import { CollectionPage } from "@/components/collection-page";
import { StorefrontShell } from "@/components/storefront-shell";

export const metadata: Metadata = {
  title: "Kids' Collection | ELVAREN",
  description: "Comfortable, occasion-ready Pakistani clothing for boys and girls.",
};

export default function KidsPage() {
  return <StorefrontShell><CollectionPage audience="Kids" /></StorefrontShell>;
}
