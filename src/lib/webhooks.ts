import crypto from "node:crypto";
import { prisma } from "./prisma";

export async function dispatchWorkspaceWebhookEvent(
  workspaceId: string,
  eventType: string,
  data: Record<string, unknown>,
): Promise<void> {
  const endpoints = await prisma.webhookEndpoint.findMany({
    where: { workspaceId, isActive: true },
  });

  const payloadObj = {
    event: eventType,
    workspaceId,
    timestamp: new Date().toISOString(),
    data,
  };
  const payload = JSON.stringify(payloadObj);

  await Promise.all(
    endpoints.map(async (endpoint) => {
      let subscribed: string[] = [];
      try {
        subscribed = JSON.parse(endpoint.events) as string[];
      } catch {
        subscribed = [];
      }
      if (subscribed.length > 0 && !subscribed.includes(eventType) && !subscribed.includes("*")) {
        return;
      }

      const signature = crypto
        .createHmac("sha256", endpoint.secret)
        .update(payload)
        .digest("hex");

      let statusCode: number | null = null;
      let responseBody: string | null = null;
      let success = false;

      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(endpoint.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-ReachFlow-Event": eventType,
            "X-ReachFlow-Signature": signature,
          },
          body: payload,
          signal: controller.signal,
        });
        clearTimeout(timer);
        statusCode = res.status;
        responseBody = (await res.text()).slice(0, 500);
        success = res.ok;
      } catch (error) {
        responseBody = error instanceof Error ? error.message : "Delivery failed";
        success = false;
      }

      await prisma.webhookDelivery.create({
        data: {
          webhookId: endpoint.id,
          eventType,
          payload,
          statusCode,
          responseBody,
          success,
        },
      });
    }),
  );

  // Also forward interested/replied events to enabled Slack integration if configured
  if (eventType === "lead.interested" || eventType === "lead.replied") {
    const slack = await prisma.integrationConfig.findFirst({
      where: { workspaceId, provider: "SLACK", isEnabled: true },
    });
    if (slack) {
      try {
        const cfg = JSON.parse(slack.configJson) as { webhookUrl?: string };
        if (cfg.webhookUrl) {
          await fetch(cfg.webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: `[ReachFlow] *${eventType}*: ${JSON.stringify(data)}`,
            }),
          }).catch(() => undefined);
        }
      } catch {
        // Ignore malformed Slack config
      }
    }
  }
}
