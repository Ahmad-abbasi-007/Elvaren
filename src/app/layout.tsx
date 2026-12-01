import type { Metadata } from "next";
import { StorefrontProvider } from "@/components/storefront-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: "ELVAREN — Tailored for Every Occasion",
  description:
    "Modern tailoring and considered occasionwear for men, women and the little ones. Discover the ELVAREN collection.",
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
