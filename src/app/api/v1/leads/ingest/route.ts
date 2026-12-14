import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/**
 * External REST API endpoint for Clay, Zapier, Make, n8n, or CRM workflows
 * to push leads directly into a workspace list and optionally enroll them in a campaign.
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") || "";
  const apiKey =
    req.headers.get("x-api-key") ||
    (authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "");

  if (!apiKey) {
    return NextResponse.json({ error: "Missing API key" }, { status: 401 });
  }

  const workspace = await prisma.workspace.findUnique({ where: { apiKey } });
  if (!workspace) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 403 });
  }

  const body = (await req.json()) as {
    listId?: string;
    campaignId?: string;
    leads?: Array<{
      firstName: string;
      lastName?: string;
      email?: string;
      company?: string;
      title?: string;
      linkedinUrl?: string;
      customFields?: Record<string, unknown>;
    }>;
  };

  const rows = body.leads ?? [];
  if (rows.length === 0) {
    return NextResponse.json({ error: "leads array is required" }, { status: 400 });
  }

  let created = 0;
  for (const row of rows) {
    if (!row.firstName?.trim()) continue;
    const firstName = row.firstName.trim();
    const lastName = row.lastName?.trim() || "";
    const lead = await prisma.lead.create({
      data: {
        workspaceId: workspace.id,
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: row.email?.trim() || null,
        company: row.company?.trim() || "",
        title: row.title?.trim() || "",
        linkedinUrl: row.linkedinUrl?.trim() || "",
        tags: JSON.stringify(["API"]),
        customFields: JSON.stringify(row.customFields ?? {}),
      },
    });

    if (body.listId) {
      await prisma.leadListItem
        .create({ data: { leadListId: body.listId, leadId: lead.id } })
        .catch(() => undefined);
    }

    if (body.campaignId) {
      await prisma.campaignLead
        .create({
          data: {
            campaignId: body.campaignId,
            leadId: lead.id,
            status: "QUEUED",
            currentStepIndex: 0,
          },
        })
        .catch(() => undefined);
    }
    created += 1;
  }

  return NextResponse.json({ ok: true, workspaceId: workspace.id, created }, { status: 201 });
}
