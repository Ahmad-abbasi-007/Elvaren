import { OrderSuccessPage } from "@/components/order-success-page";
import { StorefrontShell } from "@/components/storefront-shell";

type AccountOrderRouteProps = { params: Promise<{ id: string }> };

export default async function AccountOrderRoute({ params }: AccountOrderRouteProps) {
  const { id } = await params;
  return <StorefrontShell><OrderSuccessPage orderId={id} /></StorefrontShell>;
}
