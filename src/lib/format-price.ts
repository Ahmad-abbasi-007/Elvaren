import { storeConfig } from "@/data/store-config";

const formatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: storeConfig.currency,
  maximumFractionDigits: 0,
});

export function formatPrice(price: number) {
  return formatter.format(price);
}
