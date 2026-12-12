import { isValid, parseISO } from "date-fns";
import { PRIORITIES, STATUSES, type Application, type ApplicationInput, type Priority, type Status } from "./types";

const COLUMNS = [
  "Company",
  "Job Role",
  "Location",
  "Application Date",
  "Stipend",
  "Status",
  "Priority",
  "Follow-up Date",
  "Company Website",
  "Application Link",
  "Job Description",
  "Notes",
] as const;

function escapeCell(value: string): string {
  // A leading =, +, - or @ would run as a formula when the file is opened in a spreadsheet.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(rows: string[][]): string {
  return rows.map((r) => r.map(escapeCell).join(",")).join("\r\n");
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      rows.push(row);
      row = [];
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export function applicationsToCsv(apps: Application[]): string {
  return toCsv([
    [...COLUMNS],
    ...apps.map((a) => [
      a.company,
      a.role,
      a.location,
      a.appliedOn,
      a.stipend === null ? "" : String(a.stipend),
      a.status,
      a.priority,
      a.followUpDate,
      a.website,
      a.link,
      a.description,
      a.notes,
    ]),
  ]);
}

export interface CsvImportResult {
  records: ApplicationInput[];
  errors: string[];
}

const unguard = (v: string) => (/^'[=+\-@]/.test(v) ? v.slice(1) : v);

export function csvToApplications(text: string): CsvImportResult {
  const rows = parseCsv(text);
  const header = rows[0];
  if (!header) return { records: [], errors: ["The file is empty."] };
  const index = new Map(header.map((h, i) => [h.trim().toLowerCase(), i]));
  const col = (row: string[], name: (typeof COLUMNS)[number]) => {
    const i = index.get(name.toLowerCase());
    return i === undefined ? "" : unguard((row[i] ?? "").trim());
  };
  if (!index.has("company") || !index.has("job role")) {
    return { records: [], errors: ['The file needs "Company" and "Job Role" columns.'] };
  }
  const records: ApplicationInput[] = [];
  const errors: string[] = [];
  rows.slice(1).forEach((row, n) => {
    const line = n + 2;
    const company = col(row, "Company");
    const role = col(row, "Job Role");
    if (!company || !role) {
      errors.push(`Row ${line}: company and job role are required.`);
      return;
    }
    const appliedOn = col(row, "Application Date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(appliedOn) || !isValid(parseISO(appliedOn))) {
      errors.push(`Row ${line}: application date must look like 2026-12-31.`);
      return;
    }
    const followUp = col(row, "Follow-up Date");
    const stipendRaw = col(row, "Stipend").replace(/[^\d.]/g, "");
    const stipend = stipendRaw === "" ? null : Number(stipendRaw);
    const status = col(row, "Status").toLowerCase();
    const priority = col(row, "Priority").toLowerCase();
    records.push({
      company,
      role,
      location: col(row, "Location"),
      appliedOn,
      stipend: stipend !== null && Number.isFinite(stipend) ? stipend : null,
      status: (STATUSES as readonly string[]).includes(status) ? (status as Status) : "applied",
      priority: (PRIORITIES as readonly string[]).includes(priority) ? (priority as Priority) : "medium",
      followUpDate: /^\d{4}-\d{2}-\d{2}$/.test(followUp) && isValid(parseISO(followUp)) ? followUp : "",
      website: col(row, "Company Website"),
      link: col(row, "Application Link"),
      description: col(row, "Job Description"),
      notes: col(row, "Notes"),
    });
  });
  return { records, errors };
}
