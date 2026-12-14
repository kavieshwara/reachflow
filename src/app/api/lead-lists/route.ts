import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const workspaceId = new URL(req.url).searchParams.get("workspaceId");
  if (!workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const lists = await prisma.leadList.findMany({
    where: { workspaceId },
    include: {
      _count: { select: { items: true, campaigns: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ lists });
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    workspaceId?: string;
    name?: string;
    source?: string;
    description?: string;
  };
  if (!body.workspaceId || !body.name?.trim()) {
    return NextResponse.json({ error: "workspaceId and name are required" }, { status: 400 });
  }

  const list = await prisma.leadList.create({
    data: {
      workspaceId: body.workspaceId,
      name: body.name.trim(),
      source: body.source || "MANUAL",
      description: body.description?.trim() || "",
    },
    include: { _count: { select: { items: true, campaigns: true } } },
  });

  return NextResponse.json({ list }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }
  await prisma.leadList.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
