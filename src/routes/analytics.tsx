import { createFileRoute } from "@tanstack/react-router";
import { Briefcase, CalendarRange, ChartColumn, Percent, Plus, Target, ThumbsDown, Trophy, type LucideIcon } from "lucide-react";
import { PillBars, StatusDonut, StatusLegend, TrendArea, WeekdayBars } from "@/components/charts";
import { EmptyState, PageHeader, PageSkeleton, STATUS_COLOR, panel } from "@/components/common";
import { Button } from "@/components/ui/button";
import { useUi } from "@/components/ui-context";
import { pageHead } from "@/lib/head";
import { computeStats } from "@/lib/stats";
import { useAppState, useStoreReady } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/analytics")({
  validateSearch: (search: Record<string, unknown>): { months?: number } => (Number(search["months"]) === 12 ? { months: 12 } : {}),
  head: () => pageHead("Analytics & Reports", "Selection, interview and rejection rates worked out from your applications."),
  component: AnalyticsPage,
});

function Kpi({ icon: Icon, tone, value, label, note }: { icon: LucideIcon; tone: string; value: string; label: string; note: string }) {
  return (
    <div className={cn(panel, "p-4 sm:p-5")}>
      <span className={cn("mb-4 flex size-10 items-center justify-center rounded-xl", tone)}>
        <Icon className="size-5" aria-hidden />
      </span>
      <p className="font-display text-4xl leading-none tabular-nums">{value}</p>
      <p className="mt-2 text-sm text-muted-foreground">{label}</p>
      <p className="mt-3 text-xs font-medium text-muted-foreground">{note}</p>
    </div>
  );
}

function AnalyticsPage() {
  const ready = useStoreReady();
  const { applications, interviews } = useAppState();
  const ui = useUi();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  if (!ready) return <PageSkeleton />;

  const range = search.months === 12 ? 12 : 6;
  const stats = computeStats(applications, interviews, new Date(), range);
  const funnel = [
    { label: "Applied", count: stats.total, color: STATUS_COLOR.applied },
    { label: "Reached assessment", count: stats.reachedAssessment, color: STATUS_COLOR.assessment },
    { label: "Reached interview", count: stats.reachedInterview, color: STATUS_COLOR.interview },
    { label: "Selected", count: stats.byStatus.selected, color: STATUS_COLOR.selected },
  ];

  return (
    <div>
      <PageHeader
        title="Analytics & Reports"
        description="Every number here is worked out from your application records."
        crumbs={[{ label: "Dashboard", to: "/" }, { label: "Analytics & Reports" }]}
        actions={
          <div role="group" aria-label="Chart period" className="inline-flex rounded-full bg-muted p-1">
            {[6, 12].map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={range === m}
                onClick={() => void navigate({ to: ".", search: m === 6 ? {} : { months: m }, replace: true })}
                className={cn(
                  "min-h-9 cursor-pointer rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                  range === m ? "bg-card shadow-card" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m} months
              </button>
            ))}
          </div>
        }
      />

      {stats.total === 0 ? (
        <div className={panel}>
          <EmptyState
            icon={ChartColumn}
            title="No data to analyse yet"
            description="Add a few applications and your rates, trends and busiest periods will appear here."
            action={
              <Button variant="cta" onClick={() => ui.openApplication()}>
                <Plus /> Add Application
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Kpi icon={Briefcase} tone="bg-ink text-ink-foreground" value={String(stats.total)} label="Total applications" note={`${stats.thisMonth} sent this month`} />
            <Kpi icon={Trophy} tone="bg-success/14 text-success" value={`${stats.selectionRate}%`} label="Selection rate" note={`${stats.byStatus.selected} of ${stats.total} selected`} />
            <Kpi icon={Target} tone="bg-primary text-primary-foreground" value={`${stats.interviewRate}%`} label="Interview conversion rate" note={`${stats.reachedInterview} of ${stats.total} reached an interview`} />
            <Kpi icon={ThumbsDown} tone="bg-destructive/12 text-destructive" value={`${stats.rejectionRate}%`} label="Rejection rate" note={`${stats.byStatus.rejected} of ${stats.total} rejected`} />
          </div>

          <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className={cn(panel, "min-w-0 p-5 sm:p-6")} aria-labelledby="per-month">
              <h2 id="per-month" className="text-xl font-medium">Applications per month</h2>
              <p className="mt-1 text-sm text-muted-foreground">Last {range} months, by application date</p>
              <div className="mt-4">
                <PillBars data={stats.months} height={260} />
              </div>
            </section>
            <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="distribution">
              <h2 id="distribution" className="text-xl font-medium">Status distribution</h2>
              <div className="mt-4">
                <StatusDonut byStatus={stats.byStatus} total={stats.total} size={170} />
              </div>
              <div className="mt-5">
                <StatusLegend byStatus={stats.byStatus} total={stats.total} />
              </div>
            </section>
          </div>

          <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
            <section className={cn(panel, "min-w-0 p-5 sm:p-6")} aria-labelledby="trend">
              <h2 id="trend" className="text-xl font-medium">Monthly application trend</h2>
              <p className="mt-1 text-sm text-muted-foreground">Running total of applications sent</p>
              <div className="mt-4">
                <TrendArea data={stats.cumulative} />
              </div>
            </section>
            <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="funnel">
              <h2 id="funnel" className="text-xl font-medium">Recruitment funnel</h2>
              <p className="mt-1 text-sm text-muted-foreground">How far your applications got</p>
              <ul className="mt-5 space-y-4">
                {funnel.map((f) => {
                  const share = Math.round((f.count / stats.total) * 100);
                  return (
                    <li key={f.label}>
                      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-medium">{f.label}</span>
                        <span className="tabular-nums text-muted-foreground">
                          <span className="font-semibold text-foreground">{f.count}</span> · {share}%
                        </span>
                      </div>
                      <div className="h-3.5 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${f.label}: ${share}%`}>
                        <div className="h-full rounded-full transition-[width] duration-500" style={{ width: `${share}%`, background: f.color }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="mt-5 flex items-center gap-2 rounded-2xl bg-muted p-3 text-sm">
                <Percent className="size-4 shrink-0 text-primary" aria-hidden />
                <span>
                  <span className="font-semibold">{stats.offerFromInterviewRate}%</span> of applications that reached an interview ended in an offer.
                </span>
              </p>
            </section>
          </div>

          <section className="grid gap-5 rounded-3xl bg-ink p-5 text-ink-foreground shadow-card sm:p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-labelledby="active">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ink-foreground/30 px-3 py-1 text-xs font-semibold">
                <CalendarRange className="size-3.5" aria-hidden /> Most active period
              </span>
              <h2 id="active" className="mt-4 text-3xl font-medium">{stats.bestMonth?.label ?? "—"}</h2>
              <p className="mt-1 text-sm text-ink-muted">
                {stats.bestMonth ? `${stats.bestMonth.count} ${stats.bestMonth.count === 1 ? "application" : "applications"} sent — your busiest month so far.` : "No dated applications yet."}
              </p>
              {stats.bestWeekday && (
                <p className="mt-4 text-sm">
                  You apply most often on <span className="font-semibold">{stats.bestWeekday.label}s</span> ({stats.bestWeekday.count} applications).
                </p>
              )}
            </div>
            <div className="min-w-0 rounded-2xl bg-card p-4 text-card-foreground">
              <p className="mb-2 text-sm font-medium">Applications by weekday</p>
              <WeekdayBars data={stats.weekdays} />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
