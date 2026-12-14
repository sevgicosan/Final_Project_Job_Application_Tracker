import { NextRequest, NextResponse } from "next/server";
import { ApplicationStatus, Prisma } from "@prisma/client";
import { parseJsonBody } from "@/lib/jsonBody";
import { prisma } from "@/lib/prisma";

const VALID_STATUSES = Object.values(ApplicationStatus);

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
  const applicationId = Number(id);
  if (!Number.isInteger(applicationId) || applicationId <= 0) {
    return NextResponse.json({ error: "Invalid application id" }, { status: 400 });
  }

  const body = await parseJsonBody(req);
  if (!body) {
    return NextResponse.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }

  if (body.status === undefined && body.positionTitle === undefined) {
    return NextResponse.json(
      { error: "Nothing to update: provide status or positionTitle" },
      { status: 400 }
    );
  }

  const data: Prisma.ApplicationUpdateInput = { updatedAt: new Date() };

  if (body.positionTitle !== undefined) {
    const positionTitle =
      typeof body.positionTitle === "string" ? body.positionTitle.trim() : "";
    if (!positionTitle) {
      return NextResponse.json({ error: "Position title is required" }, { status: 400 });
    }
    if (positionTitle.length > 300) {
      return NextResponse.json(
        { error: "Position title must be at most 300 characters" },
        { status: 400 }
      );
    }
    data.positionTitle = positionTitle;
  }

  if (body.status !== undefined) {
    const status = body.status;
    if (typeof status !== "string" || !VALID_STATUSES.includes(status as ApplicationStatus)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 });
    }
    data.status = status as ApplicationStatus;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.application.findUnique({
      where: { id: applicationId },
      select: { id: true },
    });
    if (!existing) return null;
    return tx.application.update({
      where: { id: applicationId },
      data,
      include: APPLICATION_INCLUDE,
    });
  });

  if (!updated) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }
  return NextResponse.json(updated);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const applicationId = Number(id);
  if (!Number.isInteger(applicationId) || applicationId <= 0) {
    return NextResponse.json({ error: "Invalid application id" }, { status: 400 });
  }

  const deleted = await prisma.$transaction(async (tx) => {
    const existing = await tx.application.findUnique({
      where: { id: applicationId },
      select: { id: true },
    });
    if (!existing) return false;
    await tx.note.deleteMany({ where: { applicationId } });
    await tx.application.delete({ where: { id: applicationId } });
    return true;
  });

  if (!deleted) {
    return NextResponse.json({ error: "Application not found" }, { status: 404 });
  }
  return new NextResponse(null, { status: 204 });
}
