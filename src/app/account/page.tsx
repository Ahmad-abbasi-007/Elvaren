import { AccountCenter } from "@/components/account-center";
import { StorefrontShell } from "@/components/storefront-shell";

export default function AccountRoute() {
  return <StorefrontShell><AccountCenter mode="home" /></StorefrontShell>;
}
