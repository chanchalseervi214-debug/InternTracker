import { Link, createFileRoute } from "@tanstack/react-router";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { AlarmClock, BellPlus, BellRing, CheckCheck, CircleAlert, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog, EmptyState, PageHeader, PageSkeleton, SampleBadge, panel } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useUi } from "@/components/ui-context";
import { fmtDate, todayStr } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { actions, useAppState, useStoreReady } from "@/lib/store";
import type { Reminder } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/reminders")({
  head: () => pageHead("Reminders & Follow-ups", "Upcoming, overdue and completed follow-ups for your applications."),
  component: RemindersPage,
});

function dueLabel(date: string, today: string): string {
  const days = differenceInCalendarDays(parseISO(date), parseISO(today));
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days > 1) return `In ${days} days`;
  return days === -1 ? "1 day overdue" : `${-days} days overdue`;
}

function RemindersPage() {
  const ready = useStoreReady();
  const { reminders, applications, settings } = useAppState();
  const ui = useUi();
  const [deleting, setDeleting] = useState<Reminder | null>(null);
  if (!ready) return <PageSkeleton />;

  const today = todayStr();
  const open = reminders.filter((r) => !r.completed).sort((a, b) => a.date.localeCompare(b.date));
  const overdue = open.filter((r) => r.date < today);
  const upcoming = open.filter((r) => r.date >= today);
  const completed = reminders.filter((r) => r.completed).sort((a, b) => b.completedAt.localeCompare(a.completedAt));

  const row = (r: Reminder) => {
    const app = r.applicationId ? applications.find((a) => a.id === r.applicationId) : undefined;
    const late = !r.completed && r.date < today;
    return (
      <li key={r.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 rounded-2xl bg-muted p-3.5">
        <Checkbox
          checked={r.completed}
          aria-label={r.completed ? `Mark "${r.title}" as not done` : `Mark "${r.title}" as completed`}
          className="mt-0.5 size-5 rounded-md"
          onCheckedChange={() => {
            actions.toggleReminder(r.id);
            toast.success(r.completed ? "Reminder reopened" : "Reminder completed");
          }}
        />
        <div className="min-w-0">
          <p className={cn("flex flex-wrap items-center gap-2 text-sm font-semibold", r.completed && "text-muted-foreground line-through")}>
            <span className="break-words">{r.title}</span>
            {r.isSample && <SampleBadge />}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span className={cn("rounded-md px-2 py-0.5 font-bold", r.completed ? "bg-success/14 text-success" : late ? "bg-destructive/12 text-destructive" : r.date === today ? "bg-spark/25 text-foreground" : "bg-card text-foreground")}>
              {r.completed ? `Done ${fmtDate(r.completedAt, settings.dateFormat)}` : dueLabel(r.date, today)}
            </span>
            <span>{fmtDate(r.date, settings.dateFormat)}</span>
            {app && (
              <Link to="/applications/$id" params={{ id: app.id }} className="font-semibold text-primary hover:underline">
                {app.company}
              </Link>
            )}
          </p>
          {r.notes && <p className="mt-1.5 text-xs text-muted-foreground">{r.notes}</p>}
        </div>
        <div className="flex">
          <Button variant="ghost" size="icon" className="rounded-full" aria-label={`Edit "${r.title}"`} onClick={() => ui.openReminder({ id: r.id })}>
            <Pencil />
          </Button>
          <Button variant="ghost" size="icon" className="rounded-full text-destructive hover:text-destructive" aria-label={`Delete "${r.title}"`} onClick={() => setDeleting(r)}>
            <Trash2 />
          </Button>
        </div>
      </li>
    );
  };

  const summary = [
    { label: "Overdue", count: overdue.length, icon: CircleAlert, tone: "bg-destructive/12 text-destructive" },
    { label: "Upcoming", count: upcoming.length, icon: AlarmClock, tone: "bg-primary text-primary-foreground" },
    { label: "Completed", count: completed.length, icon: CheckCheck, tone: "bg-success/14 text-success" },
  ];

  return (
    <div>
      <PageHeader
        title="Reminders & Follow-ups"
        description="Reminders show here and on your dashboard — nothing is emailed or sent to your phone."
        crumbs={[{ label: "Dashboard", to: "/" }, { label: "Reminders & Follow-ups" }]}
        actions={
          <Button variant="cta" className="h-11 px-5" onClick={() => ui.openReminder()}>
            <BellPlus /> Add Reminder
          </Button>
        }
      />

      {reminders.length === 0 ? (
        <div className={panel}>
          <EmptyState
            icon={BellRing}
            title="No reminders yet"
            description="Add a reminder, or set a follow-up date on an application, and it will appear here."
            action={
              <Button variant="cta" onClick={() => ui.openReminder()}>
                <BellPlus /> Add Reminder
              </Button>
            }
          />
        </div>
      ) : (
        <div className="space-y-4 sm:space-y-5">
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            {summary.map((s) => (
              <div key={s.label} className={cn(panel, "p-4 sm:p-5")}>
                <span className={cn("mb-3 flex size-9 items-center justify-center rounded-xl", s.tone)}>
                  <s.icon className="size-4.5" aria-hidden />
                </span>
                <p className="font-display text-3xl leading-none tabular-nums sm:text-4xl">{s.count}</p>
                <p className="mt-1.5 text-xs text-muted-foreground sm:text-sm">{s.label}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
            <div className="space-y-4 sm:space-y-5">
              <section className={cn(panel, "p-5")} aria-labelledby="overdue-title">
                <h2 id="overdue-title" className="text-lg font-medium">Overdue follow-ups</h2>
                {overdue.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Nothing overdue. Nice work.</p> : <ul className="mt-3 space-y-2">{overdue.map(row)}</ul>}
              </section>
              <section className={cn(panel, "p-5")} aria-labelledby="upcoming-title">
                <h2 id="upcoming-title" className="text-lg font-medium">Upcoming follow-ups</h2>
                {upcoming.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No upcoming reminders.</p> : <ul className="mt-3 space-y-2">{upcoming.map(row)}</ul>}
              </section>
            </div>
            <section className={cn(panel, "p-5 lg:self-start")} aria-labelledby="completed-title">
              <h2 id="completed-title" className="text-lg font-medium">Completed reminders</h2>
              {completed.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Reminders you tick off will move here.</p> : <ul className="mt-3 space-y-2">{completed.map(row)}</ul>}
            </section>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this reminder?"
        description={`"${deleting?.title ?? ""}" will be removed. This can't be undone.`}
        onConfirm={() => {
          if (!deleting) return;
          void actions.deleteReminder(deleting.id).then(() => {
            toast.success("Reminder deleted");
            setDeleting(null);
          }).catch((error: unknown) => {
            toast.error("Couldn't delete this reminder.", {
              description: error instanceof Error ? error.message : "Please try again.",
            });
          });
        }}
      />
    </div>
  );
}
