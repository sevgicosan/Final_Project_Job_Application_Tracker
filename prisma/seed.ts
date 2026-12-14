import { readFileSync } from "node:fs";
import path from "node:path";
import { PrismaClient, ApplicationStatus } from "@prisma/client";

const prisma = new PrismaClient();

type SeedCompany = {
  name: string;
  webpageUrl: string | null;
  logoUrl: string | null;
  industry: string;
};

type SeedApplication = {
  company: string;
  positionTitle: string;
  jobPostUrl: string | null;
  status: ApplicationStatus;
  date: string;
  notes: string[];
};

type SeedData = {
  industries: { name: string }[];
  companies: SeedCompany[];
  applications: SeedApplication[];
};

async function main() {
  const data: SeedData = JSON.parse(
    readFileSync(path.join(__dirname, "seed-data.json"), "utf-8")
  );

  for (const { name } of data.industries) {
    await prisma.industry.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  for (const c of data.companies) {
    const industry = await prisma.industry.findUniqueOrThrow({
      where: { name: c.industry },
    });
    await prisma.company.upsert({
      where: { name: c.name },
      update: {},
      create: {
        name: c.name,
        webpageUrl: c.webpageUrl,
        logoUrl: c.logoUrl,
        industryId: industry.id,
      },
    });
  }

  let created = 0;
  let existing = 0;
  for (const a of data.applications) {
    const date = new Date(`${a.date}T00:00:00Z`);
    const company = await prisma.company.findUniqueOrThrow({
      where: { name: a.company },
    });
    const match = await prisma.application.findFirst({
      where: {
        companyId: company.id,
        positionTitle: a.positionTitle,
        createdAt: date,
      },
    });
    if (match) {
      existing++;
      continue;
    }
    await prisma.application.create({
      data: {
        positionTitle: a.positionTitle,
        jobPostUrl: a.jobPostUrl,
        status: a.status,
        companyId: company.id,
        createdAt: date,
        updatedAt: date,
        notes: {
          create: a.notes.map((content) => ({ content, createdAt: date, updatedAt: date })),
        },
      },
    });
    created++;
  }

  const [industries, companies, applications, notes] = await Promise.all([
    prisma.industry.count(),
    prisma.company.count(),
    prisma.application.count(),
    prisma.note.count(),
  ]);
  console.log(
    `Seed complete: created ${created} applications (${existing} already existed). Totals: ${industries} industries, ${companies} companies, ${applications} applications, ${notes} notes.`
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
