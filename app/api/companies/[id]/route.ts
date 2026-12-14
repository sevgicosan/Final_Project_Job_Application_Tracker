import { NextRequest, NextResponse } from "next/server";
import { parseJsonBody } from "@/lib/jsonBody";
import { prisma } from "@/lib/prisma";

const MAX_URL_LENGTH = 2000;

function parseUrl(value: unknown, label: string, field: string) {
  if (typeof value !== "string" || !value.trim()) return { ok: true as const, value: null };
  const url = value.trim();
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false as const, error: `${label} must be a valid http(s) URL`, field };
    }
  } catch {
    return { ok: false as const, error: `${label} must be a valid http(s) URL`, field };
  }
  if (url.length > MAX_URL_LENGTH) {
    return {
      ok: false as const,
      error: `${label} must be at most ${MAX_URL_LENGTH} characters`,
      field,
    };
  }
  return { ok: true as const, value: url };
}

async function getCompanyDetail(companyId: number) {
  return prisma.company.findUnique({
    where: { id: companyId },
    include: {
      industry: { select: { name: true } },
      _count: { select: { applications: true } },
      applications: {
        orderBy: [{ createdAt: "desc" as const }, { id: "desc" as const }],
        select: { id: true, positionTitle: true, status: true, createdAt: true },
      },
    },
  });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const companyId = Number(id);
  if (!Number.isInteger(companyId) || companyId <= 0) {
    return NextResponse.json({ error: "Invalid company id" }, { status: 400 });
  }
  const company = await getCompanyDetail(companyId);
  if (!company) {
    return NextResponse.json({ error: "Company not found" }, { status: 404 });
  }
  return NextResponse.json({
    id: company.id,
    name: company.name,
    logoUrl: company.logoUrl,
    webpageUrl: company.webpageUrl,
    industryId: company.industryId,
    industryName: company.industry.name,
    applicationCount: company._count.applications,
    applications: company.applications,
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const companyId = Number(id);
  if (!Number.isInteger(companyId) || companyId <= 0) {
    return NextResponse.json({ error: "Invalid company id" }, { status: 400 });
  }

  const body = await parseJsonBody(req);
  if (!body) {
    return NextResponse.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }

  const data: {
    name?: string;
    logoUrl?: string | null;
    webpageUrl?: string | null;
    industryId?: number;
  } = {};

  if (body.name !== undefined) {
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!name) {
      return NextResponse.json({ error: "Company name is required", field: "name" }, { status: 400 });
    }
    if (name.length > 300) {
      return NextResponse.json(
        { error: "Company name must be at most 300 characters", field: "name" },
        { status: 400 }
      );
    }
    data.name = name;
  }

  if (body.logoUrl !== undefined) {
    const logo = parseUrl(body.logoUrl, "Logo link", "logoUrl");
    if (!logo.ok) return NextResponse.json({ error: logo.error, field: logo.field }, { status: 400 });
    data.logoUrl = logo.value;
  }

  if (body.webpageUrl !== undefined) {
    const webpage = parseUrl(body.webpageUrl, "Webpage link", "webpageUrl");
    if (!webpage.ok) return NextResponse.json({ error: webpage.error, field: webpage.field }, { status: 400 });
    data.webpageUrl = webpage.value;
  }

  if (body.industryId !== undefined) {
    const industryId = Number(body.industryId);
    if (!Number.isInteger(industryId) || industryId <= 0) {
      return NextResponse.json({ error: "Invalid industry" }, { status: 400 });
    }
    const industry = await prisma.industry.findUnique({
      where: { id: industryId },
      select: { id: true },
    });
    if (!industry) {
      return NextResponse.json({ error: "Industry not found", field: "industryId" }, { status: 404 });
    }
    data.industryId = industryId;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json(
      { error: "Nothing to update: provide name, logoUrl, webpageUrl or industryId", field: "name" },
      { status: 400 }
    );
  }

  if (data.name !== undefined) {
    const duplicate = await prisma.company.findUnique({
      where: { name: data.name },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== companyId) {
      return NextResponse.json(
        { error: `Company "${data.name}" already exists`, field: "name" },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.company
    .update({ where: { id: companyId }, data })
    .catch((e) => {
      const code = (e as { code?: string } | null)?.code;
      if (code === "P2002") return null;
      return undefined;
    });

  if (updated === null) {
    return NextResponse.json(
      { error: `Company "${data.name}" already exists`, field: "name" },
      { status: 409 }
    );
  }
  if (updated === undefined) {
    return NextResponse.json({ error: "Company not found" }, { status: 404 });
  }

  return NextResponse.json({
    id: updated.id,
    name: updated.name,
    logoUrl: updated.logoUrl,
    webpageUrl: updated.webpageUrl,
    industryId: updated.industryId,
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const companyId = Number(id);
  if (!Number.isInteger(companyId) || companyId <= 0) {
    return NextResponse.json({ error: "Invalid company id" }, { status: 400 });
  }

  const transferToRaw = new URL(req.url).searchParams.get("transferTo");

  const result = await prisma.$transaction(async (tx) => {
    const company = await tx.company.findUnique({
      where: { id: companyId },
      include: { _count: { select: { applications: true } } },
    });
    if (!company) return "missing" as const;

    if (company._count.applications > 0) {
      const transferTo = Number(transferToRaw);
      if (!Number.isInteger(transferTo) || transferTo <= 0) {
        return "transfer-required" as const;
      }
      if (transferTo === companyId) {
        return "transfer-self" as const;
      }
      const target = await tx.company.findUnique({
        where: { id: transferTo },
        select: { id: true },
      });
      if (!target) return "transfer-missing" as const;
      await tx.application.updateMany({
        where: { companyId },
        data: { companyId: transferTo },
      });
    }

    await tx.company.delete({ where: { id: companyId } });
    return "deleted" as const;
  });

  if (result === "missing") {
    return NextResponse.json({ error: "Company not found" }, { status: 404 });
  }
  if (result === "transfer-required") {
    return NextResponse.json(
      { error: "This company has linked applications: transferTo company id is required" },
      { status: 400 }
    );
  }
  if (result === "transfer-self") {
    return NextResponse.json(
      { error: "Cannot transfer applications to the company being deleted" },
      { status: 400 }
    );
  }
  if (result === "transfer-missing") {
    return NextResponse.json({ error: "Transfer company not found" }, { status: 404 });
  }

  return new NextResponse(null, { status: 204 });
}
