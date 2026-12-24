import { format, isValid, parse, parseISO } from "date-fns";
import type { Currency } from "./types";

export const DATE_FORMATS = [
  { value: "d MMM yyyy", label: "12 Dec 2026" },
  { value: "dd/MM/yyyy", label: "12/12/2026 (day first)" },
  { value: "MM/dd/yyyy", label: "12/12/2026 (month first)" },
  { value: "yyyy-MM-dd", label: "2026-12-12" },
] as const;

export function todayStr(d: Date = new Date()): string {
  return format(d, "yyyy-MM-dd");
}

export function fmtDate(value: string, pattern: string): string {
  if (!value) return "—";
  const d = parseISO(value);
  return isValid(d) ? format(d, pattern) : "—";
}

export function fmtTime(value: string): string {
  if (!value) return "";
  const d = parse(value, "HH:mm", new Date());
  return isValid(d) ? format(d, "h:mm a") : value;
}

export function fmtMoney(amount: number | null, currency: Currency): string {
  if (amount === null) return "—";
  return `${new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount)}/mo`;
}

export function fmtBytes(size: number): string {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : (parts[0]?.[1] ?? "");
  return (first + second).toUpperCase() || "?";
}
