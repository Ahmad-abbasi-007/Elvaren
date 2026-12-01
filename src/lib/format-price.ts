import { storeConfig } from "@/data/store-config";

const formatter = new Intl.NumberFormat("en-PK", {
  style: "decimal",
  useGrouping: true,
  maximumFractionDigits: 0,
});
const paisaFormatter = new Intl.NumberFormat("en-PK", {
  style: "decimal",
  useGrouping: true,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPrice(price: number) {
  return `${storeConfig.currencySymbol} ${formatter.format(price)}`;
}

export function formatPaisa(amountPaisa: number) {
  if (!Number.isSafeInteger(amountPaisa) || amountPaisa < 0) {
    throw new RangeError("PKR amounts must be a non-negative integer number of paisa.");
  }
  return `${storeConfig.currencySymbol} ${paisaFormatter.format(amountPaisa / 100)}`;
}
