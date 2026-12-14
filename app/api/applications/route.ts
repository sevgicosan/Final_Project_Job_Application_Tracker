import { NextRequest, NextResponse } from "next/server";
import { ApplicationStatus, Prisma } from "@prisma/client";
import { parseJsonBody } from "@/lib/jsonBody";
import { prisma } from "@/lib/prisma";

const VALID_STATUSES = Object.values(ApplicationStatus);

const SORT_FIELDS = ["createdAt", "updatedAt", "status", "company", "industry", "position"] as const;
type SortField = (typeof SORT_FIELDS)[number];

const APPLICATION_INCLUDE = {
  company: { include: { industry: true } },
  notes: {
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, content: true, createdAt: true, updatedAt: true },
  },
} satisfies Prisma.ApplicationInclude;

function parseIds(value: string | null): number[] {
  return (value ?? "")
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
}

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/;

function parseDay(value: string): Date | undefined {
  const m = value.match(ISO_DAY);
  if (!m) return undefined;
  const d = new Date(`${value}T00:00:00.000Z`);
  if (
    Number.isNaN(d.getTime()) ||
    d.getUTCFullYear() !== Number(m[1]) ||
    d.getUTCMonth() + 1 !== Number(m[2]) ||
    d.getUTCDate() !== Number(m[3])
  ) {
    return undefined;
  }
  return d;
}

function parseBoundary(value: string | null, endOfDay: boolean): Date | undefined {
  if (!value) return undefined;
  if (ISO_INSTANT.test(value)) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? undefined : d;
  }
  const day = parseDay(value);
  if (!day) return undefined;
  if (endOfDay) day.setUTCHours(23, 59, 59, 999);
  return day;
}

function firstInvalidDateParam(sp: URLSearchParams): string | null {
  const names: Array<[string, boolean]> = [
    ["createdFrom", false],
    ["createdTo", true],
    ["updatedFrom", false],
    ["updatedTo", true],
  ];
  for (const [name, endOfDay] of names) {
    const value = sp.get(name);
    if (value === null) continue;
    if (!parseBoundary(value, endOfDay)) {
      return `Invalid date for "${name}": use YYYY-MM-DD or a full ISO timestamp`;
    }
  }
  return null;
}

function dateRange(from: string | null, to: string | null): Prisma.DateTimeFilter | undefined {
  const filter: Prisma.DateTimeFilter = {};
  const fromDate = parseBoundary(from, false);
  if (fromDate) filter.gte = fromDate;
  const toDate = parseBoundary(to, true);
  if (toDate) filter.lte = toDate;
  return Object.keys(filter).length ? filter : undefined;
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;

  const dateError = firstInvalidDateParam(sp);
  if (dateError) return NextResponse.json({ error: dateError }, { status: 400 });

  const sortBy = SORT_FIELDS.includes(sp.get("sortBy") as SortField)
    ? (sp.get("sortBy") as SortField)
    : "createdAt";
  const sortOrder = sp.get("sortOrder") === "asc" ? "asc" : "desc";

  const where: Prisma.ApplicationWhereInput = {};

  const companyIds = parseIds(sp.get("companyIds"));
  if (companyIds.length) where.companyId = { in: companyIds };

  const industryIds = parseIds(sp.get("industryIds"));
  if (industryIds.length) where.company = { industryId: { in: industryIds } };

  const statuses = (sp.get("statuses") ?? "")
    .split(",")
    .filter((s) => VALID_STATUSES.includes(s as ApplicationStatus))
    .map((s) => s as ApplicationStatus);
  if (statuses.length) where.status = { in: statuses };

  const createdAt = dateRange(sp.get("createdFrom"), sp.get("createdTo"));
  if (createdAt) where.createdAt = createdAt;

  const updatedAt = dateRange(sp.get("updatedFrom"), sp.get("updatedTo"));
  if (updatedAt) where.updatedAt = updatedAt;

  const [total, applications] = await Promise.all([
    prisma.application.count({ where }),
    prisma.application.findMany({
      where,
      orderBy: [
        sortBy === "company"
          ? { company: { name: sortOrder } }
          : sortBy === "industry"
            ? { company: { industry: { name: sortOrder } } }
            : sortBy === "position"
              ? { positionTitle: sortOrder }
              : { [sortBy]: sortOrder },
        { id: "desc" },
      ],
      include: APPLICATION_INCLUDE,
    }),
  ]);

  return NextResponse.json({ applications, total });
}

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

const MAX_NOTE_LENGTH = 5000;
const MAX_TITLE_LENGTH = 300;
const MAX_URL_LENGTH = 2000;

export async function POST(req: NextRequest) {
  const body = await parseJsonBody(req);
  if (!body) {
    return NextResponse.json({ error: "Request body must be a JSON object" }, { status: 400 });
  }

  const companyId = Number(body.companyId);
  if (!Number.isInteger(companyId) || companyId <= 0) {
    return NextResponse.json({ error: "Company is required", field: "companyId" }, { status: 400 });
  }

  const positionTitle = typeof body.positionTitle === "string" ? body.positionTitle.trim() : "";
  if (!positionTitle) {
    return NextResponse.json({ error: "Position title is required", field: "positionTitle" }, { status: 400 });
  }
  if (positionTitle.length > MAX_TITLE_LENGTH) {
    return NextResponse.json(
      { error: `Position title must be at most ${MAX_TITLE_LENGTH} characters`, field: "positionTitle" },
      { status: 400 }
    );
  }

  let jobPostUrl: string | null = null;
  if (typeof body.jobPostUrl === "string" && body.jobPostUrl.trim()) {
    jobPostUrl = body.jobPostUrl.trim();
    if (!isHttpUrl(jobPostUrl)) {
      return NextResponse.json(
        { error: "Job post link must be a valid http(s) URL", field: "jobPostUrl" },
        { status: 400 }
      );
    }
    if (jobPostUrl.length > MAX_URL_LENGTH) {
      return NextResponse.json(
        { error: `Job post link must be at most ${MAX_URL_LENGTH} characters`, field: "jobPostUrl" },
        { status: 400 }
      );
    }
  }

  let status: ApplicationStatus = "PRE_APPLICATION";
  if (body.status !== undefined && body.status !== null) {
    if (
      typeof body.status !== "string" ||
      !VALID_STATUSES.includes(body.status as ApplicationStatus)
    ) {
      return NextResponse.json({ error: "Invalid status", field: "status" }, { status: 400 });
    }
    status = body.status as ApplicationStatus;
  }

  const noteContent = typeof body.noteContent === "string" ? body.noteContent.trim() : "";
  if (noteContent.length > MAX_NOTE_LENGTH) {
    return NextResponse.json(
      { error: `Note must be at most ${MAX_NOTE_LENGTH} characters`, field: "noteContent" },
      { status: 400 }
    );
  }

  const now = new Date();
  try {
    const created = await prisma.$transaction(async (tx) => {
      const company = await tx.company.findUnique({
        where: { id: companyId },
        select: { id: true },
      });
      if (!company) return null;
      const application = await tx.application.create({
        data: {
          positionTitle,
          jobPostUrl,
          status,
          companyId,
          createdAt: now,
          updatedAt: now,
          notes: noteContent
            ? { create: { content: noteContent, createdAt: now, updatedAt: now } }
            : undefined,
        },
        include: APPLICATION_INCLUDE,
      });
      return application;
    });
    if (!created) {
      return NextResponse.json({ error: "Company not found", field: "companyId" }, { status: 404 });
    }
    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create application" }, { status: 500 });
  }
}
