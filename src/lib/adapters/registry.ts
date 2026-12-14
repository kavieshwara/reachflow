import { OfficialApiAdapter } from "./officialApi";
import { SandboxSimulatorAdapter } from "./sandbox";
import { SenderAdapter } from "./types";
import { WebhookAdapter } from "./webhook";

const adapters: Record<string, SenderAdapter> = {
  SANDBOX: new SandboxSimulatorAdapter(),
  WEBHOOK: new WebhookAdapter(),
  OFFICIAL_API: new OfficialApiAdapter(),
};

export function getSenderAdapter(adapterType: string): SenderAdapter {
  return adapters[adapterType] ?? adapters.SANDBOX;
}
