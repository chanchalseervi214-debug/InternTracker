import { Link } from "@tanstack/react-router";
import { ChevronRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { initials } from "@/lib/format";
import { PRIORITY_LABEL, STATUS_LABEL, type InterviewStatus, type Priority, type Status } from "@/lib/types";
import { cn } from "@/lib/utils";

export const panel = "rounded-3xl bg-card text-card-foreground shadow-card";

export function PageHeader({
  title,
  description,
  crumbs,
  actions,
}: {
  title: string;
  description: string;
  crumbs?: { label: string; to?: "/" | "/applications" }[];
  actions?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-col gap-4 sm:mb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {crumbs && (
          <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
            {crumbs.map((c, i) => (
              <span key={c.label} className="flex items-center gap-1">
                {i > 0 && <ChevronRight className="size-3" aria-hidden />}
                {c.to ? (
                  <Link to={c.to} className="rounded hover:text-foreground">
                    {c.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-foreground">
                    {c.label}
                  </span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="text-3xl font-medium tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const STATUS_CLASS: Record<Status, string> = {
  applied: "bg-info/12 text-info",
  assessment: "bg-warning/15 text-warning",
  interview: "bg-primary/12 text-primary",
  selected: "bg-success/14 text-success",
  rejected: "bg-destructive/12 text-destructive",
};
export const STATUS_DOT: Record<Status, string> = {
  applied: "bg-info",
  assessment: "bg-warning",
  interview: "bg-primary",
  selected: "bg-success",
  rejected: "bg-destructive",
};
export const STATUS_COLOR: Record<Status, string> = {
  applied: "var(--info)",
  assessment: "var(--spark)",
  interview: "var(--primary)",
  selected: "var(--success)",
  rejected: "var(--destructive)",
};

const pill = "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold";

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={cn(pill, STATUS_CLASS[status])}>
      <span className={cn("size-1.5 rounded-full", STATUS_DOT[status])} aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

const PRIORITY_CLASS: Record<Priority, string> = {
  high: "border-destructive/30 text-destructive",
  medium: "border-warning/35 text-warning",
  low: "border-border text-muted-foreground",
};
export function PriorityBadge({ priority }: { priority: Priority }) {
  return <span className={cn(pill, "border bg-transparent", PRIORITY_CLASS[priority])}>{PRIORITY_LABEL[priority]}</span>;
}

const INTERVIEW_CLASS: Record<InterviewStatus, string> = {
  upcoming: "bg-primary/12 text-primary",
  completed: "bg-success/14 text-success",
  cancelled: "bg-muted text-muted-foreground line-through",
};
export const INTERVIEW_TINT: Record<InterviewStatus, string> = {
  upcoming: "border-primary/25 bg-primary/10 text-foreground",
  completed: "border-success/25 bg-success/10 text-foreground",
  cancelled: "border-border bg-muted text-muted-foreground line-through",
};
export function InterviewBadge({ status }: { status: InterviewStatus }) {
  return <span className={cn(pill, "capitalize", INTERVIEW_CLASS[status])}>{status}</span>;
}

export function SampleBadge() {
  return (
    <span
      className="inline-flex items-center rounded-md border border-dashed border-muted-foreground/40 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
      title="Sample record for demonstration"
    >
      Sample
    </span>
  );
}

const AVATAR_TONES = [
  "bg-ink text-ink-foreground",
  "bg-primary text-primary-foreground",
  "bg-primary-soft text-foreground",
  "bg-muted text-foreground",
];
export function CompanyAvatar({ name, className }: { name: string; className?: string }) {
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 997;
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-xl text-xs font-bold",
        AVATAR_TONES[hash % AVATAR_TONES.length],
        className,
      )}
    >
      {initials(name)}
    </span>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-12 text-center", className)}>
      <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Icon className="size-6" aria-hidden />
      </span>
      <h3 className="text-lg font-medium">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-9 w-64 rounded-xl" />
        <Skeleton className="h-4 w-80 max-w-full rounded-lg" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-3xl" />
        ))}
      </div>
      <Skeleton className="h-72 rounded-3xl" />
      <Skeleton className="h-56 rounded-3xl" />
    </div>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Delete",
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="rounded-3xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel className="rounded-full">Cancel</AlertDialogCancel>
          <AlertDialogAction
            className="rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={onConfirm}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

interface FieldBase {
  id: string;
  label: string;
  error?: string | undefined;
  required?: boolean;
  className?: string;
}

function FieldShell({ id, label, error, required, className, children }: FieldBase & { children: ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>
        {label}
        {required && (
          <span className="text-destructive" aria-hidden>
            {" "}
            *
          </span>
        )}
      </Label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

const inputClass = "h-10 rounded-xl bg-card";

export function TextField({
  value,
  onChange,
  type = "text",
  placeholder,
  ...base
}: FieldBase & { value: string; onChange: (v: string) => void; type?: string; placeholder?: string }) {
  return (
    <FieldShell {...base}>
      <Input
        id={base.id}
        type={type}
        value={value}
        placeholder={placeholder}
        required={base.required}
        aria-invalid={base.error ? true : undefined}
        aria-describedby={base.error ? `${base.id}-error` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className={cn(inputClass, base.error && "border-destructive")}
        {...(type === "number" ? { min: 0, inputMode: "numeric" as const } : {})}
      />
    </FieldShell>
  );
}

export function AreaField({
  value,
  onChange,
  placeholder,
  rows = 3,
  ...base
}: FieldBase & { value: string; onChange: (v: string) => void; placeholder?: string; rows?: number }) {
  return (
    <FieldShell {...base}>
      <Textarea
        id={base.id}
        value={value}
        rows={rows}
        placeholder={placeholder}
        aria-invalid={base.error ? true : undefined}
        aria-describedby={base.error ? `${base.id}-error` : undefined}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl bg-card"
      />
    </FieldShell>
  );
}

export function SelectField({
  value,
  onChange,
  options,
  ...base
}: FieldBase & { value: string; onChange: (v: string) => void; options: readonly { value: string; label: string }[] }) {
  return (
    <FieldShell {...base}>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={base.id} className={inputClass}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FieldShell>
  );
}
