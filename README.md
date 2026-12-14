# Job Application Tracker

A single-page web app for **job seekers who apply to a lot of jobs** and want one centralized, convenient place to track them all. Log every application with its company, position, status and notes, then manage the whole pipeline from one sortable, filterable table — instead of a messy spreadsheet.

Built with Next.js (App Router) + TypeScript, Prisma ORM and PostgreSQL, running entirely in Docker.

## Features

- **Application table** — company (with logo), industry, position (linked to the job post when available), status, created/updated dates. Every column title sorts; every column has an Excel-style filter button.
- **Filters** — multiselect (with Select all / Clear all) for company, industry and status; single-calendar date-range pickers for Created and Updated.
- **Row highlighting** — each row is tinted with its status color (Reject red, Pre-Application purple, Applied blue, Initial Call orange, Interview yellow, Offer green, Ghosted gray).
- **Application modal** — click a row to view/edit details, edit the position title, manage notes (add / edit / delete), change status, or delete the application.
- **Add application** — with a built-in "New company" sub-form (name, industry, webpage, logo with live Google-favicon preview) and a nested "New industry" sub-form.
- **Companies & Industries manager** — edit or delete companies and industries; linked applications/companies are safely transferred to another company/industry instead of being orphaned.
- **Offer celebration** — confetti fireworks + a minions GIF when an application lands an Offer.

## Primary workflows

### 1. Create a new application
Click **+ Add application** in the header. Pick a **Company** (required), type the **Position** (required), optionally paste the **Job post link**, pick a **Status** (defaults to Pre-Application) and add an optional **First note**. Submit with **Add application**.
*Re-create:* the new row appears at the top of the table (default sort: Created ↓) and `GET /api/applications` includes it. The API rejects unknown companies, empty positions, non-http(s) links and invalid statuses with a field-tagged error, e.g. `curl -X POST /api/applications -d '{"companyId": 1, "positionTitle": "Engineer", "status": "BOGUS"}'` → `400 {"error":"Invalid status","field":"status"}`.

### 2. Create a new company while creating an application
In the add-application modal, next to the **Company** dropdown click **New**. A boxed sub-form opens: enter **Name***, pick **Industry***, optionally paste **Webpage link** and **Logo link**. After 0.5s of typing, the logo is auto-filled from a Google favicon URL (derived from the webpage) and shown as a live preview — or you get "Logo not available at this link" if it doesn't resolve. Click **Create company**: the dropdown refreshes and the new company is auto-selected. Cancel/Close/Escape dismisses the sub-form.
*Re-create:* the company is immediately available in every company dropdown and `GET /api/meta`.

### 3. Create a new industry while creating a company
Inside the new-company sub-form, next to the **Industry** dropdown click **New** (amber box). Type the industry **Name*** and click **Create industry** — the dropdown refreshes with the new industry pre-selected. Cancel/Close/Escape dismisses it.
*Re-create:* visible in `GET /api/meta` industries; duplicates are rejected (409).

### 4. Add a note to an existing application
Click any table row to open the application modal, type in the note field at the bottom of the notes list and press **Add note** (the application's Updated timestamp bumps).
*Re-create:* the note appears at the top of the list (notes are newest-first); `POST /api/applications/[id]/notes`.

### 5. Update a note
In the application modal, click a note's **✎**, edit the text (Cmd/Ctrl+Enter also saves) and confirm with **✓**. The note gets an "(edited at …)" tag.
*Re-create:* `PATCH /api/notes/[id]`; the edited-at tag appears because `updatedAt ≠ createdAt`.

### 6. Update an application's position title
In the application modal, click the **✎** next to **Position**, edit (Cmd/Ctrl+Enter saves), confirm with **✓**. The table updates live.
*Re-create:* `PATCH /api/applications/[id]` with `{"positionTitle": "..."}`; blank titles are rejected.

### 7. Update details of a company
Open **Companies & Industries**, select a company in the **Companies** section and click **Edit**. Change **Name***, **Industry***, **Logo link** or **Webpage link** (logo shows the same live preview) and click **Save**.
*Re-create:* details refresh in the modal, all dropdowns (via `GET /api/meta`) and the main table without a page reload. Renaming to an existing company is rejected (409, shown under Name).

### 8. Update the name of an industry
In **Companies & Industries → Industries**, select an industry, click **Edit**, change **Name*** and **Save**.
*Re-create:* the table's Industry column updates live; duplicates are rejected (409, shown under Name).

### 9. Delete a note
In the application modal, click a note's **✕**. An inline confirmation ("Delete this note?" with **No** / **Yes, delete**) replaces the note's actions — no accidental deletes. Confirm to delete.
*Re-create:* `DELETE /api/notes/[id]`; the note disappears from the list.

### 10. Delete an application
At the bottom of the application modal click **Delete application**, then confirm **Yes, delete**. The application and all its notes are removed.
*Re-create:* `DELETE /api/applications/[id]` → `204`; repeating returns `404`; the row leaves the table.

### 11. Delete a company and transfer its applications
For merged duplicates (e.g. "NVIDIA" and "NVIDIA Corp"): in **Companies & Industries → Companies** select the company to remove and click **Delete company**. If it has linked applications, they are **all listed** and you must choose the **transfer-to company** — confirm with **Yes, transfer & delete**. Companies without applications delete with a plain confirmation.
*Re-create:* `DELETE /api/companies/[id]?transferTo=<otherCompanyId>` → `204` moves every application (check via `GET /api/companies/[otherId]`); omitting `transferTo` when applications exist returns `400`; transferring to itself returns `400`.

### 12. Delete an industry and transfer its companies
Same machinery for industries: in **Industries**, select the one to remove and click **Delete industry**. If companies are linked, they are listed and you must pick the **transfer-to industry** before confirming.
*Re-create:* `DELETE /api/industries/[id]?transferTo=<otherIndustryId>` → `204` re-parents all companies; missing/self transfer returns `400`.

### 13. Browse the table
The central table shows every application: company (logo, webpage link), industry, position (linked to the job post when present), status, and created/updated dates. Rows are tinted with their status color (Reject red, Pre-Application purple, Applied blue, Initial Call orange, Interview yellow, Offer green, Ghosted gray); hovering deepens the tint. The page is viewport-locked — only the table scrolls, and all rows are shown (no pagination).
*Re-create:* `GET /api/applications` returns the full list plus a `total`; the header shows the same count.

### 14. View an application's details
Click a row to open the modal: company (logo, webpage link), industry, position (linked to the job post when present), status dropdown, created/updated timestamps, and the notes list (newest first, with edited tags). Close via **×**, Escape or the backdrop.

### 15. Filter the table
Each column (Company, Industry, Status, Created, Updated) has a **▼** button that opens a filter panel:
- **Company / Industry / Status:** a multiselect checklist with **Select all** and **Clear all**; checked rows narrow the table (combining filters ANDs them together). The button stays highlighted while a filter is active.
- **Created / Updated:** a **single calendar** for range picking — first click sets the start, second click the end (reversed picks auto-swap), in-between days are shaded, ‹ › move months, **Clear** resets.
- Close panels with Escape or an outside click.
*Re-create:* filters are multi-value query params: `GET /api/applications?statuses=APPLIED,OFFER&industryIds=1,2&companyIds=5&createdFrom=2026-05-01&createdTo=2026-05-31`.

### 16. Sort the table
Click any column title — Company, Industry, Position, Status, Created, Updated — to sort by it (descending first); click the same title again to flip ↑/↓. The active column shows the direction arrow. Status sorts in pipeline order (Pre-Application → … → Ghosted).
*Re-create:* `GET /api/applications?sortBy=<company|industry|position|status|createdAt|updatedAt>&sortOrder=<asc|desc>`; unknown fields fall back to `createdAt`.

## Data model

Industry 1—* Company 1—* Application 1—* Note, with `Application.status` as a PostgreSQL enum:

![Entity relationship diagram](docs/erd.svg)

## Architecture

The client (browser) talks to the Next.js server inside the `app` container; API routes go through Prisma Client to PostgreSQL in the `db` container, with data persisted in the `postgres_data` volume:

![System architecture diagram](docs/architecture.svg)

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) with Docker Compose (v2)
- [Node.js](https://nodejs.org/) 20+ and npm (for Prisma migrations, seeding, linting and local dev)
- No database installation needed — PostgreSQL runs in Docker.

## Setup

```bash
# 1. Clone the repository
git clone https://github.com/sevgicosan/Final_Project_Job_Application_Tracker_Public.git
cd Final_Project_Job_Application_Tracker

# 2. Install dependencies
npm install

# 3. Configure the environment
cp .env.example .env
#    .env (see .env.example) must contain:
#    DATABASE_URL="postgresql://postgres:postgres@localhost:5433/jobtracker?schema=public"

# 4. Start PostgreSQL and the app
docker compose up -d --build
```

The database persists its data in the `postgres_data` Docker volume, so your tracker survives restarts.

Host ports are **3001** (app) and **5433** (PostgreSQL) to avoid clashing with common local defaults.

## Environment variables

All credentials and connection settings are provided through environment variables — there is no other configuration file.

**In `docker-compose.yml` (applied to the containers):**

| Service | Variable | Default | Purpose |
|---|---|---|---|
| `db` | `POSTGRES_USER` | `postgres` | PostgreSQL superuser name |
| `db` | `POSTGRES_PASSWORD` | `postgres` | Superuser password |
| `db` | `POSTGRES_DB` | `jobtracker` | Database created on first start |
| `app` | `DATABASE_URL` | `postgresql://postgres:postgres@db:5432/jobtracker?schema=public` | Prisma connection string (host `db` = the compose service name, port `5432` = internal container port) |

**In `.env` (used by the Prisma CLI on the host — migrations, seeding; created by copying [`.env.example`](./.env.example)):**

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5433/jobtracker?schema=public` | Same database via the host port mapping (`5433`) |

**How to update them:**

1. Edit the values in `docker-compose.yml` (and keep `.env` in sync — the host port is `5433`, the container port is `5432`).
2. Recreate the containers so the new environment is picked up:
   ```bash
   docker compose up -d --build
   ```
3. ⚠️ `POSTGRES_USER`, `POSTGRES_PASSWORD` and `POSTGRES_DB` only take effect when the `postgres_data` volume is **first initialized**. If the volume already exists, either change the password inside PostgreSQL directly, or reset everything (⚠️ **deletes all tracked data**):
   ```bash
   docker compose down -v
   docker compose up -d --build
   npx prisma migrate dev
   npx prisma db seed
   ```

### Verifying data persistence after a restart

All data lives in the `postgres_data` named volume, so a normal stop/start keeps everything:

1. Note the current row count in the header (or `curl http://localhost:3001/api/applications` and check `total`). Optionally add a distinctive entry first — e.g. an application for a company like **280 Earth** (its logo auto-populates from `https://www.google.com/s2/favicons?domain=280earth.com&sz=256`).
2. Stop the stack:
   ```bash
   docker compose down
   ```
   Containers are removed, but the volume is not.
3. Start it again and wait a few seconds for the app to boot:
   ```bash
   docker compose up -d
   ```
4. Re-open `http://localhost:3001` — the 280 Earth application (and every other row, note, company and industry) is still there and the header count is unchanged.

Only `docker compose down -v` (or deleting the volume) erases data — see the warning in **Environment variables** above.

## Database migrations & seeding

```bash
# Apply migrations (creates the schema on first run)
npx prisma migrate dev

# Seed the database from prisma/seed-data.json
npx prisma db seed
```

Seeding is idempotent — applications are matched by company + position + creation date, so re-running never duplicates rows.

## Open the app

- Application: **http://localhost:3001**
- Health check: http://localhost:3001/api/health

## Stopping the application

```bash
docker compose down            # stop containers (data volume is kept)
docker compose down -v         # stop AND delete all tracked data
```

## Linting & building

```bash
npm run lint    # ESLint
npm run build   # production build
```

`docker compose up -d --build` rebuilds the app image with your latest code.

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | DB connectivity check |
| GET | `/api/meta` | Industries, companies, statuses (dropdown data) |
| GET | `/api/applications` | List + filter (multi-value) + sort |
| POST | `/api/applications` | Create application (optional first note) |
| PATCH | `/api/applications/[id]` | Update status / position title |
| DELETE | `/api/applications/[id]` | Delete application + notes |
| POST | `/api/applications/[id]/notes` | Add note |
| PATCH | `/api/notes/[id]` | Edit note |
| DELETE | `/api/notes/[id]` | Delete note |
| GET | `/api/companies/[id]` | Company details + linked applications |
| PATCH | `/api/companies/[id]` | Update company |
| DELETE | `/api/companies/[id]?transferTo=` | Delete company, transferring applications |
| POST | `/api/companies` | Create company |
| GET | `/api/industries/[id]` | Industry details + linked companies |
| PATCH | `/api/industries/[id]` | Update industry |
| DELETE | `/api/industries/[id]?transferTo=` | Delete industry, transferring companies |
| POST | `/api/industries` | Create industry |

All write endpoints return field-tagged validation errors (`{ error, field }`), which the UI renders as red text under the offending form field. Malformed request bodies (invalid JSON, `null`, arrays or strings) are rejected with `400 "Request body must be a JSON object"`, and invalid filter dates (e.g. `createdFrom=2026-99-99` or `2026-02-30`) return `400` naming the offending query parameter.

## Development history

This project was built with **Viber**, an AI-assisted coding assistant. The complete session history — every feature, migration, refactor and debugging step that produced this application — is captured in [`viber-coder.json`](./viber-coder.json) at the project root.

## License

[MIT](./LICENSE) © 2026 sevgicosansenbaslar
