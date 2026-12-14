import { NextResponse } from "next/server";
import { ApplicationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const [industries, companies] = await Promise.all([
    prisma.industry.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.company.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, industryId: true },
    }),
  ]);
  return NextResponse.json({
    industries,
    companies,
    statuses: Object.values(ApplicationStatus),
  });
}
