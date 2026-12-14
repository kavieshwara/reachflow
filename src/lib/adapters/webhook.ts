import crypto from "node:crypto";
import { AdapterActionRequest, AdapterActionResult, SenderAdapter } from "./types";

interface WebhookAdapterConfig {
  endpointUrl?: string;
  secret?: string;
  timeoutMs?: number;
}

/**
 * Dispatches outreach actions to a user-owned webhook/automation bridge
 * (e.g. n8n, Make, Zapier, or an authorized custom worker).
 */
export class WebhookAdapter implements SenderAdapter {
  readonly kind = "WEBHOOK";

  private parseConfig(raw: string): WebhookAdapterConfig {
    try {
      return JSON.parse(raw || "{}") as WebhookAdapterConfig;
    } catch {
      return {};
    }
  }

  async execute(request: AdapterActionRequest): Promise<AdapterActionResult> {
    const cfg = this.parseConfig(request.sender.adapterConfig);
    if (!cfg.endpointUrl) {
      return {
        ok: false,
        adapterName: "WebhookAdapter",
        error: "WebhookAdapter requires endpointUrl in sender adapterConfig.",
      };
    }

    const payload = JSON.stringify({
      actionType: request.actionType,
      campaignId: request.campaignId ?? null,
      sender: {
        id: request.sender.id,
        name: request.sender.name,
        linkedinUrl: request.sender.linkedinUrl,
      },
      lead: request.lead,
      body: request.body ?? null,
      timestamp: new Date().toISOString(),
    });

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "X-ReachFlow-Action": request.actionType,
    };

    if (cfg.secret) {
      headers["X-ReachFlow-Signature"] = crypto
        .createHmac("sha256", cfg.secret)
        .update(payload)
        .digest("hex");
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), cfg.timeoutMs ?? 8000);
      const res = await fetch(cfg.endpointUrl, {
        method: "POST",
        headers,
        body: payload,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        return {
          ok: false,
          adapterName: "WebhookAdapter",
          error: `Webhook endpoint returned HTTP ${res.status}`,
        };
      }

      return {
        ok: true,
        adapterName: "WebhookAdapter",
        externalId: `whk_${Date.now()}`,
        metadata: { statusCode: res.status, endpointUrl: cfg.endpointUrl },
      };
    } catch (error) {
      return {
        ok: false,
        adapterName: "WebhookAdapter",
        error: error instanceof Error ? error.message : "Webhook dispatch failed",
      };
    }
  }

  async healthCheck(adapterConfig: string): Promise<{ ok: boolean; detail: string }> {
    const cfg = this.parseConfig(adapterConfig);
    if (!cfg.endpointUrl) {
      return { ok: false, detail: "Missing endpointUrl in adapterConfig" };
    }
    return { ok: true, detail: `Configured webhook target: ${cfg.endpointUrl}` };
  }
}
