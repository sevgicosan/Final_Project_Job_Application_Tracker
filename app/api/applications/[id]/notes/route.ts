import { NextRequest, NextResponse } from "next/server";
import { parseJsonBody } from "@/lib/jsonBody";
import { prisma } from "@/lib/prisma";

const MAX_NOTE_LENGTH = 5000;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const applicationId = Number(id);
  if (!Number.isInteger(applicationId) || applicationId <= 0) {
    return NextResponse.json({ error: "Invalid application id" }, { status: 400 });
  }

  const body = await parseJsonBody(req);
  if (!body) {
    return NextResponse.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }

  const content = typeof body.content === "string" ? body.content.trim() : "";
  if (!content) {
    return NextResponse.json({ error: "Note content is required" }, { status: 400 });
  }
  if (content.length > MAX_NOTE_LENGTH) {
    return NextResponse.json(
      { error: `Note content must be at most ${MAX_NOTE_LENGTH} characters` },
      { status: 400 }
    );
  }

  try {
    const now = new Date();
    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.application.findUnique({
        where: { id: applicationId },
        select: { id: true },
      });
      if (!existing) return null;
      await tx.note.create({
        data: { content, applicationId, createdAt: now, updatedAt: now },
      });
      return tx.application.update({
        where: { id: applicationId },
        data: { updatedAt: now },
        include: {
          company: { include: { industry: true } },
          notes: {
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            select: { id: true, content: true, createdAt: true, updatedAt: true },
          },
        },
      });
    });
    if (!updated) {
      return NextResponse.json({ error: "Application not found" }, { status: 404 });
    }
    return NextResponse.json(updated, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to add note" }, { status: 500 });
  }
}
