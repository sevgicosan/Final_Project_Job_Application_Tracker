import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { parseJsonBody } from "@/lib/jsonBody";
import { prisma } from "@/lib/prisma";

const MAX_NOTE_LENGTH = 5000;

const APPLICATION_INCLUDE = {
  company: { include: { industry: true } },
  notes: {
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, content: true, createdAt: true, updatedAt: true },
  },
} satisfies Prisma.ApplicationInclude;

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const noteId = Number(id);
  if (!Number.isInteger(noteId) || noteId <= 0) {
    return NextResponse.json({ error: "Invalid note id" }, { status: 400 });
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

  const now = new Date();
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.note.findUnique({
      where: { id: noteId },
      select: { id: true, applicationId: true },
    });
    if (!existing) return null;
    await tx.note.update({
      where: { id: noteId },
      data: { content, updatedAt: now },
    });
    return tx.application.update({
      where: { id: existing.applicationId },
      data: { updatedAt: now },
      include: APPLICATION_INCLUDE,
    });
  });

  if (!updated) {
    return NextResponse.json({ error: "Note not found" }, { status: 404 });
  }
  return NextResponse.json(updated);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const noteId = Number(id);
  if (!Number.isInteger(noteId) || noteId <= 0) {
    return NextResponse.json({ error: "Invalid note id" }, { status: 400 });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.note.findUnique({
      where: { id: noteId },
      select: { id: true, applicationId: true },
    });
    if (!existing) return null;
    await tx.note.delete({ where: { id: noteId } });
    return tx.application.update({
      where: { id: existing.applicationId },
      data: { updatedAt: new Date() },
      include: APPLICATION_INCLUDE,
    });
  });

  if (!updated) {
    return NextResponse.json({ error: "Note not found" }, { status: 404 });
  }
  return NextResponse.json(updated);
}
