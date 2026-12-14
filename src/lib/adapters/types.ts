export type AdapterActionType =
  | "PROFILE_VIEW"
  | "CONNECTION_REQUEST"
  | "MESSAGE"
  | "INMAIL"
  | "REPLY";

export interface AdapterActionRequest {
  actionType: AdapterActionType;
  sender: {
    id: string;
    name: string;
    linkedinUrl: string;
    adapterType: string;
    adapterConfig: string;
  };
  lead: {
    id: string;
    fullName: string;
    firstName: string;
    company: string;
    linkedinUrl: string;
    email?: string | null;
  };
  campaignId?: string;
  body?: string;
}

export interface AdapterActionResult {
  ok: boolean;
  adapterName: string;
  externalId?: string;
  simulatedAccepted?: boolean;
  simulatedReply?: string;
  error?: string;
  metadata?: Record<string, unknown>;
}

export interface SenderAdapter {
  readonly kind: string;
  execute(request: AdapterActionRequest): Promise<AdapterActionResult>;
  healthCheck(adapterConfig: string): Promise<{ ok: boolean; detail: string }>;
}
