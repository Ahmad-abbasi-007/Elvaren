import { StorefrontShell } from "@/components/storefront-shell";
import { OrderSuccessPage } from "@/components/order-success-page";

type OrderSuccessRouteProps = { params: Promise<{ id: string }> };

export default async function OrderSuccessRoute({ params }: OrderSuccessRouteProps) {
  const { id } = await params;
  return <StorefrontShell><OrderSuccessPage orderId={id} /></StorefrontShell>;
}
