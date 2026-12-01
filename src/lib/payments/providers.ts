import { ApiError } from "@/lib/api";

export type GatewayProviderName = "jazzcash" | "easypaisa" | "card";

export type VerifiedPaymentEvent = {
  paymentId: string;
  providerEventId: string;
  status: "pending" | "awaiting_verification" | "paid" | "failed" | "refunded";
  eventType: string;
  payload: Record<string, unknown>;
};

export type HostedCheckoutInput = {
  paymentId: string;
  orderNumber: string;
  amountPaisa: number;
  currency: "PKR";
  returnUrl: string;
  cancelUrl: string;
};

export type HostedCheckoutResult = {
  redirectUrl: string;
  providerReference: string;
};

export interface PaymentProviderAdapter {
  readonly name: GatewayProviderName;
  isConfigured(): boolean;
  createHostedCheckout(input: HostedCheckoutInput): Promise<HostedCheckoutResult>;
  verifyWebhook(request: Request): Promise<VerifiedPaymentEvent>;
}

class SetupRequiredProvider implements PaymentProviderAdapter {
  constructor(readonly name: GatewayProviderName) {}

  isConfigured() {
    return false;
  }

  async createHostedCheckout(): Promise<HostedCheckoutResult> {
    throw new ApiError(`${this.name} checkout is not configured. Add verified merchant credentials and a tested provider adapter first.`, 503);
  }

  async verifyWebhook(): Promise<VerifiedPaymentEvent> {
    throw new ApiError(`${this.name} webhooks are not configured. No payment status was changed.`, 503);
  }
}

export const paymentProviders: Record<GatewayProviderName, PaymentProviderAdapter> = {
  jazzcash: new SetupRequiredProvider("jazzcash"),
  easypaisa: new SetupRequiredProvider("easypaisa"),
  card: new SetupRequiredProvider("card"),
};

export function isGatewayProvider(value: string): value is GatewayProviderName {
  return Object.hasOwn(paymentProviders, value);
}
