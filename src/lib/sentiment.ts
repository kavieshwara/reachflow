export type SentimentTag =
  | "INTERESTED"
  | "NOT_INTERESTED"
  | "FOLLOW_UP"
  | "OOO"
  | "GENERIC"
  | "UNSET";

const INTERESTED_PATTERNS = [
  /\binterested\b/i,
  /\bsounds good\b/i,
  /\bsounds great\b/i,
  /\blet'?s chat\b/i,
  /\blet'?s talk\b/i,
  /\bbook a call\b/i,
  /\bschedule\b/i,
  /\bcalendar\b/i,
  /\bavailable\b/i,
  /\bsend me\b/i,
  /\bmore info\b/i,
  /\bpricing\b/i,
  /\bdemo\b/i,
  /\bhappy to connect\b/i,
  /\byes[,!.\s]/i,
];

const NOT_INTERESTED_PATTERNS = [
  /\bnot interested\b/i,
  /\bno thanks\b/i,
  /\bno thank you\b/i,
  /\bunsubscribe\b/i,
  /\bremove me\b/i,
  /\bstop messaging\b/i,
  /\bnot a fit\b/i,
  /\bnot looking\b/i,
  /\bpass for now\b/i,
];

const OOO_PATTERNS = [
  /\bout of office\b/i,
  /\booo\b/i,
  /\bon vacation\b/i,
  /\bon leave\b/i,
  /\baway until\b/i,
  /\bauto[- ]?reply\b/i,
];

const FOLLOW_UP_PATTERNS = [
  /\bnext quarter\b/i,
  /\bnext month\b/i,
  /\bcheck back\b/i,
  /\bfollow up\b/i,
  /\blater this year\b/i,
  /\bbusy right now\b/i,
  /\bping me in\b/i,
];

/** Rule-based sentiment classifier mirroring HeyReach auto-tagging. */
export function classifyReplySentiment(text: string): SentimentTag {
  const trimmed = text.trim();
  if (!trimmed) return "UNSET";
  if (OOO_PATTERNS.some((p) => p.test(trimmed))) return "OOO";
  if (NOT_INTERESTED_PATTERNS.some((p) => p.test(trimmed))) return "NOT_INTERESTED";
  if (INTERESTED_PATTERNS.some((p) => p.test(trimmed))) return "INTERESTED";
  if (FOLLOW_UP_PATTERNS.some((p) => p.test(trimmed))) return "FOLLOW_UP";
  return "GENERIC";
}

export interface TemplateLeadContext {
  firstName: string;
  lastName: string;
  fullName: string;
  email?: string | null;
  company?: string;
  title?: string;
  location?: string;
  customFields?: string;
}

/** Interpolate {{variable}} placeholders with lead and custom field data. */
export function renderTemplate(
  template: string | null | undefined,
  lead: TemplateLeadContext,
): string {
  if (!template) return "";
  let custom: Record<string, unknown> = {};
  try {
    if (lead.customFields) {
      custom = JSON.parse(lead.customFields) as Record<string, unknown>;
    }
  } catch {
    custom = {};
  }

  const vars: Record<string, string> = {
    firstName: lead.firstName || "",
    first_name: lead.firstName || "",
    lastName: lead.lastName || "",
    last_name: lead.lastName || "",
    fullName: lead.fullName || `${lead.firstName} ${lead.lastName}`.trim(),
    full_name: lead.fullName || `${lead.firstName} ${lead.lastName}`.trim(),
    email: lead.email || "",
    company: lead.company || "your team",
    title: lead.title || "",
    location: lead.location || "",
  };

  for (const [key, value] of Object.entries(custom)) {
    if (value !== null && value !== undefined) {
      vars[key] = String(value);
    }
  }

  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_, key: string) => {
    return vars[key] ?? "";
  });
}
