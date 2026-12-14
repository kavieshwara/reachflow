import { AdapterActionRequest, AdapterActionResult, SenderAdapter } from "./types";

interface OfficialApiConfig {
  provider?: string;
  baseUrl?: string;
  apiTokenEnv?: string;
}

/**
 * Adapter for authorized official APIs (e.g., LinkedIn Marketing/Messaging partner APIs,
 * SMTP/Transactional email providers, or CRM messaging APIs).
 */
export class OfficialApiAdapter implements SenderAdapter {
  readonly kind = "OFFICIAL_API";

  private parseConfig(raw: string): OfficialApiConfig {
    try {
      return JSON.parse(raw || "{}") as OfficialApiConfig;
    } catch {
      return {};
    }
  }

  async execute(request: AdapterActionRequest): Promise<AdapterActionResult> {
    const cfg = this.parseConfig(request.sender.adapterConfig);
    if (!cfg.baseUrl) {
      return {
        ok: false,
        adapterName: "OfficialApiAdapter",
        error:
          "OfficialApiAdapter requires baseUrl (and authorized token env var) in adapterConfig.",
      };
    }

    const token = cfg.apiTokenEnv ? process.env[cfg.apiTokenEnv] : undefined;
    if (cfg.apiTokenEnv && !token) {
      return {
        ok: false,
        adapterName: "OfficialApiAdapter",
        error: `Environment variable ${cfg.apiTokenEnv} is not set.`,
      };
    }

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch(cfg.baseUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          provider: cfg.provider ?? "official_api",
          actionType: request.actionType,
          senderId: request.sender.id,
          lead: request.lead,
          body: request.body,
        }),
      });

      if (!res.ok) {
        return {
          ok: false,
          adapterName: "OfficialApiAdapter",
          error: `Upstream API returned HTTP ${res.status}`,
        };
      }

      return {
        ok: true,
        adapterName: "OfficialApiAdapter",
        externalId: `api_${Date.now()}`,
        metadata: { provider: cfg.provider ?? "official_api", statusCode: res.status },
      };
    } catch (error) {
      return {
        ok: false,
        adapterName: "OfficialApiAdapter",
        error: error instanceof Error ? error.message : "Official API call failed",
      };
    }
  }

  async healthCheck(adapterConfig: string): Promise<{ ok: boolean; detail: string }> {
    const cfg = this.parseConfig(adapterConfig);
    if (!cfg.baseUrl) {
      return { ok: false, detail: "Missing baseUrl in adapterConfig" };
    }
    if (cfg.apiTokenEnv && !process.env[cfg.apiTokenEnv]) {
      return { ok: false, detail: `Missing env var ${cfg.apiTokenEnv}` };
    }
    return {
      ok: true,
      detail: `Official API adapter ready (${cfg.provider ?? "custom"} -> ${cfg.baseUrl})`,
    };
  }
}
