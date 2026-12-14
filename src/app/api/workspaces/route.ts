import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const workspaces = await prisma.workspace.findMany({
    include: {
      members: true,
      _count: {
        select: {
          senders: true,
          campaigns: true,
          leads: true,
          conversations: true,
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ workspaces });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    name?: string;
    plan?: string;
    ownerName?: string;
    ownerEmail?: string;
  };
  const name = body.name?.trim();
  if (!name) {
    return NextResponse.json({ error: "Workspace name is required" }, { status: 400 });
  }

  const baseSlug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  const slug = `${baseSlug || "workspace"}-${Math.random().toString(36).slice(2, 6)}`;
  const apiKey = `rf_live_${crypto.randomBytes(16).toString("hex")}`;

  const workspace = await prisma.workspace.create({
    data: {
      name,
      slug,
      plan: body.plan ?? "AGENCY",
      apiKey,
      members: {
        create: {
          name: body.ownerName?.trim() || "Workspace Owner",
          email: body.ownerEmail?.trim() || `owner@${slug}.local`,
          role: "OWNER",
        },
      },
    },
    include: { members: true },
  });

  return NextResponse.json({ workspace }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json()) as {
    workspaceId?: string;
    name?: string;
    rotateApiKey?: boolean;
    addMember?: { name: string; email: string; role: string };
    removeMemberId?: string;
  };
  if (!body.workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  if (body.addMember) {
    await prisma.workspaceMember.create({
      data: {
        workspaceId: body.workspaceId,
        name: body.addMember.name,
        email: body.addMember.email,
        role: body.addMember.role || "INBOX_MANAGER",
      },
    });
  }

  if (body.removeMemberId) {
    await prisma.workspaceMember.delete({
      where: { id: body.removeMemberId },
    });
  }

  const updateData: { name?: string; apiKey?: string } = {};
  if (body.name?.trim()) updateData.name = body.name.trim();
  if (body.rotateApiKey) updateData.apiKey = `rf_live_${crypto.randomBytes(16).toString("hex")}`;

  const workspace = await prisma.workspace.update({
    where: { id: body.workspaceId },
    data: updateData,
    include: { members: true },
  });

  return NextResponse.json({ workspace });
}
