import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

interface ImportedRow {
  firstName?: string;
  lastName?: string;
  fullName?: string;
  email?: string;
  company?: string;
  title?: string;
  location?: string;
  linkedinUrl?: string;
  icebreaker?: string;
  tags?: string[];
  [key: string]: unknown;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvText(csvText: string): ImportedRow[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().trim());
  const rows: ImportedRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCsvLine(lines[i]);
    const row: ImportedRow = {};
    headers.forEach((h, idx) => {
      const val = values[idx] ?? "";
      if (h === "first_name" || h === "firstname" || h === "first name") row.firstName = val;
      else if (h === "last_name" || h === "lastname" || h === "last name") row.lastName = val;
      else if (h === "full_name" || h === "fullname" || h === "name") row.fullName = val;
      else if (h === "email" || h === "work_email") row.email = val;
      else if (h === "company" || h === "company_name") row.company = val;
      else if (h === "title" || h === "job_title" || h === "role") row.title = val;
      else if (h === "location" || h === "city") row.location = val;
      else if (h === "linkedin" || h === "linkedin_url" || h === "linkedinurl")
        row.linkedinUrl = val;
      else if (val) row[h] = val;
    });
    rows.push(row);
  }
  return rows;
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as {
    workspaceId?: string;
    listId?: string;
    newListName?: string;
    source?: string;
    csvText?: string;
    rows?: ImportedRow[];
  };

  if (!body.workspaceId) {
    return NextResponse.json({ error: "workspaceId is required" }, { status: 400 });
  }

  const parsedRows = body.rows?.length
    ? body.rows
    : body.csvText
      ? parseCsvText(body.csvText)
      : [];

  if (parsedRows.length === 0) {
    return NextResponse.json(
      { error: "No valid lead rows found to import" },
      { status: 400 },
    );
  }

  let targetListId = body.listId || "";
  if (!targetListId && body.newListName?.trim()) {
    const newList = await prisma.leadList.create({
      data: {
        workspaceId: body.workspaceId,
        name: body.newListName.trim(),
        source: body.source || "CSV",
      },
    });
    targetListId = newList.id;
  }

  let imported = 0;
  for (const r of parsedRows) {
    const full = (r.fullName || "").trim();
    const parts = full ? full.split(/\s+/) : [];
    const firstName = (r.firstName || parts[0] || "").trim();
    const lastName = (r.lastName || parts.slice(1).join(" ") || "").trim();
    if (!firstName) continue;

    const custom: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(r)) {
      if (
        ![
          "firstName",
          "lastName",
          "fullName",
          "email",
          "company",
          "title",
          "location",
          "linkedinUrl",
          "tags",
        ].includes(k) &&
        v !== undefined &&
        v !== ""
      ) {
        custom[k] = v;
      }
    }

    const lead = await prisma.lead.create({
      data: {
        workspaceId: body.workspaceId,
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`.trim(),
        email: r.email?.trim() || null,
        company: r.company?.trim() || "",
        title: r.title?.trim() || "",
        location: r.location?.trim() || "",
        linkedinUrl: r.linkedinUrl?.trim() || "",
        tags: JSON.stringify(Array.isArray(r.tags) ? r.tags : [body.source || "CSV"]),
        customFields: JSON.stringify(custom),
      },
    });

    if (targetListId) {
      await prisma.leadListItem.create({
        data: { leadListId: targetListId, leadId: lead.id },
      });
    }
    imported += 1;
  }

  return NextResponse.json({ ok: true, imported, listId: targetListId || null }, { status: 201 });
}
