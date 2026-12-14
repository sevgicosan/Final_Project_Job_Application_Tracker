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

export async function POST(req: NextRequest) {
  const body = await parseJsonBody(req);
  if (!body) {
    return NextResponse.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }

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

  const industryId = Number(body.industryId);
  if (!Number.isInteger(industryId) || industryId <= 0) {
    return NextResponse.json({ error: "Industry is required", field: "industryId" }, { status: 400 });
  }

  const logo = parseUrl(body.logoUrl, "Logo link", "logoUrl");
  if (!logo.ok) return NextResponse.json({ error: logo.error, field: logo.field }, { status: 400 });
  const webpage = parseUrl(body.webpageUrl, "Webpage link", "webpageUrl");
  if (!webpage.ok) return NextResponse.json({ error: webpage.error, field: webpage.field }, { status: 400 });

  const industry = await prisma.industry.findUnique({
    where: { id: industryId },
    select: { id: true },
  });
  if (!industry) {
    return NextResponse.json({ error: "Industry not found", field: "industryId" }, { status: 404 });
  }

  const existing = await prisma.company.findUnique({
    where: { name },
    select: { id: true },
  });
  if (existing) {
    return NextResponse.json(
      { error: `Company "${name}" already exists`, field: "name" },
      { status: 409 }
    );
  }

  try {
    const created = await prisma.company.create({
      data: { name, industryId, logoUrl: logo.value, webpageUrl: webpage.value },
      select: { id: true, name: true, industryId: true },
    });
    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    const code = (e as { code?: string } | null)?.code;
    if (code === "P2002") {
      return NextResponse.json(
        { error: `Company "${name}" already exists`, field: "name" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Failed to create company" }, { status: 500 });
  }
}
