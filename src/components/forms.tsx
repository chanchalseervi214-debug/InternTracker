import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AreaField, SelectField, TextField } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { todayStr } from "@/lib/format";
import { actions, useAppState } from "@/lib/store";
import {
  INTERVIEW_STATUSES,
  PRIORITIES,
  PRIORITY_LABEL,
  STATUSES,
  STATUS_LABEL,
  type InterviewStatus,
  type Priority,
  type Status,
} from "@/lib/types";

type Errors<T> = Partial<Record<keyof T, string>>;

const dialogClass = "max-h-[92dvh] overflow-y-auto rounded-3xl sm:max-w-2xl";

function normalizeUrl(value: string): string | null {
  const v = value.trim();
  if (!v) return "";
  const withScheme = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const url = new URL(withScheme);
    return url.hostname.includes(".") ? url.toString() : null;
  } catch {
    return null;
  }
}

const NO_APP = "none";

function FormActions({
  onCancel,
  label,
  disabled = false,
}: {
  onCancel: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <DialogFooter className="gap-2 pt-2">
      <Button type="button" variant="soft" onClick={onCancel}>
        Cancel
      </Button>
      <Button type="submit" variant="cta" disabled={disabled}>
        {label}
      </Button>
    </DialogFooter>
  );
}

/* ---------- Application ---------- */

function ApplicationForm({ id, onDone }: { id: string | null; onDone: () => void }) {
  const { applications } = useAppState();
  const existing = id ? applications.find((a) => a.id === id) : undefined;
  const [f, setF] = useState(() => ({
    company: existing?.company ?? "",
    role: existing?.role ?? "",
    website: existing?.website ?? "",
    link: existing?.link ?? "",
    location: existing?.location ?? "",
    description: existing?.description ?? "",
    appliedOn: existing?.appliedOn ?? todayStr(),
    stipend: existing?.stipend == null ? "" : String(existing.stipend),
    status: existing?.status ?? ("applied" as Status),
    priority: existing?.priority ?? ("medium" as Priority),
    followUpDate: existing?.followUpDate ?? "",
    notes: existing?.notes ?? "",
  }));
  const [errors, setErrors] = useState<Errors<typeof f>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof f>(key: K) => (value: (typeof f)[K]) => setF((p) => ({ ...p, [key]: value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Errors<typeof f> = {};
    if (!f.company.trim()) next.company = "Enter the company name.";
    if (!f.role.trim()) next.role = "Enter the job role.";
    if (!f.appliedOn) next.appliedOn = "Choose the application date.";
    const website = normalizeUrl(f.website);
    if (website === null) next.website = "Enter a valid web address, like company.com.";
    const link = normalizeUrl(f.link);
    if (link === null) next.link = "Enter a valid link to the application.";
    const stipend = f.stipend.trim() === "" ? null : Number(f.stipend);
    if (stipend !== null && (!Number.isFinite(stipend) || stipend < 0)) next.stipend = "Enter a positive number, or leave it empty.";
    if (f.followUpDate && f.appliedOn && f.followUpDate < f.appliedOn) next.followUpDate = "Follow-up can't be before the application date.";
    setErrors(next);
    if (Object.keys(next).length > 0) {
      toast.error("Please fix the highlighted fields.");
      return;
    }
    const input = {
      company: f.company.trim(),
      role: f.role.trim(),
      website: website ?? "",
      link: link ?? "",
      location: f.location.trim(),
      description: f.description.trim(),
      appliedOn: f.appliedOn,
      stipend,
      status: f.status,
      priority: f.priority,
      followUpDate: f.followUpDate,
      notes: f.notes.trim(),
    };
    setSaving(true);
    try {
      if (existing) {
        await actions.updateApplication(existing.id, input);
        toast.success(`${input.company} updated`);
      } else {
        await actions.addApplication(input);
        toast.success(`${input.company} added to your applications`);
      }
      onDone();
    } catch (error) {
      toast.error("Couldn't save this application.", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="app-company" label="Company Name" required value={f.company} onChange={set("company")} error={errors.company} />
        <TextField id="app-role" label="Job Role" required value={f.role} onChange={set("role")} error={errors.role} />
        <TextField id="app-website" label="Company Website" value={f.website} onChange={set("website")} error={errors.website} placeholder="company.com" />
        <TextField id="app-link" label="Application Link" value={f.link} onChange={set("link")} error={errors.link} placeholder="Link to the job post" />
        <TextField id="app-location" label="Location" value={f.location} onChange={set("location")} placeholder="City or Remote" />
        <TextField id="app-stipend" label="Stipend (per month)" type="number" value={f.stipend} onChange={set("stipend")} error={errors.stipend} placeholder="Leave empty if unpaid" />
        <TextField id="app-date" label="Application Date" type="date" required value={f.appliedOn} onChange={set("appliedOn")} error={errors.appliedOn} />
        <TextField id="app-followup" label="Follow-up Date" type="date" value={f.followUpDate} onChange={set("followUpDate")} error={errors.followUpDate} />
        <SelectField
          id="app-status"
          label="Application Status"
          value={f.status}
          onChange={(v) => set("status")(v as Status)}
          options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
        />
        <SelectField
          id="app-priority"
          label="Priority Level"
          value={f.priority}
          onChange={(v) => set("priority")(v as Priority)}
          options={PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p] }))}
        />
      </div>
      <AreaField id="app-description" label="Job Description" value={f.description} onChange={set("description")} rows={3} />
      <AreaField id="app-notes" label="Personal Notes" value={f.notes} onChange={set("notes")} rows={3} />
      <FormActions
        onCancel={onDone}
        label={existing ? "Save changes" : "Add application"}
        disabled={saving}
      />
    </form>
  );
}

export function ApplicationFormDialog({ target, onClose }: { target: { id: string | null } | null; onClose: () => void }) {
  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-medium">
            {target?.id ? "Edit application" : "Add new application"}
          </DialogTitle>
          <DialogDescription>Fields marked with * are required.</DialogDescription>
        </DialogHeader>
        {target && <ApplicationForm key={target.id ?? "new"} id={target.id} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Interview ---------- */

export interface InterviewTarget {
  id: string | null;
  date?: string;
  applicationId?: string;
}

function InterviewForm({ target, onDone }: { target: InterviewTarget; onDone: () => void }) {
  const { applications, interviews } = useAppState();
  const existing = target.id ? interviews.find((i) => i.id === target.id) : undefined;
  const presetApp = target.applicationId ? applications.find((a) => a.id === target.applicationId) : undefined;
  const [f, setF] = useState(() => ({
    applicationId: existing?.applicationId ?? presetApp?.id ?? NO_APP,
    company: existing?.company ?? presetApp?.company ?? "",
    role: existing?.role ?? presetApp?.role ?? "",
    date: existing?.date ?? target.date ?? todayStr(),
    time: existing?.time ?? "10:00",
    round: existing?.round ?? "",
    mode: existing?.mode ?? ("online" as "online" | "offline"),
    place: existing?.place ?? "",
    notes: existing?.notes ?? "",
    status: existing?.status ?? ("upcoming" as InterviewStatus),
  }));
  const [errors, setErrors] = useState<Errors<typeof f>>({});
  const set = <K extends keyof typeof f>(key: K) => (value: (typeof f)[K]) => setF((p) => ({ ...p, [key]: value }));

  function pickApplication(id: string) {
    const a = applications.find((x) => x.id === id);
    setF((p) => ({ ...p, applicationId: id, company: a?.company ?? p.company, role: a?.role ?? p.role }));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Errors<typeof f> = {};
    if (!f.company.trim()) next.company = "Enter the company name.";
    if (!f.date) next.date = "Choose the interview date.";
    if (!f.time) next.time = "Choose the interview time.";
    let place = f.place.trim();
    if (f.mode === "online" && place) {
      const url = normalizeUrl(place);
      if (url === null) next.place = "Enter a valid meeting link.";
      else place = url;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) {
      toast.error("Please fix the highlighted fields.");
      return;
    }
    const input = {
      applicationId: f.applicationId === NO_APP ? null : f.applicationId,
      company: f.company.trim(),
      role: f.role.trim(),
      date: f.date,
      time: f.time,
      round: f.round.trim(),
      mode: f.mode,
      place,
      notes: f.notes.trim(),
      status: f.status,
    };
    if (existing) {
      actions.updateInterview(existing.id, input);
      toast.success("Interview updated");
    } else {
      actions.addInterview(input);
      toast.success(`Interview with ${input.company} scheduled`);
    }
    onDone();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <SelectField
        id="int-application"
        label="Linked application"
        value={f.applicationId}
        onChange={pickApplication}
        options={[{ value: NO_APP, label: "Not linked" }, ...applications.map((a) => ({ value: a.id, label: `${a.company} — ${a.role}` }))]}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="int-company" label="Company" required value={f.company} onChange={set("company")} error={errors.company} />
        <TextField id="int-role" label="Job Role" value={f.role} onChange={set("role")} />
        <TextField id="int-date" label="Date" type="date" required value={f.date} onChange={set("date")} error={errors.date} />
        <TextField id="int-time" label="Time" type="time" required value={f.time} onChange={set("time")} error={errors.time} />
        <TextField id="int-round" label="Interview Round" value={f.round} onChange={set("round")} placeholder="e.g. Technical round 1" />
        <SelectField
          id="int-mode"
          label="Interview Type"
          value={f.mode}
          onChange={(v) => set("mode")(v as "online" | "offline")}
          options={[
            { value: "online", label: "Online" },
            { value: "offline", label: "Offline (in person)" },
          ]}
        />
        <TextField
          id="int-place"
          label={f.mode === "online" ? "Meeting Link" : "Interview Location"}
          value={f.place}
          onChange={set("place")}
          error={errors.place}
          placeholder={f.mode === "online" ? "meet.example.com/abc" : "Office address"}
        />
        <SelectField
          id="int-status"
          label="Status"
          value={f.status}
          onChange={(v) => set("status")(v as InterviewStatus)}
          options={INTERVIEW_STATUSES.map((s) => ({ value: s, label: s[0]?.toUpperCase() + s.slice(1) }))}
        />
      </div>
      <AreaField id="int-notes" label="Preparation Notes" value={f.notes} onChange={set("notes")} />
      <FormActions onCancel={onDone} label={existing ? "Save changes" : "Add interview"} />
    </form>
  );
}

export function InterviewFormDialog({ target, onClose }: { target: InterviewTarget | null; onClose: () => void }) {
  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-medium">{target?.id ? "Edit interview" : "Add interview"}</DialogTitle>
          <DialogDescription>Schedule a round and keep your preparation notes with it.</DialogDescription>
        </DialogHeader>
        {target && <InterviewForm key={target.id ?? "new"} target={target} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Reminder ---------- */

export interface ReminderTarget {
  id: string | null;
  applicationId?: string;
}

function ReminderForm({ target, onDone }: { target: ReminderTarget; onDone: () => void }) {
  const { applications, reminders } = useAppState();
  const existing = target.id ? reminders.find((r) => r.id === target.id) : undefined;
  const [f, setF] = useState(() => ({
    title: existing?.title ?? "",
    applicationId: existing?.applicationId ?? target.applicationId ?? NO_APP,
    date: existing?.date ?? todayStr(),
    notes: existing?.notes ?? "",
  }));
  const [errors, setErrors] = useState<Errors<typeof f>>({});
  const [saving, setSaving] = useState(false);
  const set = <K extends keyof typeof f>(key: K) => (value: (typeof f)[K]) => setF((p) => ({ ...p, [key]: value }));
  const isFollowUp = existing?.id.startsWith("fu-") ?? false;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: Errors<typeof f> = {};
    if (!f.title.trim()) next.title = "Describe what to remember.";
    if (!f.date) next.date = "Choose a date.";
    setErrors(next);
    if (Object.keys(next).length > 0) {
      toast.error("Please fix the highlighted fields.");
      return;
    }
    const input = {
      title: f.title.trim(),
      applicationId: f.applicationId === NO_APP ? null : f.applicationId,
      date: f.date,
      notes: f.notes.trim(),
    };
    setSaving(true);
    try {
      if (existing) {
        await actions.updateReminder(existing.id, input);
        toast.success("Reminder updated");
      } else {
        actions.addReminder(input);
        toast.success("Reminder added");
      }
      onDone();
    } catch (error) {
      toast.error("Couldn't save this reminder.", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-4">
      <TextField id="rem-title" label="Reminder" required value={f.title} onChange={set("title")} error={errors.title} placeholder="e.g. Email the recruiter" />
      <div className="grid gap-4 sm:grid-cols-2">
        {!isFollowUp && (
          <SelectField
            id="rem-application"
            label="Linked application"
            value={f.applicationId}
            onChange={set("applicationId")}
            options={[{ value: NO_APP, label: "Not linked" }, ...applications.map((a) => ({ value: a.id, label: `${a.company} — ${a.role}` }))]}
          />
        )}
        <TextField id="rem-date" label="Reminder Date" type="date" required value={f.date} onChange={set("date")} error={errors.date} />
      </div>
      <AreaField id="rem-notes" label="Notes" value={f.notes} onChange={set("notes")} />
      <p className="text-xs text-muted-foreground">Reminders show inside InternTrack only — no emails or phone notifications are sent.</p>
      <FormActions
        onCancel={onDone}
        label={existing ? "Save changes" : "Add reminder"}
        disabled={saving}
      />
    </form>
  );
}

export function ReminderFormDialog({ target, onClose }: { target: ReminderTarget | null; onClose: () => void }) {
  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={dialogClass}>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-medium">{target?.id ? "Edit reminder" : "Add reminder"}</DialogTitle>
          <DialogDescription>Set a date and link it to an application if you like.</DialogDescription>
        </DialogHeader>
        {target && <ReminderForm key={target.id ?? "new"} target={target} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
