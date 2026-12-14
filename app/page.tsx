"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./page.module.css";

type Industry = { id: number; name: string };
type CompanyMeta = { id: number; name: string; industryId: number };
type Meta = { industries: Industry[]; companies: CompanyMeta[]; statuses: string[] };

type NoteRow = { id: number; content: string; createdAt: string; updatedAt: string };

type CompanyDetail = {
  id: number;
  name: string;
  logoUrl: string | null;
  webpageUrl: string | null;
  industryId: number;
  industryName: string;
  applicationCount: number;
  applications: { id: number; positionTitle: string; status: string; createdAt: string }[];
};

type IndustryDetail = {
  id: number;
  name: string;
  companyCount: number;
  companies: { id: number; name: string }[];
};

type ApplicationRow = {
  id: number;
  positionTitle: string;
  status: string;
  jobPostUrl: string | null;
  createdAt: string;
  updatedAt: string;
  company: {
    id: number;
    name: string;
    logoUrl: string | null;
    webpageUrl: string | null;
    industry: { id: number; name: string };
  };
  notes: NoteRow[];
};

type ApplicationsResponse = {
  applications: ApplicationRow[];
  total: number;
};

const STATUS_LABELS: Record<string, string> = {
  PRE_APPLICATION: "Pre-Application",
  APPLIED: "Applied",
  INITIAL_CALL: "Initial Call",
  INTERVIEW: "Interview",
  OFFER: "Offer",
  REJECT: "Reject",
  GHOSTED: "Ghosted",
};

const ROW_STATUS_CLASSES: Record<string, string> = {
  PRE_APPLICATION: "rowPreApplication",
  APPLIED: "rowApplied",
  INITIAL_CALL: "rowInitialCall",
  INTERVIEW: "rowInterview",
  OFFER: "rowOffer",
  REJECT: "rowReject",
  GHOSTED: "rowGhosted",
};

const CONFETTI_COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#ec4899", "#7c3aed", "#ef4444"];

const FIREWORKS_DURATION = 3000;

function fireConfetti() {
  if (typeof window === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.style.cssText =
    "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:100";
  document.body.appendChild(canvas);
  const maybeCtx = canvas.getContext("2d");
  if (!maybeCtx) {
    canvas.remove();
    return;
  }
  const ctx = maybeCtx;
  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.scale(dpr, dpr);

  type Particle = {
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    rot: number;
    vr: number;
    life: number;
    maxLife: number;
  };
  const particles: Particle[] = [];

  const burst = () => {
    const x = w * (0.12 + Math.random() * 0.76);
    const y = h * (0.1 + Math.random() * 0.38);
    const hue = CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)];
    const n = 80 + Math.floor(Math.random() * 40);
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.3;
      const v = 4 + Math.random() * 5.5;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: 5 + Math.random() * 6,
        color: Math.random() < 0.5 ? hue : CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.3,
        life: 0,
        maxLife: 95 + Math.random() * 50,
      });
    }
  };

  burst();
  const burstTimers: ReturnType<typeof setTimeout>[] = [];
  for (let t = 350; t < FIREWORKS_DURATION - 200; t += 350) {
    burstTimers.push(setTimeout(burst, t));
  }

  const start = performance.now();
  let raf = 0;
  function frame(now: number) {
    const t = now - start;
    ctx.clearRect(0, 0, w, h);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += 1;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 0.07;
      p.vx *= 0.988;
      p.vy *= 0.988;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    if (t < FIREWORKS_DURATION) raf = requestAnimationFrame(frame);
    else {
      cancelAnimationFrame(raf);
      burstTimers.forEach(clearTimeout);
      canvas.remove();
    }
  }
  raf = requestAnimationFrame(frame);
}

type DateRange = { start: string | null; end: string | null };

function toIso(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function dayToUtcInstant(date: string, endOfDay: boolean) {
  const [y, m, d] = date.split("-").map(Number);
  return endOfDay
    ? new Date(y, m - 1, d, 23, 59, 59, 999).toISOString()
    : new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
}

function formatDay(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function RangeCalendar({
  range,
  onPick,
  cursor,
  setCursor,
}: {
  range: DateRange;
  onPick: (iso: string) => void;
  cursor: { y: number; m: number };
  setCursor: (c: { y: number; m: number }) => void;
}) {
  const monthName = new Date(cursor.y, cursor.m, 1).toLocaleString(undefined, {
    month: "long",
    year: "numeric",
  });
  const firstWeekday = new Date(cursor.y, cursor.m, 1).getDay();
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  const todayIso = toIso(
    new Date().getFullYear(),
    new Date().getMonth(),
    new Date().getDate()
  );
  return (
    <div className={styles.cal}>
      <div className={styles.calHead}>
        <button
          type="button"
          className={styles.calNav}
          onClick={() =>
            setCursor(cursor.m === 0 ? { y: cursor.y - 1, m: 11 } : { y: cursor.y, m: cursor.m - 1 })
          }
          aria-label="Previous month"
        >
          ‹
        </button>
        <span className={styles.calMonth}>{monthName}</span>
        <button
          type="button"
          className={styles.calNav}
          onClick={() =>
            setCursor(cursor.m === 11 ? { y: cursor.y + 1, m: 0 } : { y: cursor.y, m: cursor.m + 1 })
          }
          aria-label="Next month"
        >
          ›
        </button>
      </div>
      <div className={styles.calGrid}>
        {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
          <span key={d} className={styles.calWeekday}>
            {d}
          </span>
        ))}
        {cells.map((d, idx) => {
          if (d === null) return <span key={`e${idx}`} />;
          const iso = toIso(cursor.y, cursor.m, d);
          const isStart = range.start === iso;
          const isEnd = range.end === iso;
          const inRange =
            range.start !== null &&
            range.end !== null &&
            iso > range.start &&
            iso < range.end;
          return (
            <button
              key={iso}
              type="button"
              className={`${styles.calDay}${isStart || isEnd ? ` ${styles.calDayEdge}` : ""}${
                inRange ? ` ${styles.calDayInRange}` : ""
              }${iso === todayIso && !isStart && !isEnd ? ` ${styles.calDayToday}` : ""}`}
              onClick={() => onPick(iso)}
            >
              {d}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function isHttpUrl(value: string): boolean {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function faviconUrl(domain: string) {
  return `https://www.google.com/s2/favicons?domain=${domain}&sz=256`;
}

function extractDomain(input: string): string | null {
  try {
    const u = new URL(input.includes("://") ? input : `https://${input}`);
    return u.hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export default function Home() {
  const [meta, setMeta] = useState<Meta | null>(null);
  const [data, setData] = useState<ApplicationsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<ApplicationRow | null>(null);

  const [filterIndustries, setFilterIndustries] = useState<number[]>([]);
  const [filterCompanies, setFilterCompanies] = useState<number[]>([]);
  const [filterStatuses, setFilterStatuses] = useState<string[]>([]);
  const [createdRange, setCreatedRange] = useState<DateRange>({ start: null, end: null });
  const [updatedRange, setUpdatedRange] = useState<DateRange>({ start: null, end: null });
  const [sortBy, setSortBy] = useState<string>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const [filterPos, setFilterPos] = useState<{ top: number; left: number } | null>(null);
  const [calCursor, setCalCursor] = useState<{ y: number; m: number } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [noteText, setNoteText] = useState("");
  const [addingNote, setAddingNote] = useState(false);
  const [noteError, setNoteError] = useState<string | null>(null);
  const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
  const [editText, setEditText] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newCompanyId, setNewCompanyId] = useState("");
  const [newPosition, setNewPosition] = useState("");
  const [newJobUrl, setNewJobUrl] = useState("");
  const [newStatus, setNewStatus] = useState<string>("PRE_APPLICATION");
  const [newNote, setNewNote] = useState("");
  const [addingApp, setAddingApp] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [addFieldErrors, setAddFieldErrors] = useState<{
    companyId?: string;
    positionTitle?: string;
    jobPostUrl?: string;
    status?: string;
  }>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingApp, setDeletingApp] = useState(false);
  const [editingPosition, setEditingPosition] = useState(false);
  const [positionText, setPositionText] = useState("");
  const [savingPosition, setSavingPosition] = useState(false);
  const [showNewCompany, setShowNewCompany] = useState(false);
  const [ncName, setNcName] = useState("");
  const [ncIndustryId, setNcIndustryId] = useState("");
  const [ncLogoUrl, setNcLogoUrl] = useState("");
  const [ncWebpageUrl, setNcWebpageUrl] = useState("");
  const [creatingCompany, setCreatingCompany] = useState(false);
  const [newCompanyError, setNewCompanyError] = useState<string | null>(null);
  const [ncFieldErrors, setNcFieldErrors] = useState<{
    name?: string;
    industryId?: string;
    logoUrl?: string;
    webpageUrl?: string;
  }>({});
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoError, setLogoError] = useState(false);
  const [logoChecking, setLogoChecking] = useState(false);
  const logoAutoRef = useRef(false);
  const [confirmNoteDeleteId, setConfirmNoteDeleteId] = useState<number | null>(null);
  const [deletingNote, setDeletingNote] = useState(false);
  const [showOfferGif, setShowOfferGif] = useState(false);
  const offerGifTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backdropMouseDownRef = useRef(false);
  const [showNewIndustry, setShowNewIndustry] = useState(false);
  const [niName, setNiName] = useState("");
  const [creatingIndustry, setCreatingIndustry] = useState(false);
  const [newIndustryError, setNewIndustryError] = useState<string | null>(null);
  const [showMngModal, setShowMngModal] = useState(false);
  const [mngCompanyId, setMngCompanyId] = useState("");
  const [companyDetail, setCompanyDetail] = useState<CompanyDetail | null>(null);
  const [editingCompany, setEditingCompany] = useState(false);
  const [ecName, setEcName] = useState("");
  const [ecLogoUrl, setEcLogoUrl] = useState("");
  const [ecWebpageUrl, setEcWebpageUrl] = useState("");
  const [ecIndustryId, setEcIndustryId] = useState("");
  const [ecLogoPreview, setEcLogoPreview] = useState<string | null>(null);
  const [ecLogoError, setEcLogoError] = useState(false);
  const [ecLogoChecking, setEcLogoChecking] = useState(false);
  const ecLogoAutoRef = useRef(false);
  const [savingCompany, setSavingCompany] = useState(false);
  const [confirmCompanyDelete, setConfirmCompanyDelete] = useState(false);
  const [deletingCompany, setDeletingCompany] = useState(false);
  const [transferCompanyId, setTransferCompanyId] = useState("");
  const [companyError, setCompanyError] = useState<string | null>(null);
  const [ecFieldErrors, setEcFieldErrors] = useState<{
    name?: string;
    industryId?: string;
    logoUrl?: string;
    webpageUrl?: string;
  }>({});
  const [mngIndustryId, setMngIndustryId] = useState("");
  const [industryDetail, setIndustryDetail] = useState<IndustryDetail | null>(null);
  const [editingIndustry, setEditingIndustry] = useState(false);
  const [eiName, setEiName] = useState("");
  const [savingIndustry, setSavingIndustry] = useState(false);
  const [confirmIndustryDelete, setConfirmIndustryDelete] = useState(false);
  const [deletingIndustry, setDeletingIndustry] = useState(false);
  const [transferIndustryId, setTransferIndustryId] = useState("");
  const [industryError, setIndustryError] = useState<string | null>(null);

  useEffect(() => {
    if (!selected && !showAddModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (openFilter) {
        setOpenFilter(null);
      } else if (editingPosition) {
        setEditingPosition(false);
        setPositionText("");
      } else if (showNewIndustry) {
        setShowNewIndustry(false);
        setNiName("");
        setNewIndustryError(null);
      } else if (showNewCompany) {
        setShowNewCompany(false);
        setNewCompanyError(null);
        setLogoPreview(null);
        setLogoError(false);
        setLogoChecking(false);
        setNcFieldErrors({});
        setShowNewIndustry(false);
        setNiName("");
        setNewIndustryError(null);
      } else if (editingNoteId !== null) {
        setEditingNoteId(null);
        setEditText("");
      } else if (showMngModal) {
        closeMngModal();
      } else if (showAddModal) {
        setShowAddModal(false);
      } else {
        setSelected(null);
        setConfirmDelete(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, editingNoteId, showAddModal, editingPosition, showNewCompany, showNewIndustry, showMngModal, openFilter]);

  useEffect(() => {
    if (!showNewCompany) return;
    const t = setTimeout(() => {
      let url = ncLogoUrl.trim();
      if (!url || logoAutoRef.current) {
        const web = ncWebpageUrl.trim();
        const domain = web ? extractDomain(web) : null;
        if (!domain) {
          if (logoAutoRef.current && url) setNcLogoUrl("");
          setLogoPreview(null);
          setLogoError(false);
          setLogoChecking(false);
          return;
        }
        url = faviconUrl(domain);
        logoAutoRef.current = true;
        if (url !== ncLogoUrl) setNcLogoUrl(url);
      }
      if (!logoAutoRef.current && !isHttpUrl(url)) {
        setLogoPreview(null);
        setLogoError(false);
        setLogoChecking(false);
        return;
      }
      setLogoChecking(true);
      const img = new Image();
      img.onload = () => {
        setLogoPreview(url);
        setLogoError(false);
        setLogoChecking(false);
      };
      img.onerror = () => {
        setLogoPreview(null);
        setLogoError(true);
        setLogoChecking(false);
      };
      img.src = url;
    }, 500);
    return () => clearTimeout(t);
  }, [showNewCompany, ncLogoUrl, ncWebpageUrl]);

  useEffect(() => {
    if (!showMngModal || !editingCompany) return;
    const t = setTimeout(() => {
      let url = ecLogoUrl.trim();
      if (!url || ecLogoAutoRef.current) {
        const web = ecWebpageUrl.trim();
        const domain = web ? extractDomain(web) : null;
        if (!domain) {
          if (ecLogoAutoRef.current && url) setEcLogoUrl("");
          setEcLogoPreview(null);
          setEcLogoError(false);
          setEcLogoChecking(false);
          return;
        }
        url = faviconUrl(domain);
        ecLogoAutoRef.current = true;
        if (url !== ecLogoUrl) setEcLogoUrl(url);
      }
      if (!ecLogoAutoRef.current && !isHttpUrl(url)) {
        setEcLogoPreview(null);
        setEcLogoError(false);
        setEcLogoChecking(false);
        return;
      }
      setEcLogoChecking(true);
      const img = new Image();
      img.onload = () => {
        setEcLogoPreview(url);
        setEcLogoError(false);
        setEcLogoChecking(false);
      };
      img.onerror = () => {
        setEcLogoPreview(null);
        setEcLogoError(true);
        setEcLogoChecking(false);
      };
      img.src = url;
    }, 500);
    return () => clearTimeout(t);
  }, [showMngModal, editingCompany, ecLogoUrl, ecWebpageUrl]);

  async function refreshMeta() {
    const res = await fetch("/api/meta");
    if (!res.ok) throw new Error(`Meta request failed (${res.status})`);
    return (await res.json()) as Meta;
  }

  useEffect(() => {
    refreshMeta()
      .then(setMeta)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : "Failed to load filters")
      );
    return () => {
      if (offerGifTimer.current) clearTimeout(offerGifTimer.current);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ sortBy, sortOrder });
    if (filterIndustries.length) params.set("industryIds", filterIndustries.join(","));
    if (filterCompanies.length) params.set("companyIds", filterCompanies.join(","));
    if (filterStatuses.length) params.set("statuses", filterStatuses.join(","));
    if (createdRange.start) params.set("createdFrom", dayToUtcInstant(createdRange.start, false));
    if (createdRange.end) params.set("createdTo", dayToUtcInstant(createdRange.end, true));
    if (updatedRange.start) params.set("updatedFrom", dayToUtcInstant(updatedRange.start, false));
    if (updatedRange.end) params.set("updatedTo", dayToUtcInstant(updatedRange.end, true));

    fetch(`/api/applications?${params.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed (${res.status})`);
        return res.json() as Promise<ApplicationsResponse>;
      })
      .then((result) => {
        setData(result);
        setError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load applications");
      });

    return () => controller.abort();
  }, [
    filterIndustries,
    filterCompanies,
    filterStatuses,
    createdRange,
    updatedRange,
    sortBy,
    sortOrder,
    refreshKey,
  ]);

  function formatNoteDate(iso: string): string {
    return new Date(iso).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  async function addNote() {
    if (!selected) return;
    const content = noteText.trim();
    if (!content) return;
    setAddingNote(true);
    setNoteError(null);
    try {
      const res = await fetch(`/api/applications/${selected.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Failed to add note (${res.status})`);
      }
      const updated = (await res.json()) as ApplicationRow;
      setSelected(updated);
      setNoteText("");
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setNoteError(err instanceof Error ? err.message : "Failed to add note");
    } finally {
      setAddingNote(false);
    }
  }

  async function noteAction(noteId: number, method: "PATCH" | "DELETE", content?: string) {
    setSavingNote(true);
    setNoteError(null);
    try {
      const res = await fetch(`/api/notes/${noteId}`, {
        method,
        headers: method === "PATCH" ? { "Content-Type": "application/json" } : undefined,
        body: method === "PATCH" ? JSON.stringify({ content }) : undefined,
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Failed to ${method === "PATCH" ? "update" : "delete"} note (${res.status})`);
      }
      const updated = (await res.json()) as ApplicationRow;
      setSelected(updated);
      setRefreshKey((k) => k + 1);
      return true;
    } catch (err: unknown) {
      setNoteError(err instanceof Error ? err.message : "Note request failed");
      return false;
    } finally {
      setSavingNote(false);
    }
  }

  function openAddModal() {
    setNewCompanyId("");
    setNewPosition("");
    setNewJobUrl("");
    setNewStatus("PRE_APPLICATION");
    setNewNote("");
    setAddError(null);
    setShowNewCompany(false);
    setNcName("");
    setNcIndustryId("");
    setNcLogoUrl("");
    setNcWebpageUrl("");
    setNewCompanyError(null);
    setLogoPreview(null);
    setLogoError(false);
    setLogoChecking(false);
    logoAutoRef.current = false;
    setShowNewIndustry(false);
    setNiName("");
    setNewIndustryError(null);
    setShowAddModal(true);
  }

  async function createIndustry() {
    const name = niName.trim();
    if (!name) return;
    setNewIndustryError(null);
    if ((meta?.industries ?? []).some((i) => i.name.toLowerCase() === name.toLowerCase())) {
      setNewIndustryError(`Industry "${name}" already exists`);
      return;
    }
    setCreatingIndustry(true);
    try {
      const res = await fetch("/api/industries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Failed to create industry (${res.status})`);
      }
      const created = (await res.json()) as Industry;
      const fresh = await refreshMeta();
      setMeta(fresh);
      setNcIndustryId(String(created.id));
      setShowNewIndustry(false);
      setNiName("");
    } catch (err: unknown) {
      setNewIndustryError(err instanceof Error ? err.message : "Failed to create industry");
    } finally {
      setCreatingIndustry(false);
    }
  }

  async function createCompany() {
    const name = ncName.trim();
    setNewCompanyError(null);
    const errs: { name?: string; industryId?: string; logoUrl?: string; webpageUrl?: string } = {};
    if (!name) errs.name = "Company name is required";
    else if ((meta?.companies ?? []).some((c) => c.name.toLowerCase() === name.toLowerCase()))
      errs.name = `Company "${name}" already exists`;
    if (!ncIndustryId || !(meta?.industries ?? []).some((i) => String(i.id) === ncIndustryId))
      errs.industryId = "Select an industry";
    if (ncLogoUrl.trim() && !isHttpUrl(ncLogoUrl.trim()))
      errs.logoUrl = "Enter a valid http(s) link";
    if (ncWebpageUrl.trim() && !isHttpUrl(ncWebpageUrl.trim()))
      errs.webpageUrl = "Enter a valid http(s) link";
    setNcFieldErrors(errs);
    if (Object.keys(errs).length) return;
    setCreatingCompany(true);
    try {
      const res = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          industryId: Number(ncIndustryId),
          logoUrl: ncLogoUrl.trim() || null,
          webpageUrl: ncWebpageUrl.trim() || null,
        }),
      });
      if (!res.ok) {
        const body = (await res
          .json()
          .catch(() => null)) as { error?: string; field?: string } | null;
        const msg = body?.error ?? `Failed to create company (${res.status})`;
        if (body?.field) {
          const key = body.field as keyof typeof errs;
          setNcFieldErrors({ [key]: msg });
          return;
        }
        throw new Error(msg);
      }
      const created = (await res.json()) as CompanyMeta;
      const fresh = await refreshMeta();
      setMeta(fresh);
      setNewCompanyId(String(created.id));
      setShowNewCompany(false);
      setNcName("");
      setNcIndustryId("");
      setNcLogoUrl("");
      setNcWebpageUrl("");
      setLogoPreview(null);
      setLogoError(false);
      setLogoChecking(false);
      setShowNewIndustry(false);
      setNiName("");
      setNewIndustryError(null);
      setNcFieldErrors({});
    } catch (err: unknown) {
      setNewCompanyError(err instanceof Error ? err.message : "Failed to create company");
    } finally {
      setCreatingCompany(false);
    }
  }

  async function addApplication() {
    const positionTitle = newPosition.trim();
    const errs: {
      companyId?: string;
      positionTitle?: string;
      jobPostUrl?: string;
      status?: string;
    } = {};
    if (!newCompanyId || !(meta?.companies ?? []).some((c) => String(c.id) === newCompanyId))
      errs.companyId = "Select a valid company";
    if (!positionTitle) errs.positionTitle = "Position is required";
    if (newJobUrl.trim() && !isHttpUrl(newJobUrl.trim()))
      errs.jobPostUrl = "Enter a valid http(s) link";
    if (!(meta?.statuses ?? []).includes(newStatus)) errs.status = "Select a valid status";
    setAddFieldErrors(errs);
    if (Object.keys(errs).length) return;
    setAddingApp(true);
    setAddError(null);
    try {
      const res = await fetch("/api/applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          companyId: Number(newCompanyId),
          positionTitle,
          jobPostUrl: newJobUrl.trim() || null,
          status: newStatus,
          noteContent: newNote.trim() || null,
        }),
      });
      if (!res.ok) {
        const body = (await res
          .json()
          .catch(() => null)) as { error?: string; field?: string } | null;
        const msg = body?.error ?? `Failed to create application (${res.status})`;
        if (body?.field) {
          const key = body.field as keyof typeof errs;
          setAddFieldErrors({ [key]: msg });
          return;
        }
        throw new Error(msg);
      }
      setShowAddModal(false);
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setAddError(err instanceof Error ? err.message : "Failed to create application");
    } finally {
      setAddingApp(false);
    }
  }

  async function deleteApplication() {
    if (!selected) return;
    setDeletingApp(true);
    setNoteError(null);
    try {
      const res = await fetch(`/api/applications/${selected.id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Failed to delete application (${res.status})`);
      }
      setSelected(null);
      setConfirmDelete(false);
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setNoteError(err instanceof Error ? err.message : "Failed to delete application");
    } finally {
      setDeletingApp(false);
    }
  }

  async function updateStatus(
    appId: number,
    status: string,
    prevStatus: string,
    fromModal: boolean
  ) {
    const handleError = (msg: string) => {
      if (fromModal) setNoteError(msg);
      else setError(msg);
    };
    setNoteError(null);
    try {
      const res = await fetch(`/api/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Failed to update status (${res.status})`);
      }
      const updated = (await res.json()) as ApplicationRow;
      if (selected?.id === appId) setSelected(updated);
      if (status === "OFFER" && prevStatus !== "OFFER") {
        fireConfetti();
        setShowOfferGif(true);
        if (offerGifTimer.current) clearTimeout(offerGifTimer.current);
        offerGifTimer.current = setTimeout(() => setShowOfferGif(false), 3000);
      }
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      handleError(err instanceof Error ? err.message : "Failed to update status");
    }
  }

  async function savePositionEdit() {
    if (!selected) return;
    const positionTitle = positionText.trim();
    if (!positionTitle) return;
    setSavingPosition(true);
    setNoteError(null);
    try {
      const res = await fetch(`/api/applications/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ positionTitle }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Failed to update position (${res.status})`);
      }
      const updated = (await res.json()) as ApplicationRow;
      setSelected(updated);
      setEditingPosition(false);
      setPositionText("");
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setNoteError(err instanceof Error ? err.message : "Failed to update position");
    } finally {
      setSavingPosition(false);
    }
  }

  async function saveNoteEdit() {
    if (editingNoteId === null) return;
    const content = editText.trim();
    if (!content) return;
    const ok = await noteAction(editingNoteId, "PATCH", content);
    if (ok) {
      setEditingNoteId(null);
      setEditText("");
    }
  }

  async function deleteNote(noteId: number) {
    setDeletingNote(true);
    const ok = await noteAction(noteId, "DELETE");
    setDeletingNote(false);
    if (ok) {
      setConfirmNoteDeleteId(null);
      if (editingNoteId === noteId) {
        setEditingNoteId(null);
        setEditText("");
      }
    }
  }

  function toggleSort(field: string) {
    if (sortBy === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(field);
      setSortOrder("desc");
    }
  }

  function toggleFilter(name: string, e: React.MouseEvent<HTMLButtonElement>) {
    if (openFilter === name) {
      setOpenFilter(null);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    setFilterPos({
      top: r.bottom + 6,
      left: Math.max(8, Math.min(r.left - 60, window.innerWidth - 330)),
    });
    const base = name === "created" ? createdRange.start : updatedRange.start;
    if (base) {
      const [y, m] = base.split("-").map(Number);
      setCalCursor({ y, m: m - 1 });
    } else {
      const d = new Date();
      setCalCursor({ y: d.getFullYear(), m: d.getMonth() });
    }
    setOpenFilter(name);
  }

  function pickRangeDate(iso: string, range: DateRange, setRange: (r: DateRange) => void) {
    if (!range.start || (range.start && range.end)) {
      setRange({ start: iso, end: null });
    } else if (iso < range.start) {
      setRange({ start: iso, end: range.start });
    } else {
      setRange({ start: range.start, end: iso });
    }
  }

  function openMngModal() {
    setShowAddModal(false);
    setMngCompanyId("");
    setCompanyDetail(null);
    setEditingCompany(false);
    setEcName("");
    setEcLogoUrl("");
    setEcWebpageUrl("");
    setEcIndustryId("");
    setSavingCompany(false);
    setEcLogoPreview(null);
    setEcLogoError(false);
    setEcLogoChecking(false);
    ecLogoAutoRef.current = false;
    setEcFieldErrors({});
    setConfirmCompanyDelete(false);
    setDeletingCompany(false);
    setTransferCompanyId("");
    setCompanyError(null);
    setMngIndustryId("");
    setIndustryDetail(null);
    setEditingIndustry(false);
    setEiName("");
    setSavingIndustry(false);
    setConfirmIndustryDelete(false);
    setDeletingIndustry(false);
    setTransferIndustryId("");
    setIndustryError(null);
    setShowMngModal(true);
  }

  function closeMngModal() {
    setShowMngModal(false);
    setMngCompanyId("");
    setCompanyDetail(null);
    setEditingCompany(false);
    setConfirmCompanyDelete(false);
    setTransferCompanyId("");
    setCompanyError(null);
    setEcFieldErrors({});
    setEcIndustryId("");
    setEcLogoPreview(null);
    setEcLogoError(false);
    setEcLogoChecking(false);
    ecLogoAutoRef.current = false;
    setMngIndustryId("");
    setIndustryDetail(null);
    setEditingIndustry(false);
    setConfirmIndustryDelete(false);
    setTransferIndustryId("");
    setIndustryError(null);
  }

  async function loadCompanyDetail(id: string) {
    setCompanyDetail(null);
    setCompanyError(null);
    if (!id) return;
    try {
      const res = await fetch(`/api/companies/${id}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Failed to load company (${res.status})`);
      }
      setCompanyDetail((await res.json()) as CompanyDetail);
    } catch (err: unknown) {
      setCompanyError(err instanceof Error ? err.message : "Failed to load company");
    }
  }

  function startCompanyEdit() {
    if (!companyDetail) return;
    setEcName(companyDetail.name);
    setEcLogoUrl(companyDetail.logoUrl ?? "");
    setEcWebpageUrl(companyDetail.webpageUrl ?? "");
    setEcIndustryId(String(companyDetail.industryId));
    setEcLogoPreview(null);
    setEcLogoError(false);
    setEcLogoChecking(false);
    ecLogoAutoRef.current = false;
    setCompanyError(null);
    setEcFieldErrors({});
    setConfirmCompanyDelete(false);
    setEditingCompany(true);
  }

  async function saveCompanyEdit() {
    if (!companyDetail) return;
    const name = ecName.trim();
    const errs: { name?: string; industryId?: string; logoUrl?: string; webpageUrl?: string } = {};
    if (!name) errs.name = "Company name is required";
    else if (
      name.toLowerCase() !== companyDetail.name.toLowerCase() &&
      (meta?.companies ?? []).some((c) => c.name.toLowerCase() === name.toLowerCase())
    )
      errs.name = `Company "${name}" already exists`;
    if (!ecIndustryId || !(meta?.industries ?? []).some((i) => String(i.id) === ecIndustryId))
      errs.industryId = "Select a valid industry";
    if (ecLogoUrl.trim() && !isHttpUrl(ecLogoUrl.trim())) errs.logoUrl = "Enter a valid http(s) link";
    if (ecWebpageUrl.trim() && !isHttpUrl(ecWebpageUrl.trim()))
      errs.webpageUrl = "Enter a valid http(s) link";
    setEcFieldErrors(errs);
    if (Object.keys(errs).length) return;
    setSavingCompany(true);
    setCompanyError(null);
    try {
      const res = await fetch(`/api/companies/${companyDetail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          logoUrl: ecLogoUrl.trim() || null,
          webpageUrl: ecWebpageUrl.trim() || null,
          industryId: Number(ecIndustryId),
        }),
      });
      if (!res.ok) {
        const body = (await res
          .json()
          .catch(() => null)) as { error?: string; field?: string } | null;
        const msg = body?.error ?? `Failed to update company (${res.status})`;
        if (body?.field) {
          const key = body.field as keyof typeof errs;
          setEcFieldErrors({ [key]: msg });
          return;
        }
        throw new Error(msg);
      }
      setEditingCompany(false);
      setEcLogoPreview(null);
      setEcLogoError(false);
      setEcLogoChecking(false);
      ecLogoAutoRef.current = false;
      setEcFieldErrors({});
      await refreshMeta().then(setMeta).catch(() => {});
      await loadCompanyDetail(String(companyDetail.id));
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setCompanyError(err instanceof Error ? err.message : "Failed to update company");
    } finally {
      setSavingCompany(false);
    }
  }

  async function deleteCompany() {
    if (!companyDetail) return;
    if (companyDetail.applicationCount > 0 && !transferCompanyId) {
      setCompanyError("Choose a company to transfer the applications to");
      return;
    }
    setDeletingCompany(true);
    setCompanyError(null);
    try {
      const qs =
        companyDetail.applicationCount > 0
          ? `?transferTo=${encodeURIComponent(transferCompanyId)}`
          : "";
      const res = await fetch(`/api/companies/${companyDetail.id}${qs}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Failed to delete company (${res.status})`);
      }
      setConfirmCompanyDelete(false);
      setMngCompanyId("");
      setCompanyDetail(null);
      await refreshMeta().then(setMeta).catch(() => {});
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setCompanyError(err instanceof Error ? err.message : "Failed to delete company");
    } finally {
      setDeletingCompany(false);
    }
  }

  async function loadIndustryDetail(id: string) {
    setIndustryDetail(null);
    setIndustryError(null);
    if (!id) return;
    try {
      const res = await fetch(`/api/industries/${id}`);
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Failed to load industry (${res.status})`);
      }
      setIndustryDetail((await res.json()) as IndustryDetail);
    } catch (err: unknown) {
      setIndustryError(err instanceof Error ? err.message : "Failed to load industry");
    }
  }

  function startIndustryEdit() {
    if (!industryDetail) return;
    setEiName(industryDetail.name);
    setIndustryError(null);
    setConfirmIndustryDelete(false);
    setEditingIndustry(true);
  }

  async function saveIndustryEdit() {
    if (!industryDetail) return;
    const name = eiName.trim();
    setIndustryError(null);
    if (!name) {
      setIndustryError("Industry name is required");
      return;
    }
    if (
      name.toLowerCase() !== industryDetail.name.toLowerCase() &&
      (meta?.industries ?? []).some((i) => i.name.toLowerCase() === name.toLowerCase())
    ) {
      setIndustryError(`Industry "${name}" already exists`);
      return;
    }
    setSavingIndustry(true);
    try {
      const res = await fetch(`/api/industries/${industryDetail.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) {
        const body = (await res
          .json()
          .catch(() => null)) as { error?: string; field?: string } | null;
        const msg = body?.error ?? `Failed to update industry (${res.status})`;
        if (body?.field === "name") {
          setIndustryError(msg);
          return;
        }
        throw new Error(msg);
      }
      setEditingIndustry(false);
      await refreshMeta().then(setMeta).catch(() => {});
      await loadIndustryDetail(String(industryDetail.id));
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setIndustryError(err instanceof Error ? err.message : "Failed to update industry");
    } finally {
      setSavingIndustry(false);
    }
  }

  async function deleteIndustry() {
    if (!industryDetail) return;
    if (industryDetail.companyCount > 0 && !transferIndustryId) {
      setIndustryError("Choose an industry to transfer the companies to");
      return;
    }
    setDeletingIndustry(true);
    setIndustryError(null);
    try {
      const qs =
        industryDetail.companyCount > 0
          ? `?transferTo=${encodeURIComponent(transferIndustryId)}`
          : "";
      const res = await fetch(`/api/industries/${industryDetail.id}${qs}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? `Failed to delete industry (${res.status})`);
      }
      setConfirmIndustryDelete(false);
      setMngIndustryId("");
      setIndustryDetail(null);
      await refreshMeta().then(setMeta).catch(() => {});
      setRefreshKey((k) => k + 1);
    } catch (err: unknown) {
      setIndustryError(err instanceof Error ? err.message : "Failed to delete industry");
    } finally {
      setDeletingIndustry(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerRow}>
          <div>
            <h1 className={styles.title}>Job Application Tracker</h1>
            {data && <p className={styles.count}>{data.total} applications</p>}
          </div>
          <div className={styles.headerActions}>
            <button type="button" className={styles.secondaryButton} onClick={openMngModal}>
              Companies &amp; Industries
            </button>
            <button type="button" className={styles.addButton} onClick={openAddModal}>
              + Add application
            </button>
          </div>
        </div>
      </header>


      {openFilter && (
        <div className={styles.popoverBackdrop} onClick={() => setOpenFilter(null)} />
      )}

      {openFilter && filterPos && calCursor && (
        <div className={styles.filterPanel} style={{ top: filterPos.top, left: filterPos.left }}>
          {openFilter === "company" && (
            <>
              <div className={styles.filterPanelHead}>
                <span className={styles.filterPanelTitle}>Filter companies</span>
                <span>
                  <button
                    type="button"
                    className={styles.filterLink}
                    onClick={() => setFilterCompanies((meta?.companies ?? []).map((c) => c.id))}
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    className={styles.filterLink}
                    onClick={() => setFilterCompanies([])}
                  >
                    Clear all
                  </button>
                </span>
              </div>
              <div className={styles.filterOptions}>
                {(meta?.companies ?? []).map((c) => (
                  <label key={c.id} className={styles.filterOption}>
                    <input
                      type="checkbox"
                      checked={filterCompanies.includes(c.id)}
                      onChange={(e) =>
                        setFilterCompanies((prev) =>
                          e.target.checked ? [...prev, c.id] : prev.filter((x) => x !== c.id)
                        )
                      }
                    />
                    {c.name}
                  </label>
                ))}
              </div>
            </>
          )}

          {openFilter === "industry" && (
            <>
              <div className={styles.filterPanelHead}>
                <span className={styles.filterPanelTitle}>Filter industries</span>
                <span>
                  <button
                    type="button"
                    className={styles.filterLink}
                    onClick={() => setFilterIndustries((meta?.industries ?? []).map((i) => i.id))}
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    className={styles.filterLink}
                    onClick={() => setFilterIndustries([])}
                  >
                    Clear all
                  </button>
                </span>
              </div>
              <div className={styles.filterOptions}>
                {(meta?.industries ?? []).map((i) => (
                  <label key={i.id} className={styles.filterOption}>
                    <input
                      type="checkbox"
                      checked={filterIndustries.includes(i.id)}
                      onChange={(e) =>
                        setFilterIndustries((prev) =>
                          e.target.checked ? [...prev, i.id] : prev.filter((x) => x !== i.id)
                        )
                      }
                    />
                    {i.name}
                  </label>
                ))}
              </div>
            </>
          )}

          {openFilter === "status" && (
            <>
              <div className={styles.filterPanelHead}>
                <span className={styles.filterPanelTitle}>Filter statuses</span>
                <span>
                  <button
                    type="button"
                    className={styles.filterLink}
                    onClick={() => setFilterStatuses(Object.keys(STATUS_LABELS))}
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    className={styles.filterLink}
                    onClick={() => setFilterStatuses([])}
                  >
                    Clear all
                  </button>
                </span>
              </div>
              <div className={styles.filterOptions}>
                {(meta?.statuses ?? []).map((st) => (
                  <label key={st} className={styles.filterOption}>
                    <input
                      type="checkbox"
                      checked={filterStatuses.includes(st)}
                      onChange={(e) =>
                        setFilterStatuses((prev) =>
                          e.target.checked ? [...prev, st] : prev.filter((x) => x !== st)
                        )
                      }
                    />
                    {STATUS_LABELS[st] ?? st}
                  </label>
                ))}
              </div>
            </>
          )}

          {openFilter === "created" && (
            <>
              <div className={styles.filterPanelHead}>
                <span className={styles.filterPanelTitle}>Filter by created date</span>
                <button
                  type="button"
                  className={styles.filterLink}
                  onClick={() => setCreatedRange({ start: null, end: null })}
                >
                  Clear
                </button>
              </div>
              <RangeCalendar
                range={createdRange}
                onPick={(iso) => pickRangeDate(iso, createdRange, setCreatedRange)}
                cursor={calCursor}
                setCursor={setCalCursor}
              />
              <p className={styles.calHint}>
                {createdRange.start
                  ? `${createdRange.start}${createdRange.end ? ` → ${createdRange.end}` : ""}`
                  : "Pick a start date, then an end date"}
              </p>
            </>
          )}

          {openFilter === "updated" && (
            <>
              <div className={styles.filterPanelHead}>
                <span className={styles.filterPanelTitle}>Filter by updated date</span>
                <button
                  type="button"
                  className={styles.filterLink}
                  onClick={() => setUpdatedRange({ start: null, end: null })}
                >
                  Clear
                </button>
              </div>
              <RangeCalendar
                range={updatedRange}
                onPick={(iso) => pickRangeDate(iso, updatedRange, setUpdatedRange)}
                cursor={calCursor}
                setCursor={setCalCursor}
              />
              <p className={styles.calHint}>
                {updatedRange.start
                  ? `${updatedRange.start}${updatedRange.end ? ` → ${updatedRange.end}` : ""}`
                  : "Pick a start date, then an end date"}
              </p>
            </>
          )}
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}

      <section className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>
                <div className={styles.thInner}>
                  <button
                    type="button"
                    className={styles.thSort}
                    onClick={() => toggleSort("company")}
                    title="Sort by company"
                  >
                    Company{sortBy === "company" ? (sortOrder === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                  <button
                    type="button"
                    className={`${styles.filterBtn}${filterCompanies.length ? ` ${styles.filterBtnActive}` : ""}`}
                    onClick={(e) => toggleFilter("company", e)}
                    title="Filter companies"
                  >
                    ▼
                  </button>
                </div>
              </th>
              <th>
                <div className={styles.thInner}>
                  <button
                    type="button"
                    className={styles.thSort}
                    onClick={() => toggleSort("industry")}
                    title="Sort by industry"
                  >
                    Industry{sortBy === "industry" ? (sortOrder === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                  <button
                    type="button"
                    className={`${styles.filterBtn}${filterIndustries.length ? ` ${styles.filterBtnActive}` : ""}`}
                    onClick={(e) => toggleFilter("industry", e)}
                    title="Filter industries"
                  >
                    ▼
                  </button>
                </div>
              </th>
              <th>
                <div className={styles.thInner}>
                  <button
                    type="button"
                    className={styles.thSort}
                    onClick={() => toggleSort("position")}
                    title="Sort by position"
                  >
                    Position{sortBy === "position" ? (sortOrder === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                </div>
              </th>
              <th>
                <div className={styles.thInner}>
                  <button
                    type="button"
                    className={styles.thSort}
                    onClick={() => toggleSort("status")}
                    title="Sort by status"
                  >
                    Status{sortBy === "status" ? (sortOrder === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                  <button
                    type="button"
                    className={`${styles.filterBtn}${filterStatuses.length ? ` ${styles.filterBtnActive}` : ""}`}
                    onClick={(e) => toggleFilter("status", e)}
                    title="Filter statuses"
                  >
                    ▼
                  </button>
                </div>
              </th>
              <th>
                <div className={styles.thInner}>
                  <button
                    type="button"
                    className={styles.thSort}
                    onClick={() => toggleSort("createdAt")}
                    title="Sort by created date"
                  >
                    Created{sortBy === "createdAt" ? (sortOrder === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                  <button
                    type="button"
                    className={`${styles.filterBtn}${createdRange.start || createdRange.end ? ` ${styles.filterBtnActive}` : ""}`}
                    onClick={(e) => toggleFilter("created", e)}
                    title="Filter by created date"
                  >
                    ▼
                  </button>
                </div>
              </th>
              <th>
                <div className={styles.thInner}>
                  <button
                    type="button"
                    className={styles.thSort}
                    onClick={() => toggleSort("updatedAt")}
                    title="Sort by updated date"
                  >
                    Updated{sortBy === "updatedAt" ? (sortOrder === "asc" ? " ↑" : " ↓") : ""}
                  </button>
                  <button
                    type="button"
                    className={`${styles.filterBtn}${updatedRange.start || updatedRange.end ? ` ${styles.filterBtnActive}` : ""}`}
                    onClick={(e) => toggleFilter("updated", e)}
                    title="Filter by updated date"
                  >
                    ▼
                  </button>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {!data ? (
              <tr>
                <td colSpan={6} className={styles.emptyCell}>
                  Loading…
                </td>
              </tr>
            ) : data && data.applications.length === 0 ? (
              <tr>
                <td colSpan={6} className={styles.emptyCell}>
                  No applications match the selected filters.
                </td>
              </tr>
            ) : (
              data?.applications.map((a) => (
                <tr
                  key={a.id}
                  className={`${styles.row} ${styles[ROW_STATUS_CLASSES[a.status] ?? ""] ?? ""}`}
                  onClick={() => { setSelected(a); setNoteText(""); setNoteError(null); setEditingNoteId(null); setEditText(""); setConfirmDelete(false); setEditingPosition(false); setPositionText(""); setConfirmNoteDeleteId(null); }}>
                  <td>
                    <span className={styles.companyCell}>
                      {a.company.logoUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={a.company.logoUrl} alt="" width={18} height={18} className={styles.logo} />
                      )}
                      {a.company.webpageUrl ? (
                        <a
                          href={a.company.webpageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {a.company.name}
                        </a>
                      ) : (
                        a.company.name
                      )}
                    </span>
                  </td>
                  <td>{a.company.industry.name}</td>
                  <td>
                    {a.jobPostUrl ? (
                      <a
                        href={a.jobPostUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.positionLink}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {a.positionTitle}
                      </a>
                    ) : (
                      <span className={styles.positionPlain}>{a.positionTitle}</span>
                    )}
                  </td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <select
                      className={`${styles.statusSelect} ${styles[`status_${a.status}`] ?? ""}`}
                      value={a.status}
                      onChange={(e) => updateStatus(a.id, e.target.value, a.status, false)}
                      aria-label="Application status"
                    >
                      {(meta?.statuses ?? [a.status]).map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABELS[s] ?? s}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td>{formatDay(a.createdAt)}</td>
                  <td>{formatDay(a.updatedAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>

      {selected && (
        <div
          className={styles.overlay}
          onMouseDown={(e) => {
            backdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (!backdropMouseDownRef.current || e.target !== e.currentTarget) return;
            backdropMouseDownRef.current = false;
            setSelected(null);
            setConfirmDelete(false);
            setConfirmNoteDeleteId(null);
          }}
        >
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-label="Application details"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalCompany}>
                {selected.company.logoUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={selected.company.logoUrl}
                    alt=""
                    width={32}
                    height={32}
                    className={styles.logoModal}
                  />
                )}
                <div>
                  <h2 className={styles.modalTitle}>{selected.company.name}</h2>
                  {selected.company.webpageUrl && (
                    <a
                      href={selected.company.webpageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.modalLink}
                    >
                      {selected.company.webpageUrl.replace(/^https?:\/\/(www\.)?/, "")}
                    </a>
                  )}
                </div>
              </div>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => { setSelected(null); setConfirmDelete(false); setConfirmNoteDeleteId(null); }}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <dl className={styles.detailGrid}>
              <div className={styles.detailItem}>
                <dt>Position</dt>
                <dd>
                  {editingPosition ? (
                    <span className={styles.positionEditRow}>
                      <input
                        type="text"
                        className={styles.positionEditInput}
                        value={positionText}
                        onChange={(e) => setPositionText(e.target.value)}
                        onKeyDown={(e) => {
                          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") savePositionEdit();
                        }}
                        maxLength={300}
                        aria-label="Edit position title"
                        autoFocus
                      />
                      <button
                        type="button"
                        className={styles.iconButton}
                        onClick={savePositionEdit}
                        disabled={savingPosition || !positionText.trim()}
                        aria-label="Save position title"
                        title="Save"
                      >
                        ✓
                      </button>
                    </span>
                  ) : (
                    <span className={styles.positionRow}>
                      {selected.jobPostUrl ? (
                        <a
                          href={selected.jobPostUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.positionLink}
                        >
                          {selected.positionTitle}
                        </a>
                      ) : (
                        <span className={styles.positionPlain}>{selected.positionTitle}</span>
                      )}
                      <button
                        type="button"
                        className={styles.iconButton}
                        onClick={() => {
                          setPositionText(selected.positionTitle);
                          setEditingPosition(true);
                          setNoteError(null);
                        }}
                        aria-label="Edit position title"
                        title="Edit"
                      >
                        ✎
                      </button>
                    </span>
                  )}
                </dd>
              </div>
              <div className={styles.detailItem}>
                <dt>Industry</dt>
                <dd>{selected.company.industry.name}</dd>
              </div>
              <div className={styles.detailItem}>
                <dt>Status</dt>
                <dd>
                  <select
                    className={`${styles.statusSelect} ${styles.statusSelectModal} ${styles[`status_${selected.status}`] ?? ""}`}
                    value={selected.status}
                    onChange={(e) => updateStatus(selected.id, e.target.value, selected.status, true)}
                    aria-label="Application status"
                  >
                    {(meta?.statuses ?? [selected.status]).map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s] ?? s}
                      </option>
                    ))}
                  </select>
                </dd>
              </div>
              <div className={styles.detailItem}>
                <dt>Created</dt>
                <dd>{formatDay(selected.createdAt)}</dd>
              </div>
              <div className={styles.detailItem}>
                <dt>Updated</dt>
                <dd>{formatDay(selected.updatedAt)}</dd>
              </div>
              <div className={styles.detailItem}>
                <dt>Application</dt>
                <dd>#{selected.id}</dd>
              </div>
            </dl>

            <h3 className={styles.notesTitle}>Notes</h3>
            <form
              className={styles.noteForm}
              onSubmit={(e) => {
                e.preventDefault();
                addNote();
              }}
            >
              <textarea
                className={styles.noteInput}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add a note…"
                rows={2}
                aria-label="New note"
              />
              {noteError && <p className={styles.noteFormError}>{noteError}</p>}
              <button
                type="submit"
                className={styles.addNoteButton}
                disabled={addingNote || !noteText.trim()}
              >
                {addingNote ? "Adding…" : "Add note"}
              </button>
            </form>
            {selected.notes.length === 0 ? (
              <p className={styles.noNotes}>No notes for this application.</p>
            ) : (
              <ul className={styles.notesList}>
                {selected.notes.map((n) => (
                  <li key={n.id} className={styles.noteItem}>
                    <span className={styles.noteDate}>{formatNoteDate(n.createdAt)}</span>
                    {editingNoteId === n.id ? (
                      <textarea
                        className={styles.noteEditArea}
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => {
                          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") saveNoteEdit();
                        }}
                        rows={2}
                        aria-label="Edit note"
                        autoFocus
                      />
                    ) : (
                      <span className={styles.noteContent}>
                        {n.content}
                        {n.createdAt !== n.updatedAt && (
                          <span className={styles.editedTag}>
                            {" "}(edited at {formatNoteDate(n.updatedAt)})
                          </span>
                        )}
                      </span>
                    )}
                    {confirmNoteDeleteId === n.id ? (
                      <span className={styles.noteActions}>
                        <span className={styles.noteConfirmText}>Delete this note?</span>
                        <button
                          type="button"
                          className={styles.cancelButton}
                          onClick={() => setConfirmNoteDeleteId(null)}
                          disabled={deletingNote}
                        >
                          No
                        </button>
                        <button
                          type="button"
                          className={styles.confirmDeleteButton}
                          onClick={() => deleteNote(n.id)}
                          disabled={deletingNote}
                        >
                          {deletingNote ? "Deleting…" : "Yes, delete"}
                        </button>
                      </span>
                    ) : (
                      <span className={styles.noteActions}>
                        {editingNoteId === n.id ? (
                          <button
                            type="button"
                            className={styles.iconButton}
                            onClick={saveNoteEdit}
                            disabled={savingNote || !editText.trim()}
                            aria-label="Save note"
                            title="Save"
                          >
                            ✓
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={styles.iconButton}
                            onClick={() => {
                              setEditingNoteId(n.id);
                              setEditText(n.content);
                              setNoteError(null);
                              setConfirmNoteDeleteId(null);
                            }}
                            aria-label="Edit note"
                            title="Edit"
                          >
                            ✎
                          </button>
                        )}
                        <button
                          type="button"
                          className={`${styles.iconButton} ${styles.deleteButton}`}
                          onClick={() => setConfirmNoteDeleteId(n.id)}
                          disabled={savingNote}
                          aria-label="Delete note"
                          title="Delete"
                        >
                          ✕
                        </button>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <div className={styles.dangerZone}>
              {confirmDelete ? (
                <>
                  <span className={styles.confirmText}>
                    Are you sure? This permanently deletes the application and all its notes.
                  </span>
                  <button
                    type="button"
                    className={styles.cancelButton}
                    onClick={() => setConfirmDelete(false)}
                    disabled={deletingApp}
                  >
                    No
                  </button>
                  <button
                    type="button"
                    className={styles.confirmDeleteButton}
                    onClick={deleteApplication}
                    disabled={deletingApp}
                  >
                    {deletingApp ? "Deleting…" : "Yes, delete"}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className={styles.deleteAppButton}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete application
                </button>
              )}
            </div>
          </div>
        </div>
      )}
      {showAddModal && (
        <div
          className={styles.overlay}
          onMouseDown={(e) => {
            backdropMouseDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (!backdropMouseDownRef.current || e.target !== e.currentTarget) return;
            backdropMouseDownRef.current = false;
            setShowAddModal(false);
          }}
        >
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-label="Add application"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Add application</h2>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setShowAddModal(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <form
              className={styles.appForm}
              onSubmit={(e) => {
                e.preventDefault();
                addApplication();
              }}
            >
              <div className={styles.formField}>
                <span>Company *</span>
                <div className={styles.companyRow}>
                  <select
                    value={newCompanyId}
                    onChange={(e) => setNewCompanyId(e.target.value)}
                    required
                  >
                    <option value="" disabled>
                      Select a company…
                    </option>
                    {(meta?.companies ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={styles.newCompanyButton}
                    onClick={() => {
                      setShowNewCompany((v) => !v);
                      setNewCompanyError(null);
                      setLogoPreview(null);
                      setLogoError(false);
                      setLogoChecking(false);
                      setNcFieldErrors({});
                      setShowNewIndustry(false);
                      setNiName("");
                      setNewIndustryError(null);
                    }}
                  >
                    {showNewCompany ? "Close" : "New"}
                  </button>
                </div>
                {addFieldErrors.companyId && (
                  <p className={styles.fieldError}>{addFieldErrors.companyId}</p>
                )}
                {showNewCompany && (
                  <div className={styles.newCompanyBox}>
                    <p className={styles.newCompanyTitle}>New company</p>
                    <label className={styles.formField}>
                      <span>Name *</span>
                      <input
                        type="text"
                        value={ncName}
                        onChange={(e) => setNcName(e.target.value)}
                        placeholder="e.g. Acme Robotics"
                        maxLength={300}
                      />
                      {ncFieldErrors.name && (
                        <p className={styles.fieldError}>{ncFieldErrors.name}</p>
                      )}
                    </label>
                    <div className={styles.formField}>
                      <span>Industry *</span>
                      <div className={styles.companyRow}>
                        <select
                          value={ncIndustryId}
                          onChange={(e) => setNcIndustryId(e.target.value)}
                        >
                          <option value="" disabled>
                            Select an industry…
                          </option>
                          {(meta?.industries ?? []).map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className={styles.newCompanyButton}
                          onClick={() => {
                            setShowNewIndustry((v) => !v);
                            setNewIndustryError(null);
                          }}
                        >
                          {showNewIndustry ? "Close" : "New"}
                        </button>
                      </div>
                      {ncFieldErrors.industryId && (
                        <p className={styles.fieldError}>{ncFieldErrors.industryId}</p>
                      )}
                      {showNewIndustry && (
                        <div className={styles.newIndustryBox}>
                          <p className={styles.newCompanyTitle}>New industry</p>
                          <label className={styles.formField}>
                            <span>Name *</span>
                            <input
                              type="text"
                              value={niName}
                              onChange={(e) => setNiName(e.target.value)}
                              placeholder="e.g. Biotechnology"
                              maxLength={300}
                            />
                            {newIndustryError && (
                              <p className={styles.fieldError}>{newIndustryError}</p>
                            )}
                          </label>
                          <div className={styles.formActions}>
                            <button
                              type="button"
                              className={styles.cancelButton}
                              onClick={() => {
                                setShowNewIndustry(false);
                                setNewIndustryError(null);
                              }}
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              className={styles.addNoteButton}
                              onClick={createIndustry}
                              disabled={creatingIndustry || !niName.trim()}
                            >
                              {creatingIndustry ? "Creating…" : "Create industry"}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    <label className={styles.formField}>
                      <span>Webpage link</span>
                      <input
                        type="text"
                        inputMode="url"
                        value={ncWebpageUrl}
                        onChange={(e) => setNcWebpageUrl(e.target.value)}
                        placeholder="https://…"
                        maxLength={2000}
                      />
                      {ncFieldErrors.webpageUrl && (
                        <p className={styles.fieldError}>{ncFieldErrors.webpageUrl}</p>
                      )}
                    </label>
                    <label className={styles.formField}>
                      <span>Logo link</span>
                      <input
                        type="text"
                        inputMode="url"
                        value={ncLogoUrl}
                        onChange={(e) => {
                          setNcLogoUrl(e.target.value);
                          logoAutoRef.current = false;
                        }}
                        placeholder="https://…"
                        maxLength={2000}
                      />
                      {ncFieldErrors.logoUrl && (
                        <p className={styles.fieldError}>{ncFieldErrors.logoUrl}</p>
                      )}
                      {logoChecking ? (
                        <span className={styles.logoHint}>Checking logo…</span>
                      ) : logoPreview ? (
                        <span className={styles.logoPreviewRow}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={logoPreview}
                            alt="Logo preview"
                            className={styles.logoPreviewImg}
                          />
                          <span className={styles.logoHint}>Logo preview</span>
                        </span>
                      ) : logoError ? (
                        <span className={styles.logoHintError}>
                          Logo not available at this link
                        </span>
                      ) : null}
                    </label>
                    {newCompanyError && (
                      <p className={styles.noteFormError}>{newCompanyError}</p>
                    )}
                    <div className={styles.formActions}>
                      <button
                        type="button"
                        className={styles.cancelButton}
                        onClick={() => {
                          setShowNewCompany(false);
                          setNewCompanyError(null);
                          setLogoPreview(null);
                          setLogoError(false);
                          setLogoChecking(false);
                          setNcFieldErrors({});
                          setShowNewIndustry(false);
                          setNiName("");
                          setNewIndustryError(null);
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className={styles.addNoteButton}
                        onClick={createCompany}
                        disabled={creatingCompany || !ncName.trim() || !ncIndustryId}
                      >
                        {creatingCompany ? "Creating…" : "Create company"}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <label className={styles.formField}>
                <span>Position *</span>
                <input
                  type="text"
                  value={newPosition}
                  onChange={(e) => setNewPosition(e.target.value)}
                  placeholder="e.g. Technical Program Manager"
                  maxLength={300}
                  required
                />
              </label>

              <label className={styles.formField}>
                <span>Job post link</span>
                <input
                  type="text"
                  inputMode="url"
                  value={newJobUrl}
                  onChange={(e) => setNewJobUrl(e.target.value)}
                  placeholder="https://…"
                  maxLength={2000}
                />
                {addFieldErrors.jobPostUrl && (
                  <p className={styles.fieldError}>{addFieldErrors.jobPostUrl}</p>
                )}
              </label>

              <label className={styles.formField}>
                <span>Status</span>
                <select
                  value={newStatus}
                  onChange={(e) => setNewStatus(e.target.value)}
                >
                  {(meta?.statuses ?? ["PRE_APPLICATION"]).map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABELS[s] ?? s}
                    </option>
                  ))}
                </select>
                {addFieldErrors.status && (
                  <p className={styles.fieldError}>{addFieldErrors.status}</p>
                )}
              </label>

              <label className={styles.formField}>
                <span>First note</span>
                <textarea
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Optional first note…"
                  rows={3}
                  maxLength={5000}
                />
              </label>

              {addError && <p className={styles.noteFormError}>{addError}</p>}

              <div className={styles.formActions}>
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.addNoteButton}
                  disabled={addingApp || !newCompanyId || !newPosition.trim()}
                >
                  {addingApp ? "Adding…" : "Add application"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

        {showOfferGif && (
          <div className={styles.offerGifWrap}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/offer-minions.gif"
              alt="Minions celebrating your offer"
              className={styles.offerGif}
            />
          </div>
        )}

        {showMngModal && (
          <div
            className={styles.overlay}
            onMouseDown={(e) => {
              backdropMouseDownRef.current = e.target === e.currentTarget;
            }}
            onClick={(e) => {
              if (!backdropMouseDownRef.current || e.target !== e.currentTarget) return;
              backdropMouseDownRef.current = false;
              closeMngModal();
            }}
          >
            <div
              className={`${styles.modal} ${styles.mngModal}`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className={styles.modalHeader}>
                <h2 className={styles.modalTitle}>Companies &amp; Industries</h2>
                <button
                  type="button"
                  className={styles.closeButton}
                  onClick={closeMngModal}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>

              <section className={styles.mngSection}>
                <h3 className={styles.mngSectionTitle}>Companies</h3>
                <label className={styles.formField}>
                  <span>Company</span>
                  <select
                    value={mngCompanyId}
                    onChange={(e) => {
                      setMngCompanyId(e.target.value);
                      setEditingCompany(false);
                      setConfirmCompanyDelete(false);
                      setTransferCompanyId("");
                      setCompanyError(null);
                      setEcFieldErrors({});
                      setEcIndustryId("");
                      setEcLogoPreview(null);
                      setEcLogoError(false);
                      setEcLogoChecking(false);
                      ecLogoAutoRef.current = false;
                      loadCompanyDetail(e.target.value);
                    }}
                  >
                    <option value="" disabled>
                      Select a company…
                    </option>
                    {(meta?.companies ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>

                {companyError && <p className={styles.noteFormError}>{companyError}</p>}

                {companyDetail && editingCompany && (
                  <div className={styles.newCompanyBox}>
                    <p className={styles.newCompanyTitle}>Edit company</p>
                    <label className={styles.formField}>
                      <span>Name *</span>
                      <input
                        type="text"
                        value={ecName}
                        onChange={(e) => setEcName(e.target.value)}
                        maxLength={300}
                      />
                      {ecFieldErrors.name && (
                        <p className={styles.fieldError}>{ecFieldErrors.name}</p>
                      )}
                    </label>
                    <label className={styles.formField}>
                      <span>Industry *</span>
                      <select
                        value={ecIndustryId}
                        onChange={(e) => setEcIndustryId(e.target.value)}
                      >
                        <option value="" disabled>
                          Select an industry…
                        </option>
                        {(meta?.industries ?? []).map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.name}
                          </option>
                        ))}
                      </select>
                      {ecFieldErrors.industryId && (
                        <p className={styles.fieldError}>{ecFieldErrors.industryId}</p>
                      )}
                    </label>
                    <label className={styles.formField}>
                      <span>Logo link</span>
                      <input
                        type="text"
                        inputMode="url"
                        value={ecLogoUrl}
                        onChange={(e) => {
                          setEcLogoUrl(e.target.value);
                          ecLogoAutoRef.current = false;
                        }}
                        placeholder="https://…"
                        maxLength={2000}
                      />
                      {ecFieldErrors.logoUrl && (
                        <p className={styles.fieldError}>{ecFieldErrors.logoUrl}</p>
                      )}
                      {ecLogoChecking ? (
                        <span className={styles.logoHint}>Checking logo…</span>
                      ) : ecLogoPreview ? (
                        <span className={styles.logoPreviewRow}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={ecLogoPreview}
                            alt="Logo preview"
                            className={styles.logoPreviewImg}
                          />
                          <span className={styles.logoHint}>Logo preview</span>
                        </span>
                      ) : ecLogoError ? (
                        <span className={styles.logoHintError}>
                          Logo not available at this link
                        </span>
                      ) : null}
                    </label>
                    <label className={styles.formField}>
                      <span>Webpage link</span>
                      <input
                        type="text"
                        inputMode="url"
                        value={ecWebpageUrl}
                        onChange={(e) => setEcWebpageUrl(e.target.value)}
                        placeholder="https://…"
                        maxLength={2000}
                      />
                      {ecFieldErrors.webpageUrl && (
                        <p className={styles.fieldError}>{ecFieldErrors.webpageUrl}</p>
                      )}
                    </label>
                    <div className={styles.formActions}>
                      <button
                        type="button"
                        className={styles.cancelButton}
                        onClick={() => {
                          setEditingCompany(false);
                          setEcLogoPreview(null);
                          setEcLogoError(false);
                          setEcLogoChecking(false);
                          ecLogoAutoRef.current = false;
                        }}
                        disabled={savingCompany}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className={styles.addNoteButton}
                        onClick={saveCompanyEdit}
                        disabled={savingCompany || !ecName.trim() || !ecIndustryId}
                      >
                        {savingCompany ? "Saving…" : "Save"}
                      </button>
                    </div>
                  </div>
                )}

                {companyDetail && !editingCompany && (
                  <>
                    <div className={styles.mngDetails}>
                      <div className={styles.mngDetailItem}>
                        <span className={styles.mngDetailLabel}>Name</span>
                        <span>{companyDetail.name}</span>
                      </div>
                      <div className={styles.mngDetailItem}>
                        <span className={styles.mngDetailLabel}>Industry</span>
                        <span>{companyDetail.industryName}</span>
                      </div>
                      <div className={styles.mngDetailItem}>
                        <span className={styles.mngDetailLabel}>Webpage</span>
                        <span>
                          {companyDetail.webpageUrl ? (
                            <a
                              href={companyDetail.webpageUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.positionLink}
                            >
                              {companyDetail.webpageUrl}
                            </a>
                          ) : (
                            "—"
                          )}
                        </span>
                      </div>
                      <div className={styles.mngDetailItem}>
                        <span className={styles.mngDetailLabel}>Logo</span>
                        <span>
                          {companyDetail.logoUrl ? (
                            <span className={styles.mngLogoRow}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={companyDetail.logoUrl}
                                alt={companyDetail.name}
                                className={styles.logoPreviewImg}
                              />
                              <span className={styles.logoHint}>{companyDetail.logoUrl}</span>
                            </span>
                          ) : (
                            "—"
                          )}
                        </span>
                      </div>
                      <div className={styles.mngDetailItem}>
                        <span className={styles.mngDetailLabel}>Applications</span>
                        <span className={styles.chipList}>
                          {companyDetail.applications.length === 0 ? (
                            "—"
                          ) : (
                            companyDetail.applications.map((a) => (
                              <span key={a.id} className={styles.chip}>
                                {a.positionTitle} ({formatDay(a.createdAt)})
                              </span>
                            ))
                          )}
                        </span>
                      </div>
                    </div>
                    <div className={styles.formActions}>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={startCompanyEdit}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className={styles.deleteAppButton}
                        onClick={() => {
                          setConfirmCompanyDelete(true);
                          setTransferCompanyId("");
                          setCompanyError(null);
                        }}
                      >
                        Delete company
                      </button>
                    </div>
                  </>
                )}

                {companyDetail && confirmCompanyDelete && (
                  <div className={styles.mngDeleteBox}>
                    <p className={styles.confirmText}>
                      Are you sure? This permanently deletes “{companyDetail.name}”.
                    </p>
                    {companyDetail.applicationCount > 0 && (
                      <>
                        <label className={styles.formField}>
                          <span>
                            Transfer {companyDetail.applicationCount} linked application
                            {companyDetail.applicationCount === 1 ? "" : "s"} to *
                          </span>
                          <select
                            value={transferCompanyId}
                            onChange={(e) => setTransferCompanyId(e.target.value)}
                          >
                            <option value="" disabled>
                              Select a company…
                            </option>
                            {(meta?.companies ?? [])
                              .filter((c) => c.id !== companyDetail.id)
                              .map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <ul className={styles.linkedList}>
                          {companyDetail.applications.map((a) => (
                            <li key={a.id}>
                              {a.positionTitle} —{" "}
                              {STATUS_LABELS[a.status as keyof typeof STATUS_LABELS] ?? a.status} (
                              {formatDay(a.createdAt)})
                            </li>
                          ))}
                        </ul>
                      </>
                    )}
                    <div className={styles.formActions}>
                      <button
                        type="button"
                        className={styles.cancelButton}
                        onClick={() => setConfirmCompanyDelete(false)}
                        disabled={deletingCompany}
                      >
                        No
                      </button>
                      <button
                        type="button"
                        className={styles.confirmDeleteButton}
                        onClick={deleteCompany}
                        disabled={deletingCompany}
                      >
                        {deletingCompany
                          ? "Deleting…"
                          : companyDetail.applicationCount > 0
                            ? "Yes, transfer & delete"
                            : "Yes, delete"}
                      </button>
                    </div>
                  </div>
                )}
              </section>

              <section className={styles.mngSection}>
                <h3 className={styles.mngSectionTitle}>Industries</h3>
                <label className={styles.formField}>
                  <span>Industry</span>
                  <select
                    value={mngIndustryId}
                    onChange={(e) => {
                      setMngIndustryId(e.target.value);
                      setEditingIndustry(false);
                      setConfirmIndustryDelete(false);
                      setTransferIndustryId("");
                      setIndustryError(null);
                      loadIndustryDetail(e.target.value);
                    }}
                  >
                    <option value="" disabled>
                      Select an industry…
                    </option>
                    {(meta?.industries ?? []).map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </label>

                {industryDetail && editingIndustry && (
                  <div className={styles.newCompanyBox}>
                    <p className={styles.newCompanyTitle}>Edit industry</p>
                    <label className={styles.formField}>
                      <span>Name *</span>
                      <input
                        type="text"
                        value={eiName}
                        onChange={(e) => setEiName(e.target.value)}
                        maxLength={300}
                      />
                      {industryError && <p className={styles.fieldError}>{industryError}</p>}
                    </label>
                    <div className={styles.formActions}>
                      <button
                        type="button"
                        className={styles.cancelButton}
                        onClick={() => setEditingIndustry(false)}
                        disabled={savingIndustry}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className={styles.addNoteButton}
                        onClick={saveIndustryEdit}
                        disabled={savingIndustry || !eiName.trim()}
                      >
                        {savingIndustry ? "Saving…" : "Save"}
                      </button>
                    </div>
                  </div>
                )}

                {industryDetail && !editingIndustry && (
                  <>
                    <div className={styles.mngDetails}>
                      <div className={styles.mngDetailItem}>
                        <span className={styles.mngDetailLabel}>Name</span>
                        <span>{industryDetail.name}</span>
                      </div>
                      <div className={styles.mngDetailItem}>
                        <span className={styles.mngDetailLabel}>Companies</span>
                        <span className={styles.chipList}>
                          {industryDetail.companies.length === 0 ? (
                            "—"
                          ) : (
                            industryDetail.companies.map((c) => (
                              <span key={c.id} className={styles.chip}>
                                {c.name}
                              </span>
                            ))
                          )}
                        </span>
                      </div>
                    </div>
                    <div className={styles.formActions}>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={startIndustryEdit}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className={styles.deleteAppButton}
                        onClick={() => {
                          setConfirmIndustryDelete(true);
                          setTransferIndustryId("");
                          setIndustryError(null);
                        }}
                      >
                        Delete industry
                      </button>
                    </div>
                  </>
                )}

                {industryDetail && confirmIndustryDelete && (
                  <div className={styles.mngDeleteBox}>
                    <p className={styles.confirmText}>
                      Are you sure? This permanently deletes “{industryDetail.name}”.
                    </p>
                    {industryDetail.companyCount > 0 && (
                      <>
                        <label className={styles.formField}>
                          <span>
                            Transfer {industryDetail.companyCount} linked compan
                            {industryDetail.companyCount === 1 ? "y" : "ies"} to *
                          </span>
                          <select
                            value={transferIndustryId}
                            onChange={(e) => setTransferIndustryId(e.target.value)}
                          >
                            <option value="" disabled>
                              Select an industry…
                            </option>
                            {(meta?.industries ?? [])
                              .filter((i) => i.id !== industryDetail.id)
                              .map((i) => (
                                <option key={i.id} value={i.id}>
                                  {i.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <ul className={styles.linkedList}>
                          {industryDetail.companies.map((c) => (
                            <li key={c.id}>{c.name}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    <div className={styles.formActions}>
                      <button
                        type="button"
                        className={styles.cancelButton}
                        onClick={() => setConfirmIndustryDelete(false)}
                        disabled={deletingIndustry}
                      >
                        No
                      </button>
                      <button
                        type="button"
                        className={styles.confirmDeleteButton}
                        onClick={deleteIndustry}
                        disabled={deletingIndustry}
                      >
                        {deletingIndustry
                          ? "Deleting…"
                          : industryDetail.companyCount > 0
                            ? "Yes, transfer & delete"
                            : "Yes, delete"}
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    );
  }
