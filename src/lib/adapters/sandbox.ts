import { AdapterActionRequest, AdapterActionResult, SenderAdapter } from "./types";

interface SandboxConfig {
  acceptRate?: number;
  replyRate?: number;
}

const SIMULATED_REPLIES = [
  "Hey! Sounds interesting—happy to take a look. Can you send over more info or a calendar link?",
  "Thanks for reaching out. We are evaluating tools next quarter, let's follow up then.",
  "Appreciate the note! Not looking to switch right now, no thanks.",
  "Love what you're building. Let's chat later this week—are you available Thursday?",
  "Auto-reply: I'm currently out of office until Monday with limited access to messages.",
];

/**
 * Safe built-in simulator adapter for testing multi-sender campaigns,
 * A/B variants, daily limits, and Unibox replies locally without touching external accounts.
 */
export class SandboxSimulatorAdapter implements SenderAdapter {
  readonly kind = "SANDBOX";

  private parseConfig(raw: string): SandboxConfig {
    try {
      return JSON.parse(raw || "{}") as SandboxConfig;
    } catch {
      return {};
    }
  }

  async execute(request: AdapterActionRequest): Promise<AdapterActionResult> {
    const config = this.parseConfig(request.sender.adapterConfig);
    const acceptRate = typeof config.acceptRate === "number" ? config.acceptRate : 0.65;
    const replyRate = typeof config.replyRate === "number" ? config.replyRate : 0.35;

    const externalId = `sbx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    if (request.actionType === "CONNECTION_REQUEST") {
      const simulatedAccepted = Math.random() < acceptRate;
      return {
        ok: true,
        adapterName: "SandboxSimulatorAdapter",
        externalId,
        simulatedAccepted,
        metadata: { mode: "sandbox", acceptRate, simulatedAccepted },
      };
    }

    if (request.actionType === "MESSAGE" || request.actionType === "INMAIL") {
      const shouldReply = Math.random() < replyRate;
      const simulatedReply = shouldReply
        ? SIMULATED_REPLIES[Math.floor(Math.random() * SIMULATED_REPLIES.length)]
        : undefined;
      return {
        ok: true,
        adapterName: "SandboxSimulatorAdapter",
        externalId,
        simulatedReply,
        metadata: { mode: "sandbox", replyRate, hasSimulatedReply: Boolean(simulatedReply) },
      };
    }

    return {
      ok: true,
      adapterName: "SandboxSimulatorAdapter",
      externalId,
      metadata: { mode: "sandbox", actionType: request.actionType },
    };
  }

  async healthCheck(adapterConfig: string): Promise<{ ok: boolean; detail: string }> {
    const cfg = this.parseConfig(adapterConfig);
    return {
      ok: true,
      detail: `Sandbox simulator ready (acceptRate=${cfg.acceptRate ?? 0.65}, replyRate=${cfg.replyRate ?? 0.35})`,
    };
  }
}
