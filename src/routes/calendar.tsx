import { createFileRoute } from "@tanstack/react-router";
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { CalendarDays, CalendarPlus, Check, ChevronLeft, ChevronRight, MapPin, MoreHorizontal, Pencil, RotateCcw, Trash2, Video, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { ConfirmDialog, EmptyState, INTERVIEW_TINT, InterviewBadge, PageHeader, PageSkeleton, SampleBadge, panel } from "@/components/common";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useUi } from "@/components/ui-context";
import { fmtDate, fmtTime, todayStr } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { actions, useAppState, useStoreReady } from "@/lib/store";
import type { Interview, InterviewStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const VIEWS = ["month", "week", "agenda"] as const;
type View = (typeof VIEWS)[number];

export const Route = createFileRoute("/calendar")({
  validateSearch: z.object({ view: z.string().optional() }),
  head: () => pageHead("Interview Calendar", "See every interview by month, week or as an agenda."),
  component: CalendarPage,
});

const DOT: Record<InterviewStatus, string> = { upcoming: "bg-primary", completed: "bg-success", cancelled: "bg-muted-foreground" };
const byTime = (a: Interview, b: Interview) => (a.date + a.time).localeCompare(b.date + b.time);

function InterviewCard({ interview, dateFormat, showDate, onDelete }: { interview: Interview; dateFormat: string; showDate?: boolean; onDelete: () => void }) {
  const ui = useUi();
  const setStatus = (status: InterviewStatus) => {
    actions.updateInterview(interview.id, { status });
    toast.success(`Interview marked as ${status}`);
  };
  return (
    <li className={cn("rounded-2xl border p-3.5", INTERVIEW_TINT[interview.status])}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
        <div className="min-w-0 no-underline">
          <p className="flex flex-wrap items-center gap-2">
            <span className="truncate font-semibold">{interview.company}</span>
            {interview.isSample && <SampleBadge />}
          </p>
          <p className="truncate text-sm text-muted-foreground">
            {interview.round || "Interview"}
            {interview.role && ` · ${interview.role}`}
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="-mr-1 -mt-1 rounded-full" aria-label={`Actions for ${interview.company} interview`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="rounded-xl">
            <DropdownMenuItem onSelect={() => ui.openInterview({ id: interview.id })}>
              <Pencil /> Edit
            </DropdownMenuItem>
            {interview.status !== "completed" && (
              <DropdownMenuItem onSelect={() => setStatus("completed")}>
                <Check /> Mark completed
              </DropdownMenuItem>
            )}
            {interview.status !== "cancelled" && (
              <DropdownMenuItem onSelect={() => setStatus("cancelled")}>
                <X /> Mark cancelled
              </DropdownMenuItem>
            )}
            {interview.status !== "upcoming" && (
              <DropdownMenuItem onSelect={() => setStatus("upcoming")}>
                <RotateCcw /> Mark upcoming
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive">
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
        <span className="font-semibold no-underline">
          {showDate && `${fmtDate(interview.date, dateFormat)} · `}
          {fmtTime(interview.time)}
        </span>
        <InterviewBadge status={interview.status} />
        <span className="inline-flex items-center gap-1 text-muted-foreground">
          {interview.mode === "online" ? <Video className="size-3.5" aria-hidden /> : <MapPin className="size-3.5" aria-hidden />}
          {interview.mode === "online" ? "Online" : "Offline"}
        </span>
      </div>
      {interview.place &&
        (interview.mode === "online" ? (
          <a href={interview.place} target="_blank" rel="noreferrer" className="mt-2 block truncate text-xs font-semibold text-primary hover:underline">
            {interview.place}
          </a>
        ) : (
          <p className="mt-2 text-xs text-muted-foreground">{interview.place}</p>
        ))}
      {interview.notes && <p className="mt-2 rounded-xl bg-card/70 p-2.5 text-xs text-muted-foreground">{interview.notes}</p>}
    </li>
  );
}

function CalendarPage() {
  const ready = useStoreReady();
  const { interviews, settings } = useAppState();
  const ui = useUi();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [cursor, setCursor] = useState(() => new Date());
  const [selected, setSelected] = useState(() => todayStr());
  const [deleting, setDeleting] = useState<Interview | null>(null);

  if (!ready) return <PageSkeleton />;

  const view: View = VIEWS.find((v) => v === search.view) ?? "month";
  const today = todayStr();
  const byDate = new Map<string, Interview[]>();
  for (const i of [...interviews].sort(byTime)) byDate.set(i.date, [...(byDate.get(i.date) ?? []), i]);
  const upcoming = interviews.filter((i) => i.status === "upcoming" && i.date >= today).sort(byTime);
  const past = interviews.filter((i) => !(i.status === "upcoming" && i.date >= today)).sort((a, b) => byTime(b, a));

  const shift = (dir: 1 | -1) => setCursor((c) => (view === "week" ? addWeeks(c, dir) : addMonths(c, dir)));
  const weekStart = startOfWeek(cursor);
  const weekDays = eachDayOfInterval({ start: weekStart, end: addDays(weekStart, 6) });
  const monthDays = eachDayOfInterval({ start: startOfWeek(startOfMonth(cursor)), end: endOfWeek(endOfMonth(cursor)) });
  const heading = view === "week" ? `${format(weekStart, "d MMM")} – ${format(addDays(weekStart, 6), "d MMM yyyy")}` : format(cursor, "MMMM yyyy");
  const selectedList = byDate.get(selected) ?? [];
  const card = (i: Interview, showDate = false) => (
    <InterviewCard key={i.id} interview={i} dateFormat={settings.dateFormat} showDate={showDate} onDelete={() => setDeleting(i)} />
  );

  return (
    <div>
      <PageHeader
        title="Interview Calendar"
        description="Keep every round, time and meeting link in one place."
        crumbs={[{ label: "Dashboard", to: "/" }, { label: "Interview Calendar" }]}
        actions={
          <Button variant="cta" className="h-11 px-5" onClick={() => ui.openInterview({ date: selected })}>
            <CalendarPlus /> Add Interview
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="tablist" aria-label="Calendar view" className="inline-flex w-fit rounded-full bg-muted p-1">
          {VIEWS.map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => void navigate({ to: ".", search: v === "month" ? {} : { view: v }, replace: true })}
              className={cn(
                "min-h-9 cursor-pointer rounded-full px-4 text-sm font-medium capitalize transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                view === v ? "bg-card shadow-card" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {v}
            </button>
          ))}
        </div>
        {view !== "agenda" && (
          <div className="flex items-center gap-2">
            <Button variant="soft" size="icon" className="size-10" aria-label={view === "week" ? "Previous week" : "Previous month"} onClick={() => shift(-1)}>
              <ChevronLeft />
            </Button>
            <p className="min-w-40 flex-1 text-center font-display text-lg font-medium sm:flex-none" aria-live="polite">
              {heading}
            </p>
            <Button variant="soft" size="icon" className="size-10" aria-label={view === "week" ? "Next week" : "Next month"} onClick={() => shift(1)}>
              <ChevronRight />
            </Button>
            <Button
              variant="soft"
              className="h-10"
              onClick={() => {
                setCursor(new Date());
                setSelected(today);
              }}
            >
              Today
            </Button>
          </div>
        )}
      </div>

      {view === "month" && (
        <div className="grid gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section className={cn(panel, "p-2 sm:p-4")} aria-label={`Month of ${heading}`}>
            <div className="grid grid-cols-7 pb-2 text-center text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
                <span key={d}>
                  <span className="sm:hidden">{d[0]}</span>
                  <span className="hidden sm:inline">{d}</span>
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {monthDays.map((day) => {
                const key = format(day, "yyyy-MM-dd");
                const list = byDate.get(key) ?? [];
                const inMonth = isSameMonth(day, cursor);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelected(key)}
                    aria-pressed={selected === key}
                    aria-label={`${format(day, "EEEE d MMMM")}, ${list.length} ${list.length === 1 ? "interview" : "interviews"}`}
                    className={cn(
                      "flex min-h-14 cursor-pointer flex-col items-stretch rounded-xl border border-transparent p-1 text-left transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring sm:min-h-24 sm:rounded-2xl sm:p-1.5",
                      inMonth ? "bg-muted" : "bg-transparent text-muted-foreground/60",
                      selected === key && "border-primary bg-primary/8",
                    )}
                  >
                    <span className={cn("mx-auto flex size-7 items-center justify-center rounded-full text-xs font-semibold sm:mx-0", key === today && "bg-ink text-ink-foreground")}>
                      {format(day, "d")}
                    </span>
                    <span className="mt-1 hidden flex-1 flex-col gap-1 sm:flex">
                      {list.slice(0, 2).map((i) => (
                        <span key={i.id} className={cn("truncate rounded-md border px-1.5 py-0.5 text-[11px] font-medium", INTERVIEW_TINT[i.status])}>
                          {fmtTime(i.time).replace(":00", "")} {i.company}
                        </span>
                      ))}
                      {list.length > 2 && <span className="px-1 text-[11px] text-muted-foreground">+{list.length - 2} more</span>}
                    </span>
                    <span className="mt-1 flex justify-center gap-0.5 sm:hidden">
                      {list.slice(0, 3).map((i) => (
                        <span key={i.id} className={cn("size-1.5 rounded-full", DOT[i.status])} />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-muted-foreground">
              {(["upcoming", "completed", "cancelled"] as const).map((s) => (
                <li key={s} className="flex items-center gap-1.5 capitalize">
                  <span className={cn("size-2 rounded-full", DOT[s])} aria-hidden /> {s}
                </li>
              ))}
            </ul>
          </section>

          <div className="min-w-0 space-y-4 sm:space-y-5">
            <section className={cn(panel, "p-5")} aria-labelledby="day-title">
              <div className="flex items-center justify-between gap-2">
                <h2 id="day-title" className="text-lg font-medium">{format(parseISO(selected), "EEEE, d MMMM")}</h2>
                <Button variant="soft" size="icon" aria-label="Add interview on this day" onClick={() => ui.openInterview({ date: selected })}>
                  <CalendarPlus />
                </Button>
              </div>
              {selectedList.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">No interviews on this day.</p>
              ) : (
                <ul className="mt-3 space-y-2">{selectedList.map((i) => card(i))}</ul>
              )}
            </section>
            <section className={cn(panel, "p-5")} aria-labelledby="upcoming-list-title">
              <h2 id="upcoming-list-title" className="text-lg font-medium">Upcoming interviews</h2>
              {upcoming.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">Nothing scheduled yet.</p>
              ) : (
                <ul className="mt-3 space-y-2">{upcoming.slice(0, 5).map((i) => card(i, true))}</ul>
              )}
            </section>
          </div>
        </div>
      )}

      {view === "week" && (
        <div className="space-y-3">
          {weekDays.map((day) => {
            const key = format(day, "yyyy-MM-dd");
            const list = byDate.get(key) ?? [];
            return (
              <section key={key} className={cn(panel, "grid gap-3 p-4 sm:grid-cols-[120px_minmax(0,1fr)] sm:p-5")} aria-label={format(day, "EEEE d MMMM")}>
                <div className="flex items-center gap-3 sm:flex-col sm:items-start sm:gap-1">
                  <span className={cn("flex size-11 items-center justify-center rounded-2xl font-display text-xl", key === today ? "bg-ink text-ink-foreground" : "bg-muted")}>{format(day, "d")}</span>
                  <span className="text-sm font-medium text-muted-foreground">{format(day, "EEEE")}</span>
                </div>
                {list.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => ui.openInterview({ date: key })}
                    className="min-h-11 cursor-pointer rounded-2xl border border-dashed px-4 text-left text-sm text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    No interviews — add one
                  </button>
                ) : (
                  <ul className="grid gap-2 md:grid-cols-2">{list.map((i) => card(i))}</ul>
                )}
              </section>
            );
          })}
        </div>
      )}

      {view === "agenda" &&
        (interviews.length === 0 ? (
          <div className={panel}>
            <EmptyState
              icon={CalendarDays}
              title="No interviews yet"
              description="Add an interview and it will appear here in date order."
              action={
                <Button variant="cta" onClick={() => ui.openInterview()}>
                  <CalendarPlus /> Add Interview
                </Button>
              }
            />
          </div>
        ) : (
          <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
            <section className={cn(panel, "p-5")} aria-labelledby="agenda-upcoming">
              <h2 id="agenda-upcoming" className="text-lg font-medium">Upcoming ({upcoming.length})</h2>
              {upcoming.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Nothing scheduled.</p> : <ul className="mt-3 space-y-2">{upcoming.map((i) => card(i, true))}</ul>}
            </section>
            <section className={cn(panel, "p-5")} aria-labelledby="agenda-past">
              <h2 id="agenda-past" className="text-lg font-medium">Past & cancelled ({past.length})</h2>
              {past.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No past interviews.</p> : <ul className="mt-3 space-y-2">{past.map((i) => card(i, true))}</ul>}
            </section>
          </div>
        ))}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this interview?"
        description={`The ${deleting?.company ?? ""} interview will be removed from your calendar. This can't be undone.`}
        onConfirm={() => {
          if (!deleting) return;
          actions.deleteInterview(deleting.id);
          toast.success("Interview deleted");
          setDeleting(null);
        }}
      />
    </div>
  );
}
