import { format, getDay, parseISO, startOfMonth, subMonths } from "date-fns";
import {
  PRIORITIES,
  STATUSES,
  type Application,
  type Interview,
  type Priority,
  type Status,
} from "./types";
import { todayStr } from "./format";

export interface MonthBucket {
  key: string;
  label: string;
  count: number;
}

export interface Stats {
  total: number;
  byStatus: Record<Status, number>;
  byPriority: Record<Priority, number>;
  followUpsUpcoming: number;
  followUpsOverdue: number;
  /** Upcoming interviews dated today or later. */
  interviewsScheduled: number;
  /** Applications that got as far as an interview. */
  reachedInterview: number;
  reachedAssessment: number;
  selectionRate: number;
  rejectionRate: number;
  interviewRate: number;
  /** Share of interviewed applications that ended in an offer. */
  offerFromInterviewRate: number;
  thisMonth: number;
  lastMonth: number;
  months: MonthBucket[];
  cumulative: { key: string; label: string; total: number }[];
  bestMonth: MonthBucket | null;
  weekdays: { label: string; count: number }[];
  bestWeekday: { label: string; count: number } | null;
}

const pct = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 100));

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function reached(app: Application, stage: Status, interviewedIds: Set<string>): boolean {
  if (app.status === stage) return true;
  if (app.timeline.some((e) => e.status === stage)) return true;
  if (stage === "interview") return app.status === "selected" || interviewedIds.has(app.id);
  if (stage === "assessment") return app.status === "interview" || app.status === "selected";
  return false;
}

export function computeStats(
  applications: Application[],
  interviews: Interview[],
  now: Date = new Date(),
  monthCount = 6,
): Stats {
  const total = applications.length;
  const byStatus = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<Status, number>;
  const byPriority = Object.fromEntries(PRIORITIES.map((p) => [p, 0])) as Record<Priority, number>;
  for (const a of applications) {
    byStatus[a.status] += 1;
    byPriority[a.priority] += 1;
  }

  const today = todayStr(now);
  const followUpsUpcoming = applications.filter(
    (a) => a.followUpDate && a.followUpDate >= today,
  ).length;
  const followUpsOverdue = applications.filter(
    (a) => a.followUpDate && a.followUpDate < today,
  ).length;
  const interviewsScheduled = interviews.filter(
    (i) => i.status === "upcoming" && i.date >= today,
  ).length;
  const interviewedIds = new Set(
    interviews.filter((i) => i.status !== "cancelled" && i.applicationId).map((i) => i.applicationId as string),
  );
  const reachedInterview = applications.filter((a) => reached(a, "interview", interviewedIds)).length;
  const reachedAssessment = applications.filter(
    (a) => reached(a, "assessment", interviewedIds) || reached(a, "interview", interviewedIds),
  ).length;

  const counts = new Map<string, number>();
  const weekdayCounts = [0, 0, 0, 0, 0, 0, 0];
  for (const a of applications) {
    if (!a.appliedOn) continue;
    const key = a.appliedOn.slice(0, 7);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    const day = getDay(parseISO(a.appliedOn));
    weekdayCounts[day] = (weekdayCounts[day] ?? 0) + 1;
  }

  const months: MonthBucket[] = [];
  for (let i = monthCount - 1; i >= 0; i--) {
    const d = subMonths(startOfMonth(now), i);
    const key = format(d, "yyyy-MM");
    months.push({ key, label: format(d, "MMM"), count: counts.get(key) ?? 0 });
  }
  const firstKey = months[0]?.key ?? "";
  let running = applications.filter((a) => a.appliedOn && a.appliedOn.slice(0, 7) < firstKey).length;
  const cumulative = months.map((m) => {
    running += m.count;
    return { key: m.key, label: m.label, total: running };
  });

  let bestMonth: MonthBucket | null = null;
  for (const [key, count] of counts) {
    if (!bestMonth || count > bestMonth.count || (count === bestMonth.count && key > bestMonth.key)) {
      bestMonth = { key, label: format(parseISO(`${key}-01`), "MMMM yyyy"), count };
    }
  }
  const weekdays = WEEKDAYS.map((label, i) => ({ label, count: weekdayCounts[i] ?? 0 }));
  const bestWeekday = weekdays.reduce<{ label: string; count: number } | null>(
    (best, d) => (d.count > 0 && (!best || d.count > best.count) ? d : best),
    null,
  );

  const thisKey = format(now, "yyyy-MM");
  const lastKey = format(subMonths(now, 1), "yyyy-MM");

  return {
    total,
    byStatus,
    byPriority,
    followUpsUpcoming,
    followUpsOverdue,
    interviewsScheduled,
    reachedInterview,
    reachedAssessment,
    selectionRate: pct(byStatus.selected, total),
    rejectionRate: pct(byStatus.rejected, total),
    interviewRate: pct(reachedInterview, total),
    offerFromInterviewRate: pct(byStatus.selected, reachedInterview),
    thisMonth: counts.get(thisKey) ?? 0,
    lastMonth: counts.get(lastKey) ?? 0,
    months,
    cumulative,
    bestMonth,
    weekdays,
    bestWeekday,
  };
}
