import { apiErrorResponse } from "@/lib/api";
import { isGatewayProvider, paymentProviders } from "@/lib/payments/providers";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

type RouteParams = { params: Promise<{ provider: string }> };

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const { provider } = await params;
    if (!isGatewayProvider(provider)) {
      return Response.json({ error: "Unsupported payment webhook provider." }, { status: 404 });
    }

    const adapter = paymentProviders[provider];
    if (!adapter.isConfigured()) {
      return Response.json(
        { error: `${provider} webhook verification is not configured; no payment state was changed.` },
        { status: 503 },
      );
    }

    const event = await adapter.verifyWebhook(request);
    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.rpc("record_gateway_payment_event", {
      p_payment_id: event.paymentId,
      p_provider: provider,
      p_provider_event_id: event.providerEventId,
      p_status: event.status,
      p_event_type: event.eventType,
      p_event_payload: event.payload,
    });
    if (error) throw error;

    return Response.json({ received: true });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
