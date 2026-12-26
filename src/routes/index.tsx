import { Link, createFileRoute } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Bell,
  BellPlus,
  Briefcase,
  CalendarClock,
  CalendarPlus,
  CheckCheck,
  Plus,
  Send,
  Sparkles,
  Trophy,
  Video,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { Gauge, PillBars, StatusDonut, StatusLegend } from "@/components/charts";
import { CompanyAvatar, EmptyState, PageSkeleton, PriorityBadge, SampleBadge, StatusBadge, panel } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useUi } from "@/components/ui-context";
import { fmtDate, fmtTime, todayStr } from "@/lib/format";
import { computeStats } from "@/lib/stats";
import { actions, hasSampleData, useAppState, useStoreReady } from "@/lib/store";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — InternTrack" },
      { name: "description", content: "An overview of your internship applications, interviews and follow-ups." },
      { property: "og:title", content: "Dashboard — InternTrack" },
      { property: "og:description", content: "An overview of your internship applications, interviews and follow-ups." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function StatCard({
  icon: Icon,
  tone,
  value,
  unit,
  label,
  note,
}: {
  icon: LucideIcon;
  tone: string;
  value: number;
  unit: string;
  label: string;
  note: string;
}) {
  return (
    <div className={cn(panel, "flex flex-col p-4 transition-transform duration-200 hover:-translate-y-0.5 sm:p-5")}>
      <span className={cn("mb-4 flex size-10 items-center justify-center rounded-xl", tone)}>
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="flex items-baseline gap-1.5">
        <span className="font-display text-4xl font-normal leading-none tabular-nums">{value}</span>
        <span className="text-sm font-medium">{unit}</span>
      </p>
      <p className="mt-2 text-sm text-muted-foreground">{label}</p>
      <p className="mt-3 text-xs font-medium text-muted-foreground">{note}</p>
    </div>
  );
}

function Dashboard() {
  const ready = useStoreReady();
  const state = useAppState();
  const ui = useUi();
  if (!ready) return <PageSkeleton />;

  const { applications, interviews, reminders, settings } = state;
  const stats = computeStats(applications, interviews);
  const today = todayStr();
  const firstName = settings.name.trim().split(/\s+/)[0];
  const diff = stats.thisMonth - stats.lastMonth;
  const recent = [...applications].sort((a, b) => b.appliedOn.localeCompare(a.appliedOn)).slice(0, 5);
  const nextInterview = interviews
    .filter((i) => i.status === "upcoming" && i.date >= today)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
  const upcoming = [
    ...interviews
      .filter((i) => i.status === "upcoming" && i.date >= today)
      .map((i) => ({ id: i.id, kind: "interview" as const, title: `${i.company} — ${i.round || "Interview"}`, date: i.date, meta: fmtTime(i.time), overdue: false })),
    ...reminders
      .filter((r) => !r.completed)
      .map((r) => ({ id: r.id, kind: "reminder" as const, title: r.title, date: r.date, meta: r.date < today ? "Overdue" : r.date === today ? "Due today" : "Follow-up", overdue: r.date < today })),
  ]
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 6);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">Welcome back{firstName ? `, ${firstName}` : ""}!</h1>
          <p className="mt-1 text-base text-muted-foreground sm:text-lg">Here's an overview of your internship journey.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="cta" className="h-11 px-5" onClick={() => ui.openApplication()}>
            <Plus /> Add Application
          </Button>
          <Button variant="soft" className="h-11 px-4" onClick={() => ui.openInterview()}>
            <CalendarPlus /> Interview
          </Button>
          <Button variant="soft" className="h-11 px-4" onClick={() => ui.openReminder()}>
            <BellPlus /> Reminder
          </Button>
        </div>
      </div>

      {hasSampleData(state) && (
        <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-4 sm:flex-row sm:items-center">
          <Sparkles className="size-5 shrink-0 text-primary" aria-hidden />
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">You're looking at sample data.</span>{" "}
            <span className="text-muted-foreground">Records tagged "Sample" are fictional examples. Remove them whenever you're ready to track your own.</span>
          </p>
          <Button
            variant="soft"
            className="shrink-0"
            onClick={() => {
              actions.removeSampleData();
              toast.success("Sample data removed");
            }}
          >
            Remove sample data
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 2xl:grid-cols-5">
            <StatCard icon={Briefcase} tone="bg-ink text-ink-foreground" value={stats.total} unit="total" label="Total Applications" note={diff === 0 ? `${stats.thisMonth} this month` : `${diff > 0 ? "+" : ""}${diff} vs last month`} />
            <StatCard icon={Send} tone="bg-info/12 text-info" value={stats.byStatus.applied} unit="submitted" label="Awaiting a reply" note={`${stats.byStatus.assessment} in assessment`} />
            <StatCard icon={CalendarClock} tone="bg-primary text-primary-foreground" value={stats.interviewsScheduled} unit="interviews" label="Interviews Scheduled" note={nextInterview ? `Next: ${fmtDate(nextInterview.date, settings.dateFormat)}` : "None coming up"} />
            <StatCard icon={Trophy} tone="bg-success/14 text-success" value={stats.byStatus.selected} unit="selected" label="Selected Applications" note={`${stats.selectionRate}% selection rate`} />
            <StatCard icon={XCircle} tone="bg-destructive/12 text-destructive" value={stats.byStatus.rejected} unit="rejected" label="Rejected Applications" note={`${stats.rejectionRate}% of all applications`} />
          </div>

          <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="priority-follow-up-title">
            <h2 id="priority-follow-up-title" className="text-xl font-medium">
              Priorities & follow-ups
            </h2>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              {[
                { label: "High priority", value: stats.byPriority.high, tone: "text-destructive" },
                { label: "Medium priority", value: stats.byPriority.medium, tone: "text-warning" },
                { label: "Low priority", value: stats.byPriority.low, tone: "text-muted-foreground" },
                { label: "Upcoming follow-ups", value: stats.followUpsUpcoming, tone: "text-primary" },
                { label: "Overdue follow-ups", value: stats.followUpsOverdue, tone: "text-destructive" },
              ].map((item) => (
                <div key={item.label} className="rounded-2xl bg-muted p-4">
                  <p className={cn("font-display text-3xl leading-none tabular-nums", item.tone)}>
                    {item.value}
                  </p>
                  <p className="mt-2 text-xs text-muted-foreground sm:text-sm">{item.label}</p>
                </div>
              ))}
            </div>
          </section>

          <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="activity-title">
            <div className="grid gap-5 md:grid-cols-[190px_minmax(0,1fr)]">
              <div>
                <h2 id="activity-title" className="text-xl font-medium">Application Activity</h2>
                <p className="mt-1 text-sm text-muted-foreground">Applications sent per month</p>
                <div className="mt-5 rounded-2xl bg-muted p-4">
                  <p className="flex items-baseline gap-1">
                    <span className="font-display text-4xl leading-none">{stats.thisMonth}</span>
                    <span className="text-sm">sent</span>
                  </p>
                  <p className="mt-1.5 text-sm text-muted-foreground">this month</p>
                  <span className={cn("mt-3 inline-block rounded-md bg-card px-2 py-1 text-xs font-bold", diff >= 0 ? "text-success" : "text-destructive")}>
                    {diff >= 0 ? "+" : ""}
                    {diff} vs last month
                  </span>
                </div>
              </div>
              <div className="min-w-0">
                <PillBars data={stats.months} />
              </div>
            </div>
          </section>

          <div className="grid gap-4 sm:gap-5 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <section className="rounded-3xl bg-ink p-5 text-ink-foreground shadow-card sm:p-6" aria-labelledby="conversion-title">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="conversion-title" className="text-xl font-medium">Interview Conversion</h2>
                  <p className="mt-1 text-sm text-ink-muted">Applications that reached an interview</p>
                </div>
                <Link to="/analytics" aria-label="Open analytics" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-ink-foreground text-ink transition-transform hover:scale-105">
                  <ArrowUpRight className="size-5" />
                </Link>
              </div>
              <div className="mt-5">
                <Gauge value={stats.interviewRate} label="Interview conversion" />
              </div>
              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-2xl bg-ink-foreground/8 p-3">
                  <dt className="text-ink-muted">Reached interview</dt>
                  <dd className="mt-1 font-display text-2xl">{stats.reachedInterview}<span className="text-sm text-ink-muted"> / {stats.total}</span></dd>
                </div>
                <div className="rounded-2xl bg-ink-foreground/8 p-3">
                  <dt className="text-ink-muted">Offers after interview</dt>
                  <dd className="mt-1 font-display text-2xl">{stats.offerFromInterviewRate}%</dd>
                </div>
              </dl>
            </section>

            <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="upcoming-title">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="upcoming-title" className="text-xl font-medium">Upcoming Activities</h2>
                  <p className="mt-1 text-sm text-muted-foreground">What's coming up next:</p>
                </div>
                <Button asChild variant="soft" size="sm">
                  <Link to="/reminders">View all</Link>
                </Button>
              </div>
              {upcoming.length === 0 ? (
                <EmptyState icon={CheckCheck} title="Nothing scheduled" description="Interviews and follow-up reminders you add will show up here." className="py-8" />
              ) : (
                <ul className="mt-4 space-y-2">
                  {upcoming.map((u) => (
                    <li key={u.kind + u.id}>
                      <Link to={u.kind === "interview" ? "/calendar" : "/reminders"} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-muted p-3 transition-colors hover:bg-accent">
                        <span className={cn("flex size-9 items-center justify-center rounded-xl", u.kind === "interview" ? "bg-primary text-primary-foreground" : u.overdue ? "bg-destructive/12 text-destructive" : "bg-card text-foreground")}>
                          {u.kind === "interview" ? <Video className="size-4" aria-hidden /> : <Bell className="size-4" aria-hidden />}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">{u.title}</span>
                          <span className="block text-xs text-muted-foreground">{fmtDate(u.date, settings.dateFormat)}</span>
                        </span>
                        <span className={cn("rounded-md px-2 py-1 text-xs font-bold", u.overdue ? "bg-destructive/12 text-destructive" : u.kind === "interview" ? "bg-card text-foreground" : "bg-spark/20 text-foreground")}>{u.meta}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>

        <div className="grid min-w-0 gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-1 xl:content-start">
          <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="status-title">
            <StatusDonut byStatus={stats.byStatus} total={stats.total} />
            <h2 id="status-title" className="mt-5 text-center text-xl font-medium">Status Distribution</h2>
            <div className="mt-5">
              <StatusLegend byStatus={stats.byStatus} total={stats.total} />
            </div>
          </section>

          <section className="bg-glow flex min-h-64 flex-col rounded-3xl p-5 text-ink-foreground shadow-pop" aria-labelledby="next-title">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-ink-foreground/40 px-3 py-1 text-xs font-semibold">
              <Sparkles className="size-3.5" aria-hidden /> <span id="next-title">Next interview</span>
            </span>
            {nextInterview ? (
              <>
                <div className="mt-4 rounded-2xl rounded-bl-sm bg-card p-4 text-card-foreground">
                  <p className="text-sm">
                    <span className="font-bold">{nextInterview.company}</span> · {nextInterview.round || "Interview"} on{" "}
                    <span className="font-bold">{fmtDate(nextInterview.date, settings.dateFormat)}</span> at {fmtTime(nextInterview.time)}.
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{nextInterview.mode === "online" ? "Online" : "In person"} · {nextInterview.role}</p>
                </div>
                <div className="mt-auto space-y-2 pt-5">
                  <Button asChild className="h-11 w-full rounded-full bg-ink text-ink-foreground hover:bg-ink/85">
                    <Link to="/preparation">Start preparing</Link>
                  </Button>
                  <Button asChild className="h-11 w-full rounded-full bg-card text-card-foreground hover:bg-card/90">
                    <Link to="/calendar">Open calendar</Link>
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="mt-4 rounded-2xl rounded-bl-sm bg-card p-4 text-sm text-card-foreground">No interviews on the calendar yet. Add one as soon as a company invites you.</p>
                <div className="mt-auto pt-5">
                  <Button className="h-11 w-full rounded-full bg-card text-card-foreground hover:bg-card/90" onClick={() => ui.openInterview()}>
                    Add interview
                  </Button>
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="recent-title">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="recent-title" className="text-xl font-medium">Recent Applications</h2>
            <p className="mt-1 text-sm text-muted-foreground">Your latest five applications</p>
          </div>
          <Button asChild variant="soft" size="sm">
            <Link to="/applications">View all</Link>
          </Button>
        </div>
        {recent.length === 0 ? (
          <EmptyState
            icon={Briefcase}
            title="No applications yet"
            description="Add your first internship application to start tracking your progress."
            action={
              <Button variant="cta" onClick={() => ui.openApplication()}>
                <Plus /> Add Application
              </Button>
            }
          />
        ) : (
          <ul className="mt-4 divide-y">
            {recent.map((a) => (
              <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 py-3 md:grid-cols-[auto_minmax(0,2fr)_minmax(0,1fr)_auto_auto_auto]">
                <CompanyAvatar name={a.company} />
                <div className="min-w-0">
                  <p className="flex items-center gap-2">
                    <span className="truncate font-semibold">{a.company}</span>
                    {a.isSample && <SampleBadge />}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">{a.role}</p>
                </div>
                <p className="hidden text-sm text-muted-foreground md:block">{fmtDate(a.appliedOn, settings.dateFormat)}</p>
                <div className="col-span-2 col-start-2 row-start-2 flex flex-wrap items-center gap-2 md:col-span-1 md:col-start-auto md:row-start-auto">
                  <StatusBadge status={a.status} />
                  <span className="text-xs text-muted-foreground md:hidden">{fmtDate(a.appliedOn, settings.dateFormat)}</span>
                </div>
                <div className="hidden md:block">
                  <PriorityBadge priority={a.priority} />
                </div>
                <Button asChild variant="soft" size="sm" className="col-start-3 row-start-1 md:col-start-auto">
                  <Link to="/applications/$id" params={{ id: a.id }} aria-label={`View details for ${a.company}`}>
                    View
                  </Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
