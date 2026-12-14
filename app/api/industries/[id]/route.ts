import { NextRequest, NextResponse } from "next/server";
import { parseJsonBody } from "@/lib/jsonBody";
import { prisma } from "@/lib/prisma";

async function getIndustryDetail(industryId: number) {
  return prisma.industry.findUnique({
    where: { id: industryId },
    include: {
      _count: { select: { companies: true } },
      companies: { orderBy: { name: "asc" as const }, select: { id: true, name: true } },
    },
  });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const industryId = Number(id);
  if (!Number.isInteger(industryId) || industryId <= 0) {
    return NextResponse.json({ error: "Invalid industry id" }, { status: 400 });
  }
  const industry = await getIndustryDetail(industryId);
  if (!industry) {
    return NextResponse.json({ error: "Industry not found" }, { status: 404 });
  }
  return NextResponse.json({
    id: industry.id,
    name: industry.name,
    companyCount: industry._count.companies,
    companies: industry.companies,
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const industryId = Number(id);
  if (!Number.isInteger(industryId) || industryId <= 0) {
    return NextResponse.json({ error: "Invalid industry id" }, { status: 400 });
  }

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

  const duplicate = await prisma.industry.findUnique({
    where: { name },
    select: { id: true },
  });
  if (duplicate && duplicate.id !== industryId) {
    return NextResponse.json(
      { error: `Industry "${name}" already exists`, field: "name" },
      { status: 409 }
    );
  }

  const updated = await prisma.industry
    .update({ where: { id: industryId }, data: { name } })
    .catch((e) => {
      const code = (e as { code?: string } | null)?.code;
      if (code === "P2002") return null;
      return undefined;
    });

  if (updated === null) {
    return NextResponse.json(
      { error: `Industry "${name}" already exists`, field: "name" },
      { status: 409 }
    );
  }
  if (updated === undefined) {
    return NextResponse.json({ error: "Industry not found" }, { status: 404 });
  }

  return NextResponse.json({ id: updated.id, name: updated.name });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const industryId = Number(id);
  if (!Number.isInteger(industryId) || industryId <= 0) {
    return NextResponse.json({ error: "Invalid industry id" }, { status: 400 });
  }

  const transferToRaw = new URL(req.url).searchParams.get("transferTo");

  const result = await prisma.$transaction(async (tx) => {
    const industry = await tx.industry.findUnique({
      where: { id: industryId },
      include: { _count: { select: { companies: true } } },
    });
    if (!industry) return "missing" as const;

    if (industry._count.companies > 0) {
      const transferTo = Number(transferToRaw);
      if (!Number.isInteger(transferTo) || transferTo <= 0) {
        return "transfer-required" as const;
      }
      if (transferTo === industryId) {
        return "transfer-self" as const;
      }
      const target = await tx.industry.findUnique({
        where: { id: transferTo },
        select: { id: true },
      });
      if (!target) return "transfer-missing" as const;
      await tx.company.updateMany({
        where: { industryId },
        data: { industryId: transferTo },
      });
    }

    await tx.industry.delete({ where: { id: industryId } });
    return "deleted" as const;
  });

  if (result === "missing") {
    return NextResponse.json({ error: "Industry not found" }, { status: 404 });
  }
  if (result === "transfer-required") {
    return NextResponse.json(
      { error: "This industry has linked companies: transferTo industry id is required" },
      { status: 400 }
    );
  }
  if (result === "transfer-self") {
    return NextResponse.json(
      { error: "Cannot transfer companies to the industry being deleted" },
      { status: 400 }
    );
  }
  if (result === "transfer-missing") {
    return NextResponse.json({ error: "Transfer industry not found" }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
