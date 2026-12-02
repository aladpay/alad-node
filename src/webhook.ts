import type { WebhookEvent } from "./types.js";

/**
 * Parse a webhook request body into a WebhookEvent.
 *
 * Alad does not yet sign webhooks. Treat the payload as a notification and
 * confirm the authoritative status with `client.getCheckout` before fulfilling.
 */
export function parseWebhook(body: string | Buffer | Record<string, unknown>): WebhookEvent {
  if (typeof body === "string") return JSON.parse(body) as WebhookEvent;
  if (Buffer.isBuffer(body)) return JSON.parse(body.toString("utf8")) as WebhookEvent;
  return body as unknown as WebhookEvent;
}

/** Whether an event represents a completed payment. */
export function isPaid(event: WebhookEvent): boolean {
  return event.status === "paid" || event.status === "completed";
}
