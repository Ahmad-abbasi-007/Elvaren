import type { Metadata } from "next";
import { StorefrontProvider } from "@/components/storefront-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "ELVAREN — Unstitched Suits for Every Occasion",
  description:
    "Discover quality unstitched suits and occasionwear for men, women and children at ELVAREN.",
  applicationName: "ELVAREN",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <StorefrontProvider>{children}</StorefrontProvider>
      </body>
    </html>
  );
}
