import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { BellPlus, CalendarPlus, ExternalLink, FileText, FileX, Paperclip, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  CompanyAvatar,
  ConfirmDialog,
  EmptyState,
  InterviewBadge,
  PageHeader,
  PageSkeleton,
  PriorityBadge,
  SampleBadge,
  STATUS_DOT,
  StatusBadge,
  panel,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUi } from "@/components/ui-context";
import { fmtDate, fmtMoney, fmtTime } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { actions, useAppState, useStoreReady } from "@/lib/store";
import { DOC_LABEL, STATUSES, STATUS_LABEL, type Status } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/applications/$id")({
  head: () => ({
    meta: [...pageHead("Application details", "Company, timeline, interviews, notes and documents for one application.").meta, { name: "robots", content: "noindex" }],
  }),
  component: ApplicationDetails,
});

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium">{children}</dd>
    </div>
  );
}

function ApplicationDetails() {
  const { id } = Route.useParams();
  const ready = useStoreReady();
  const { applications, interviews, documents, settings } = useAppState();
  const ui = useUi();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);

  if (!ready) return <PageSkeleton />;
  const app = applications.find((a) => a.id === id);
  if (!app) {
    return (
      <div className={panel}>
        <EmptyState
          icon={FileX}
          title="Application not found"
          description="It may have been deleted, or the link is out of date."
          action={
            <Button asChild variant="cta">
              <Link to="/applications">Back to My Applications</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const history = interviews.filter((i) => i.applicationId === app.id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const attached = documents.filter((d) => app.documentIds.includes(d.id));
  const timeline = [...app.timeline].sort((a, b) => a.date.localeCompare(b.date));
  const toggleDoc = (docId: string) =>
    actions.setApplicationDocuments(app.id, app.documentIds.includes(docId) ? app.documentIds.filter((d) => d !== docId) : [...app.documentIds, docId]);

  return (
    <div>
      <PageHeader
        title={app.company}
        description={app.role}
        crumbs={[{ label: "Dashboard", to: "/" }, { label: "My Applications", to: "/applications" }, { label: app.company }]}
        actions={
          <>
            <Button variant="soft" className="h-11 px-4" onClick={() => ui.openApplication(app.id)}>
              <Pencil /> Edit
            </Button>
            <Button variant="soft" className="h-11 px-4 text-destructive hover:text-destructive" onClick={() => setConfirming(true)}>
              <Trash2 /> Delete
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="company-title">
            <div className="flex flex-wrap items-center gap-3">
              <CompanyAvatar name={app.company} className="size-12 text-sm" />
              <div className="min-w-0 flex-1">
                <h2 id="company-title" className="truncate text-xl font-medium">Company & job information</h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <StatusBadge status={app.status} />
                  <PriorityBadge priority={app.priority} />
                  {app.isSample && <SampleBadge />}
                </div>
              </div>
            </div>
            <dl className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <Info label="Job role">{app.role}</Info>
              <Info label="Location">{app.location || "—"}</Info>
              <Info label="Stipend">{fmtMoney(app.stipend, settings.currency)}</Info>
              <Info label="Applied on">{fmtDate(app.appliedOn, settings.dateFormat)}</Info>
              <Info label="Follow-up date">{fmtDate(app.followUpDate, settings.dateFormat)}</Info>
              <Info label="Links">
                <span className="flex flex-wrap gap-x-4 gap-y-1">
                  {app.website && (
                    <a href={app.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                      Website <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  )}
                  {app.link && (
                    <a href={app.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">
                      Application <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  )}
                  {!app.website && !app.link && "—"}
                </span>
              </Info>
            </dl>
            {app.description && (
              <div className="mt-5 border-t pt-5">
                <h3 className="text-sm font-semibold">Job description</h3>
                <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">{app.description}</p>
              </div>
            )}
          </section>

          <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="notes-title">
            <h2 id="notes-title" className="text-xl font-medium">Personal notes</h2>
            {app.notes ? (
              <p className="mt-3 whitespace-pre-wrap text-sm">{app.notes}</p>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">
                No notes yet.{" "}
                <button type="button" className="cursor-pointer font-semibold text-primary hover:underline" onClick={() => ui.openApplication(app.id)}>
                  Add some
                </button>
              </p>
            )}
          </section>

          <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="interviews-title">
            <div className="flex items-center justify-between gap-3">
              <h2 id="interviews-title" className="text-xl font-medium">Interview history</h2>
              <Button variant="soft" size="sm" onClick={() => ui.openInterview({ applicationId: app.id })}>
                <CalendarPlus /> Add interview
              </Button>
            </div>
            {history.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">No interviews recorded for this application.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {history.map((i) => (
                  <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl bg-muted p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{i.round || "Interview"}</p>
                      <p className="text-xs text-muted-foreground">
                        {fmtDate(i.date, settings.dateFormat)} · {fmtTime(i.time)} · {i.mode === "online" ? "Online" : "In person"}
                      </p>
                      {i.notes && <p className="mt-1 text-xs text-muted-foreground">{i.notes}</p>}
                    </div>
                    <div className="flex items-center gap-1">
                      <InterviewBadge status={i.status} />
                      <Button variant="ghost" size="icon" className="rounded-full" aria-label={`Edit ${i.round || "interview"}`} onClick={() => ui.openInterview({ id: i.id })}>
                        <Pencil />
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-4 sm:space-y-5">
          <section className="rounded-3xl bg-ink p-5 text-ink-foreground shadow-card sm:p-6" aria-labelledby="status-title">
            <h2 id="status-title" className="text-xl font-medium">Application status</h2>
            <p className="mt-1 text-sm text-ink-muted">Changing it also updates the pipeline and your statistics.</p>
            <Select
              value={app.status}
              onValueChange={(v) => {
                const status = v as Status;
                void actions.moveApplication(app.id, status).then(() => {
                  toast.success(`Status changed to ${STATUS_LABEL[status]}`);
                }).catch((error: unknown) => {
                  toast.error("Couldn't update the application status.", {
                    description: error instanceof Error ? error.message : "Please try again.",
                  });
                });
              }}
            >
              <SelectTrigger aria-label="Application status" className="mt-4 h-11 rounded-full border-0 bg-card text-card-foreground">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button className="mt-3 h-11 w-full rounded-full bg-ink-foreground/12 text-ink-foreground hover:bg-ink-foreground/20" onClick={() => ui.openReminder({ applicationId: app.id })}>
              <BellPlus /> Add a reminder
            </Button>
          </section>

          <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="timeline-title">
            <h2 id="timeline-title" className="text-xl font-medium">Recruitment timeline</h2>
            <ol className="mt-4">
              {timeline.map((e, i) => (
                <li key={e.id} className="relative flex gap-3 pb-5 last:pb-0">
                  {i < timeline.length - 1 && <span className="absolute left-[5px] top-4 h-full w-px bg-border" aria-hidden />}
                  <span className={cn("relative mt-1.5 size-[11px] shrink-0 rounded-full ring-4 ring-card", e.status ? STATUS_DOT[e.status] : "bg-muted-foreground")} aria-hidden />
                  <div>
                    <p className="text-sm font-semibold">{e.label}</p>
                    <p className="text-xs text-muted-foreground">{fmtDate(e.date, settings.dateFormat)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="docs-title">
            <div className="flex items-center justify-between gap-3">
              <h2 id="docs-title" className="text-xl font-medium">Documents submitted</h2>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="soft" size="sm">
                    <Paperclip /> Attach
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-72 rounded-2xl p-3">
                  {documents.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No documents uploaded yet.{" "}
                      <Link to="/documents" className="font-semibold text-primary hover:underline">
                        Open Document Manager
                      </Link>
                    </p>
                  ) : (
                    <ul className="max-h-64 space-y-1 overflow-y-auto">
                      {documents.map((d) => (
                        <li key={d.id}>
                          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg p-2 text-sm hover:bg-accent">
                            <Checkbox checked={app.documentIds.includes(d.id)} onCheckedChange={() => toggleDoc(d.id)} />
                            <span className="min-w-0 truncate">{d.name}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </PopoverContent>
              </Popover>
            </div>
            {attached.length === 0 ? (
              <p className="mt-3 text-sm text-muted-foreground">Attach the resume or cover letter you sent with this application.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {attached.map((d) => (
                  <li key={d.id} className="flex items-center gap-3 rounded-2xl bg-muted p-3">
                    <FileText className="size-5 shrink-0 text-primary" aria-hidden />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{d.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {DOC_LABEL[d.category]}
                        {d.version && ` · ${d.version}`}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Delete ${app.company}?`}
        description="This removes the application with its interviews and reminders. It can't be undone."
        onConfirm={() => {
          void actions.deleteApplication(app.id).then(() => {
            toast.success(`${app.company} deleted`);
            return navigate({ to: "/applications" });
          }).catch((error: unknown) => {
            toast.error("Couldn't delete this application.", {
              description: error instanceof Error ? error.message : "Please try again.",
            });
          });
        }}
      />
    </div>
  );
}
