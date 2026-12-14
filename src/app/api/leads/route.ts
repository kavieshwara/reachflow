import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const workspaceId = searchParams.get("workspaceId");
  const listId = searchParams.get("listId") || "";
  const search = searchParams.get("search")?.trim().toLowerCase() || "";
  const connectionStatus = searchParams.get("connectionStatus") || "";

  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const leads = await prisma.lead.findMany({
    where: {
      workspaceId,
      ...(connectionStatus ? { connectionStatus } : {}),
      ...(listId ? { listItems: { some: { leadListId: listId } } } : {}),
    },
    include: {
      listItems: {
        include: { leadList: { select: { id: true, name: true } } },
      },
      enrollments: {
        include: {
          campaign: { select: { id: true, name: true, status: true } },
          assignedSender: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const filtered = search
    ? leads.filter(
        (l) =>
          l.fullName.toLowerCase().includes(search) ||
          l.company.toLowerCase().includes(search) ||
          l.title.toLowerCase().includes(search) ||
          (l.email || "").toLowerCase().includes(search),
      )
    : leads;

  return NextResponse.json({ leads: filtered });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    workspaceId?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    company?: string;
    title?: string;
    location?: string;
    linkedinUrl?: string;
    tags?: string[];
    customFields?: Record<string, unknown>;
    listId?: string;
  };

  if (!body.workspaceId || !body.firstName?.trim()) {
    return NextResponse.json(
      { error: "workspaceId and firstName are required" },
      { status: 400 },
    );
  }

  const firstName = body.firstName.trim();
  const lastName = body.lastName?.trim() || "";
  const fullName = `${firstName} ${lastName}`.trim();

  const lead = await prisma.lead.create({
    data: {
      workspaceId: body.workspaceId,
      firstName,
      lastName,
      fullName,
      email: body.email?.trim() || null,
      company: body.company?.trim() || "",
      title: body.title?.trim() || "",
      location: body.location?.trim() || "",
      linkedinUrl: body.linkedinUrl?.trim() || "",
      tags: JSON.stringify(body.tags ?? []),
      customFields: JSON.stringify(body.customFields ?? {}),
      ...(body.listId
        ? { listItems: { create: { leadListId: body.listId } } }
        : {}),
    },
    include: {
      listItems: { include: { leadList: { select: { id: true, name: true } } } },
    },
  });

  return NextResponse.json({ lead }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json()) as {
    action?: "TAG" | "ENROLL_CAMPAIGN" | "ADD_TO_LIST";
    leadIds?: string[];
    tag?: string;
    campaignId?: string;
    listId?: string;
  };

  const leadIds = body.leadIds ?? [];
  if (leadIds.length === 0) {
    return NextResponse.json({ error: "leadIds is required" }, { status: 400 });
  }

  if (body.action === "TAG" && body.tag?.trim()) {
    const tag = body.tag.trim();
    const leads = await prisma.lead.findMany({ where: { id: { in: leadIds } } });
    await Promise.all(
      leads.map((l) => {
        let existing: string[] = [];
        try {
          existing = JSON.parse(l.tags) as string[];
        } catch {
          existing = [];
        }
        const next = Array.from(new Set([...existing, tag]));
        return prisma.lead.update({
          where: { id: l.id },
          data: { tags: JSON.stringify(next) },
        });
      }),
    );
    return NextResponse.json({ ok: true, updated: leads.length });
  }

  if (body.action === "ADD_TO_LIST" && body.listId) {
    let added = 0;
    for (const leadId of leadIds) {
      await prisma.leadListItem
        .create({ data: { leadListId: body.listId, leadId } })
        .then(() => {
          added += 1;
        })
        .catch(() => undefined);
    }
    return NextResponse.json({ ok: true, added });
  }

  if (body.action === "ENROLL_CAMPAIGN" && body.campaignId) {
    let enrolled = 0;
    for (const leadId of leadIds) {
      await prisma.campaignLead
        .create({
          data: { campaignId: body.campaignId, leadId, status: "QUEUED", currentStepIndex: 0 },
        })
        .then(() => {
          enrolled += 1;
        })
        .catch(() => undefined);
    }
    return NextResponse.json({ ok: true, enrolled });
  }

  return NextResponse.json({ error: "Invalid bulk action" }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const body = (await req.json()) as { leadIds?: string[] };
  if (!body.leadIds || body.leadIds.length === 0) {
    return NextResponse.json({ error: "leadIds is required" }, { status: 400 });
  }
  const result = await prisma.lead.deleteMany({
    where: { id: { in: body.leadIds } },
  });
  return NextResponse.json({ ok: true, deleted: result.count });
}
