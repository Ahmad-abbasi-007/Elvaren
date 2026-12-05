import { AccountCenter } from "@/components/account-center";
import { StorefrontShell } from "@/components/storefront-shell";

export default function AccountAddressesRoute() {
  return <StorefrontShell><AccountCenter mode="addresses" /></StorefrontShell>;
}
