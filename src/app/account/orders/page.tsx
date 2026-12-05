import { AccountCenter } from "@/components/account-center";
import { StorefrontShell } from "@/components/storefront-shell";

export default function AccountOrdersRoute() {
  return <StorefrontShell><AccountCenter mode="orders" /></StorefrontShell>;
}
