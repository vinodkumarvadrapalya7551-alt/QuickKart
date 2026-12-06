import { ApiError } from "@/lib/api-error";

type ProviderConfig = {
  endpoint: URL;
  token: string;
};

export function getNotificationProviderConfig(): ProviderConfig {
  const endpointValue = process.env.NOTIFICATION_PROVIDER_URL;
  const token = process.env.NOTIFICATION_PROVIDER_TOKEN;
  if (!endpointValue || !token) {
    throw new ApiError(503, "NOTIFICATION_PROVIDER_UNCONFIGURED", "Notification delivery is not configured");
  }

  let endpoint: URL;
  try {
    endpoint = new URL(endpointValue);
  } catch {
    throw new ApiError(503, "NOTIFICATION_PROVIDER_INVALID", "Notification provider configuration is invalid");
  }
  if (
    (endpoint.protocol !== "https:" && process.env.NODE_ENV === "production") ||
    (endpoint.protocol !== "https:" && endpoint.protocol !== "http:")
  ) {
    throw new ApiError(503, "NOTIFICATION_PROVIDER_INVALID", "Notification provider must use a secure endpoint");
  }
  return { endpoint, token };
}

export async function sendOrderConfirmation(phone: string, publicOrderId: string): Promise<string | null> {
  const { endpoint, token } = getNotificationProviderConfig();
  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        channel: "sms",
        recipient: phone,
        template: "quickkart_order_confirmed",
        data: { orderId: publicOrderId },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8_000),
    });
  } catch {
    throw new Error("Notification provider request failed");
  }
  if (!response.ok) throw new Error(`Notification provider returned HTTP ${response.status}`);
  return response.headers.get("x-provider-message-id");
}
