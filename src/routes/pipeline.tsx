import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowRightLeft, Briefcase, ExternalLink, Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CompanyAvatar, EmptyState, PageHeader, PageSkeleton, PriorityBadge, STATUS_DOT, SampleBadge, StatusBadge, panel } from "@/components/common";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useUi } from "@/components/ui-context";
import { fmtDate } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { actions, useAppState, useStoreReady } from "@/lib/store";
import { STATUSES, STATUS_LABEL, type Application, type Status } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/pipeline")({
  head: () => pageHead("Application Pipeline", "Drag applications between stages as they move through recruitment."),
  component: PipelinePage,
});

function move(app: Application, status: Status) {
  if (app.status === status) return;
  void actions.moveApplication(app.id, status).then(() => {
    toast.success(`${app.company} moved to ${STATUS_LABEL[status]}`);
  }).catch((error: unknown) => {
    toast.error("Couldn't update the application status.", {
      description: error instanceof Error ? error.message : "Please try again.",
    });
  });
}

function CardBody({ app, dateFormat, overlay }: { app: Application; dateFormat: string; overlay?: boolean }) {
  return (
    <>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <CompanyAvatar name={app.company} className="size-9" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{app.company}</p>
          <p className="truncate text-xs text-muted-foreground">{app.role}</p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <StatusBadge status={app.status} />
        <PriorityBadge priority={app.priority} />
        {app.isSample && <SampleBadge />}
      </div>
      <p className={cn("mt-3 text-xs text-muted-foreground", overlay && "pb-1")}>Applied {fmtDate(app.appliedOn, dateFormat)}</p>
    </>
  );
}

function PipelineCard({ app, dateFormat }: { app: Application; dateFormat: string }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: app.id });
  return (
    <li
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-label={`${app.company}, ${app.role}. Press space to pick up and move between stages.`}
      className={cn(
        "cursor-grab touch-manipulation select-none rounded-2xl bg-card p-3.5 shadow-card transition-shadow hover:shadow-pop focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
        isDragging && "opacity-40",
      )}
    >
      <CardBody app={app} dateFormat={dateFormat} />
      <div className="mt-2 flex items-center justify-between border-t pt-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="sm" className="-ml-2 rounded-full text-xs" aria-label={`Move ${app.company} to another stage`}>
              <ArrowRightLeft /> Move
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="rounded-xl">
            <DropdownMenuLabel>Move to</DropdownMenuLabel>
            {STATUSES.filter((s) => s !== app.status).map((s) => (
              <DropdownMenuItem key={s} onSelect={() => move(app, s)}>
                <span className={cn("size-2 rounded-full", STATUS_DOT[s])} aria-hidden /> {STATUS_LABEL[s]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Button asChild variant="ghost" size="sm" className="-mr-2 rounded-full text-xs">
          <Link to="/applications/$id" params={{ id: app.id }} aria-label={`Open ${app.company}`}>
            Open <ExternalLink />
          </Link>
        </Button>
      </div>
    </li>
  );
}

function Column({ status, apps, dateFormat }: { status: Status; apps: Application[]; dateFormat: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={`${STATUS_LABEL[status]} column, ${apps.length} applications`}
      data-testid={`column-${status}`}
      className={cn(
        "flex w-[78vw] max-w-72 shrink-0 snap-start flex-col rounded-3xl border-2 border-transparent bg-muted p-3 transition-colors sm:w-72 xl:w-auto xl:max-w-none xl:flex-1",
        isOver && "border-primary/50 bg-primary/8",
      )}
    >
      <header className="mb-3 flex items-center gap-2 px-1.5 pt-1">
        <span className={cn("size-2.5 rounded-full", STATUS_DOT[status])} aria-hidden />
        <h2 className="text-base font-medium">{STATUS_LABEL[status]}</h2>
        <span className="ml-auto rounded-full bg-card px-2.5 py-0.5 text-xs font-bold tabular-nums">{apps.length}</span>
      </header>
      {apps.length === 0 ? (
        <p className="flex min-h-28 flex-1 items-center justify-center rounded-2xl border border-dashed border-muted-foreground/30 p-4 text-center text-xs text-muted-foreground">
          Drop an application here
        </p>
      ) : (
        <ul className="min-h-28 flex-1 space-y-2.5">
          {apps.map((a) => (
            <PipelineCard key={a.id} app={a} dateFormat={dateFormat} />
          ))}
        </ul>
      )}
    </section>
  );
}

function PipelinePage() {
  const ready = useStoreReady();
  const { applications, settings } = useAppState();
  const ui = useUi();
  const [activeId, setActiveId] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 6 } }),
    useSensor(KeyboardSensor),
  );

  if (!ready) return <PageSkeleton />;

  const sorted = [...applications].sort((a, b) => b.appliedOn.localeCompare(a.appliedOn));
  const active = activeId ? applications.find((a) => a.id === activeId) : undefined;

  function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const app = applications.find((a) => a.id === e.active.id);
    const target = STATUSES.find((s) => s === e.over?.id);
    if (app && target) move(app, target);
  }

  return (
    <div>
      <PageHeader
        title="Application Pipeline"
        description="Drag a card to another stage — its status updates everywhere."
        crumbs={[{ label: "Dashboard", to: "/" }, { label: "Application Pipeline" }]}
        actions={
          <Button variant="cta" className="h-11 px-5" onClick={() => ui.openApplication()}>
            <Plus /> Add Application
          </Button>
        }
      />
      {applications.length === 0 ? (
        <div className={panel}>
          <EmptyState
            icon={Briefcase}
            title="Your pipeline is empty"
            description="Applications you add appear here as cards you can move between stages."
            action={
              <Button variant="cta" onClick={() => ui.openApplication()}>
                <Plus /> Add Application
              </Button>
            }
          />
        </div>
      ) : (
        <DndContext sensors={sensors} onDragStart={(e) => setActiveId(String(e.active.id))} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
          <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 xl:mx-0 xl:px-0">
            {STATUSES.map((s) => (
              <Column key={s} status={s} apps={sorted.filter((a) => a.status === s)} dateFormat={settings.dateFormat} />
            ))}
          </div>
          <DragOverlay>
            {active ? (
              <div className="w-64 rotate-2 cursor-grabbing rounded-2xl bg-card p-3.5 shadow-pop">
                <CardBody app={active} dateFormat={settings.dateFormat} overlay />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}
    </div>
  );
}
