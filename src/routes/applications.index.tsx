import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowDownUp, Briefcase, Eye, MoreHorizontal, Pencil, Plus, Search, SearchX, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { CompanyAvatar, ConfirmDialog, EmptyState, PageHeader, PageSkeleton, PriorityBadge, SampleBadge, StatusBadge, panel } from "@/components/common";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useUi } from "@/components/ui-context";
import { fmtDate, fmtMoney } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { actions, useAppState, useStoreReady } from "@/lib/store";
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL, type Application } from "@/lib/types";
import { cn } from "@/lib/utils";

const searchSchema = z.object({
  q: z.string().optional(),
  status: z.string().optional(),
  priority: z.string().optional(),
  sort: z.string().optional(),
});

export const Route = createFileRoute("/applications/")({
  validateSearch: searchSchema,
  head: () => pageHead("My Applications", "Manage and track all your internship opportunities."),
  component: ApplicationsPage,
});

function RowActions({ app, onDelete }: { app: Application; onDelete: () => void }) {
  const ui = useUi();
  return (
    <div className="flex items-center justify-end gap-1">
      <Button asChild variant="ghost" size="icon" className="rounded-full">
        <Link to="/applications/$id" params={{ id: app.id }} aria-label={`View details for ${app.company}`}>
          <Eye />
        </Link>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="rounded-full" aria-label={`More actions for ${app.company}`}>
            <MoreHorizontal />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="rounded-xl">
          <DropdownMenuItem onSelect={() => ui.openApplication(app.id)}>
            <Pencil /> Edit
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onDelete} className="text-destructive focus:text-destructive">
            <Trash2 /> Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

function ApplicationsPage() {
  const ready = useStoreReady();
  const { applications, settings } = useAppState();
  const ui = useUi();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [deleting, setDeleting] = useState<Application | null>(null);

  if (!ready) return <PageSkeleton />;

  const q = (search.q ?? "").trim().toLowerCase();
  const status = STATUSES.find((s) => s === search.status);
  const priority = PRIORITIES.find((p) => p === search.priority);
  const sort = search.sort === "oldest" || search.sort === "newest" ? search.sort : settings.defaultSort;

  const setSearch = (patch: z.infer<typeof searchSchema>) =>
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next = { ...prev, ...patch };
        return {
          ...(next.q ? { q: next.q } : {}),
          ...(next.status ? { status: next.status } : {}),
          ...(next.priority ? { priority: next.priority } : {}),
          ...(next.sort ? { sort: next.sort } : {}),
        };
      },
    });

  const rows = applications
    .filter((a) => (!q || a.company.toLowerCase().includes(q) || a.role.toLowerCase().includes(q)) && (!status || a.status === status) && (!priority || a.priority === priority))
    .sort((a, b) => (sort === "newest" ? b.appliedOn.localeCompare(a.appliedOn) : a.appliedOn.localeCompare(b.appliedOn)));
  const filtered = Boolean(q || status || priority);
  const cell = settings.density === "compact" ? "px-4 py-2" : "px-4 py-3.5";

  return (
    <div>
      <PageHeader
        title="My Applications"
        description="Manage and track all your internship opportunities."
        crumbs={[{ label: "Dashboard", to: "/" }, { label: "My Applications" }]}
        actions={
          <Button variant="cta" className="h-11 px-5" onClick={() => ui.openApplication()}>
            <Plus /> Add New Application
          </Button>
        }
      />

      <div className={cn(panel, "mb-4 grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_180px_170px_auto]")}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            aria-label="Search applications by company or role"
            placeholder="Search by company or role"
            value={search.q ?? ""}
            onChange={(e) => setSearch({ q: e.target.value })}
            className="h-11 rounded-full bg-muted pl-10"
          />
        </div>
        <Select value={status ?? "all"} onValueChange={(v) => setSearch({ status: v === "all" ? "" : v })}>
          <SelectTrigger aria-label="Filter by status" className="h-11 rounded-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={priority ?? "all"} onValueChange={(v) => setSearch({ priority: v === "all" ? "" : v })}>
          <SelectTrigger aria-label="Filter by priority" className="h-11 rounded-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            {PRIORITIES.map((p) => (
              <SelectItem key={p} value={p}>
                {PRIORITY_LABEL[p]} priority
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button variant="soft" className="h-11 px-4" onClick={() => setSearch({ sort: sort === "newest" ? "oldest" : "newest" })}>
          <ArrowDownUp /> {sort === "newest" ? "Newest first" : "Oldest first"}
        </Button>
      </div>

      <p className="mb-3 px-1 text-sm text-muted-foreground" aria-live="polite">
        Showing {rows.length} of {applications.length} applications
      </p>

      {rows.length === 0 ? (
        <div className={panel}>
          {filtered ? (
            <EmptyState
              icon={SearchX}
              title="No applications match"
              description="Try a different search or clear the filters."
              action={
                <Button variant="soft" onClick={() => setSearch({ q: "", status: "", priority: "" })}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Briefcase}
              title="No applications yet"
              description="Add your first internship application to start tracking it here."
              action={
                <Button variant="cta" onClick={() => ui.openApplication()}>
                  <Plus /> Add New Application
                </Button>
              }
            />
          )}
        </div>
      ) : (
        <>
          <div className={cn(panel, "hidden overflow-x-auto lg:block")}>
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b text-xs uppercase tracking-wider text-muted-foreground">
                  {["Company", "Job Role", "Location", "Application Date", "Stipend", "Status", "Priority"].map((h) => (
                    <th key={h} scope="col" className="px-4 py-3.5 font-semibold">
                      {h}
                    </th>
                  ))}
                  <th scope="col" className="px-4 py-3.5 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((a) => (
                  <tr key={a.id} className="transition-colors hover:bg-muted/60">
                    <td className={cell}>
                      <Link to="/applications/$id" params={{ id: a.id }} className="flex items-center gap-3 rounded-lg">
                        <CompanyAvatar name={a.company} className="size-9" />
                        <span className="font-semibold">{a.company}</span>
                        {a.isSample && <SampleBadge />}
                      </Link>
                    </td>
                    <td className={cell}>{a.role}</td>
                    <td className={cn(cell, "text-muted-foreground")}>{a.location || "—"}</td>
                    <td className={cn(cell, "whitespace-nowrap text-muted-foreground")}>{fmtDate(a.appliedOn, settings.dateFormat)}</td>
                    <td className={cn(cell, "whitespace-nowrap tabular-nums")}>{fmtMoney(a.stipend, settings.currency)}</td>
                    <td className={cell}>
                      <StatusBadge status={a.status} />
                    </td>
                    <td className={cell}>
                      <PriorityBadge priority={a.priority} />
                    </td>
                    <td className={cell}>
                      <RowActions app={a} onDelete={() => setDeleting(a)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="grid gap-3 sm:grid-cols-2 lg:hidden">
            {rows.map((a) => (
              <li key={a.id} className={cn(panel, "p-4")}>
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
                  <CompanyAvatar name={a.company} />
                  <div className="min-w-0">
                    <p className="flex items-center gap-2">
                      <span className="truncate font-semibold">{a.company}</span>
                      {a.isSample && <SampleBadge />}
                    </p>
                    <p className="truncate text-sm text-muted-foreground">{a.role}</p>
                  </div>
                  <RowActions app={a} onDelete={() => setDeleting(a)} />
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <StatusBadge status={a.status} />
                  <PriorityBadge priority={a.priority} />
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-muted-foreground">Applied</dt>
                    <dd>{fmtDate(a.appliedOn, settings.dateFormat)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Stipend</dt>
                    <dd className="tabular-nums">{fmtMoney(a.stipend, settings.currency)}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-muted-foreground">Location</dt>
                    <dd className="truncate">{a.location || "—"}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.company ?? "application"}?`}
        description="This removes the application with its interviews and reminders. It can't be undone."
        onConfirm={() => {
          if (!deleting) return;
          const app = deleting;
          void actions.deleteApplication(app.id).then(() => {
            toast.success(`${app.company} deleted`);
            setDeleting(null);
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
