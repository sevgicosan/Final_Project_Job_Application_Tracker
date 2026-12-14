import { NextRequest, NextResponse } from "next/server";
import { parseJsonBody } from "@/lib/jsonBody";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  const body = await parseJsonBody(req);
  if (!body) {
    return NextResponse.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (!name) {
    return NextResponse.json({ error: "Industry name is required", field: "name" }, { status: 400 });
  }
  if (name.length > 300) {
    return NextResponse.json(
      { error: "Industry name must be at most 300 characters", field: "name" },
      { status: 400 }
    );
  }

  const existing = await prisma.industry.findUnique({
    where: { name },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: `Industry "${name}" already exists`, field: "name" },
      { status: 409 }
    );
  }

  try {
    const created = await prisma.industry.create({
      data: { name },
      select: { id: true, name: true },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    const code = (e as { code?: string } | null)?.code;
    if (code === "P2002") {
      return NextResponse.json(
        { error: `Industry "${name}" already exists`, field: "name" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Failed to create industry" }, { status: 500 });
  }
}
