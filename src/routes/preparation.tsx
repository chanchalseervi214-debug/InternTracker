import { createFileRoute } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ChevronDown, GraduationCap, ListChecks, NotebookPen, Pencil, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { AreaField, ConfirmDialog, EmptyState, PageHeader, PageSkeleton, SampleBadge, SelectField, TextField, panel } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { pageHead } from "@/lib/head";
import { actions, useAppState, useStoreReady } from "@/lib/store";
import { PREP_CATEGORIES, PREP_LABEL, type PrepCategory, type PrepNote, type PrepQuestion, type PrepTask } from "@/lib/types";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "questions", label: "Questions", icon: GraduationCap },
  { id: "checklist", label: "Checklist & topics", icon: ListChecks },
  { id: "notes", label: "Notes", icon: NotebookPen },
] as const;

export const Route = createFileRoute("/preparation")({
  validateSearch: z.object({ tab: z.string().optional(), category: z.string().optional() }),
  head: () => pageHead("Interview Preparation", "Practice questions, checklists, topics to revise and notes for your interviews."),
  component: PreparationPage,
});

const pct = (done: number, total: number) => (total === 0 ? 0 : Math.round((done / total) * 100));

function QuestionDialog({ target, onClose }: { target: { question: PrepQuestion | null } | null; onClose: () => void }) {
  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-medium">{target?.question ? "Edit question" : "Add question"}</DialogTitle>
          <DialogDescription>Write the question and, when you're ready, your answer.</DialogDescription>
        </DialogHeader>
        {target && <QuestionForm key={target.question?.id ?? "new"} existing={target.question} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function QuestionForm({ existing, onDone }: { existing: PrepQuestion | null; onDone: () => void }) {
  const [category, setCategory] = useState<PrepCategory>(existing?.category ?? "technical");
  const [question, setQuestion] = useState(existing?.question ?? "");
  const [answer, setAnswer] = useState(existing?.answer ?? "");
  const [company, setCompany] = useState(existing?.company ?? "");
  const [error, setError] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!question.trim()) {
      setError("Enter the question.");
      return;
    }
    actions.saveQuestion({ category, question: question.trim(), answer: answer.trim(), company: category === "company" ? company.trim() : "" }, existing?.id);
    toast.success(existing ? "Question updated" : "Question added");
    onDone();
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <SelectField id="q-category" label="Category" value={category} onChange={(v) => setCategory(v as PrepCategory)} options={PREP_CATEGORIES.map((c) => ({ value: c, label: PREP_LABEL[c] }))} />
      {category === "company" && <TextField id="q-company" label="Company" value={company} onChange={setCompany} placeholder="Which company is this for?" />}
      <AreaField id="q-question" label="Question" required value={question} onChange={setQuestion} error={error || undefined} rows={2} />
      <AreaField id="q-answer" label="Your answer" value={answer} onChange={setAnswer} rows={5} />
      <DialogFooter className="gap-2">
        <Button type="button" variant="soft" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="cta">
          {existing ? "Save changes" : "Add question"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function NoteDialog({ target, onClose }: { target: { note: PrepNote | null } | null; onClose: () => void }) {
  return (
    <Dialog open={target !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-medium">{target?.note ? "Edit note" : "Add note"}</DialogTitle>
          <DialogDescription>Keep tips, formulas or reminders for interview day.</DialogDescription>
        </DialogHeader>
        {target && <NoteForm key={target.note?.id ?? "new"} existing={target.note} onDone={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function NoteForm({ existing, onDone }: { existing: PrepNote | null; onDone: () => void }) {
  const [title, setTitle] = useState(existing?.title ?? "");
  const [body, setBody] = useState(existing?.body ?? "");
  const [error, setError] = useState("");
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Give the note a title.");
      return;
    }
    actions.saveNote({ title: title.trim(), body: body.trim() }, existing?.id);
    toast.success(existing ? "Note updated" : "Note added");
    onDone();
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <TextField id="note-title" label="Title" required value={title} onChange={setTitle} error={error || undefined} />
      <AreaField id="note-body" label="Note" value={body} onChange={setBody} rows={7} />
      <DialogFooter className="gap-2">
        <Button type="button" variant="soft" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="cta">
          {existing ? "Save changes" : "Add note"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function TaskList({ kind, title, hint, tasks, onDelete }: { kind: PrepTask["kind"]; title: string; hint: string; tasks: PrepTask[]; onDelete: (t: PrepTask) => void }) {
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<{ id: string; title: string } | null>(null);
  const done = tasks.filter((t) => t.done).length;
  const inputId = `add-${kind}`;
  function add(e: FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    actions.saveTask(kind, draft.trim());
    setDraft("");
    toast.success("Added");
  }
  function saveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    actions.saveTask(kind, editing.title.trim(), editing.id);
    setEditing(null);
  }
  return (
    <section className={cn(panel, "p-5")} aria-labelledby={`${kind}-title`}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 id={`${kind}-title`} className="text-lg font-medium">{title}</h2>
        <span className="text-sm tabular-nums text-muted-foreground">
          {done}/{tasks.length}
        </span>
      </div>
      <Progress value={pct(done, tasks.length)} className="mt-3 h-2" aria-label={`${title} progress`} />
      <form onSubmit={add} className="mt-4 flex gap-2">
        <label htmlFor={inputId} className="sr-only">
          {hint}
        </label>
        <Input id={inputId} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={hint} className="h-10 rounded-full bg-muted" />
        <Button type="submit" variant="cta" size="icon" className="size-10 shrink-0" aria-label={`Add to ${title}`}>
          <Plus />
        </Button>
      </form>
      {tasks.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Nothing here yet — add your first item above.</p>
      ) : (
        <ul className="mt-4 space-y-1.5">
          {tasks.map((t) => (
            <li key={t.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl bg-muted px-3 py-2">
              <Checkbox checked={t.done} onCheckedChange={() => actions.toggleTask(t.id)} aria-label={`${t.done ? "Unmark" : "Mark"} "${t.title}" as done`} className="size-5 rounded-md" />
              {editing?.id === t.id ? (
                <form onSubmit={saveEdit} className="flex gap-2">
                  <Input autoFocus aria-label="Edit item" value={editing.title} onChange={(e) => setEditing({ id: t.id, title: e.target.value })} className="h-8 rounded-lg bg-card" />
                  <Button type="submit" size="sm" variant="cta">
                    Save
                  </Button>
                </form>
              ) : (
                <span className={cn("flex min-w-0 items-center gap-2 text-sm", t.done && "text-muted-foreground line-through")}>
                  <span className="break-words">{t.title}</span>
                  {t.isSample && <SampleBadge />}
                </span>
              )}
              <span className="flex">
                <Button variant="ghost" size="icon" className="size-8 rounded-full" aria-label={`Edit "${t.title}"`} onClick={() => setEditing(editing?.id === t.id ? null : { id: t.id, title: t.title })}>
                  <Pencil />
                </Button>
                <Button variant="ghost" size="icon" className="size-8 rounded-full text-destructive hover:text-destructive" aria-label={`Delete "${t.title}"`} onClick={() => onDelete(t)}>
                  <Trash2 />
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PreparationPage() {
  const ready = useStoreReady();
  const { questions, tasks, notes } = useAppState();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [questionTarget, setQuestionTarget] = useState<{ question: PrepQuestion | null } | null>(null);
  const [noteTarget, setNoteTarget] = useState<{ note: PrepNote | null } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<{ label: string; run: () => void } | null>(null);
  if (!ready) return <PageSkeleton />;

  const tab = TABS.find((t) => t.id === search.tab)?.id ?? "questions";
  const category = PREP_CATEGORIES.find((c) => c === search.category);
  const checklist = tasks.filter((t) => t.kind === "checklist");
  const topics = tasks.filter((t) => t.kind === "topic");
  const doneCount = (list: { done: boolean }[]) => list.filter((x) => x.done).length;
  const progress = [
    { label: "Questions prepared", done: doneCount(questions), total: questions.length },
    { label: "Checklist completed", done: doneCount(checklist), total: checklist.length },
    { label: "Topics revised", done: doneCount(topics), total: topics.length },
  ];
  const overall = pct(progress.reduce((n, p) => n + p.done, 0), progress.reduce((n, p) => n + p.total, 0));
  const shown = questions.filter((q) => !category || q.category === category);
  const setParams = (patch: { tab?: string; category?: string }) =>
    void navigate({
      to: ".",
      replace: true,
      search: (prev) => {
        const next = { ...prev, ...patch };
        return { ...(next.tab && next.tab !== "questions" ? { tab: next.tab } : {}), ...(next.category ? { category: next.category } : {}) };
      },
    });
  const chip = (active: boolean) =>
    cn(
      "min-h-9 cursor-pointer rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
      active ? "bg-card shadow-card" : "text-muted-foreground hover:text-foreground",
    );

  return (
    <div>
      <PageHeader
        title="Interview Preparation"
        description="Practice questions, tick off your checklist and keep notes in one workspace."
        crumbs={[{ label: "Dashboard", to: "/" }, { label: "Interview Preparation" }]}
        actions={
          tab === "notes" ? (
            <Button variant="cta" className="h-11 px-5" onClick={() => setNoteTarget({ note: null })}>
              <Plus /> Add Note
            </Button>
          ) : (
            <Button variant="cta" className="h-11 px-5" onClick={() => setQuestionTarget({ question: null })}>
              <Plus /> Add Question
            </Button>
          )
        }
      />

      <div className="mb-5 grid gap-3 sm:gap-4 md:grid-cols-[260px_minmax(0,1fr)]">
        <div className="rounded-3xl bg-ink p-5 text-ink-foreground shadow-card">
          <p className="text-sm text-ink-muted">Overall progress</p>
          <p className="mt-2 font-display text-5xl leading-none">
            {overall}
            <span className="text-2xl">%</span>
          </p>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-ink-foreground/15" role="img" aria-label={`Overall preparation ${overall}%`}>
            <div className="h-full rounded-full bg-spark transition-[width] duration-500" style={{ width: `${overall}%` }} />
          </div>
        </div>
        <div className={cn(panel, "grid gap-4 p-5 sm:grid-cols-3")}>
          {progress.map((p) => (
            <div key={p.label}>
              <p className="flex items-baseline gap-1.5">
                <span className="font-display text-3xl leading-none tabular-nums">{p.done}</span>
                <span className="text-sm text-muted-foreground">/ {p.total}</span>
              </p>
              <p className="mt-1.5 text-sm text-muted-foreground">{p.label}</p>
              <Progress value={pct(p.done, p.total)} className="mt-3 h-2" aria-label={p.label} />
            </div>
          ))}
        </div>
      </div>

      <div role="tablist" aria-label="Preparation sections" className="mb-4 flex w-full gap-1 overflow-x-auto rounded-full bg-muted p-1 sm:w-fit">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setParams({ tab: t.id })} className={cn(chip(tab === t.id), "inline-flex shrink-0 items-center gap-2")}>
            <t.icon className="size-4" aria-hidden /> {t.label}
          </button>
        ))}
      </div>

      {tab === "questions" && (
        <div>
          <div className="mb-4 flex flex-wrap gap-1" role="group" aria-label="Filter questions by category">
            <button type="button" aria-pressed={!category} className={chip(!category)} onClick={() => setParams({ category: "" })}>
              All ({questions.length})
            </button>
            {PREP_CATEGORIES.map((c) => (
              <button key={c} type="button" aria-pressed={category === c} className={chip(category === c)} onClick={() => setParams({ category: c })}>
                {PREP_LABEL[c]} ({questions.filter((q) => q.category === c).length})
              </button>
            ))}
          </div>
          {shown.length === 0 ? (
            <div className={panel}>
              <EmptyState
                icon={GraduationCap}
                title="No questions here yet"
                description="Add questions you expect to be asked and write your answers as you prepare."
                action={
                  <Button variant="cta" onClick={() => setQuestionTarget({ question: null })}>
                    <Plus /> Add Question
                  </Button>
                }
              />
            </div>
          ) : (
            <ul className="space-y-2.5">
              {shown.map((q) => (
                <li key={q.id} className={cn(panel, "p-4")}>
                  <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
                    <Checkbox checked={q.done} onCheckedChange={() => actions.toggleQuestion(q.id)} aria-label={`${q.done ? "Unmark" : "Mark"} "${q.question}" as prepared`} className="mt-0.5 size-5 rounded-md" />
                    <div className="min-w-0">
                      <p className="break-words font-semibold">{q.question}</p>
                      <p className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                        <span className="rounded-full bg-primary/12 px-2.5 py-0.5 font-semibold text-primary">{PREP_LABEL[q.category]}</span>
                        {q.company && <span className="rounded-full bg-muted px-2.5 py-0.5 font-medium">{q.company}</span>}
                        {q.done && <span className="rounded-full bg-success/14 px-2.5 py-0.5 font-semibold text-success">Prepared</span>}
                        {q.isSample && <SampleBadge />}
                      </p>
                    </div>
                    <span className="flex">
                      <Button variant="ghost" size="icon" className="rounded-full" aria-label={`Edit "${q.question}"`} onClick={() => setQuestionTarget({ question: q })}>
                        <Pencil />
                      </Button>
                      <Button variant="ghost" size="icon" className="rounded-full text-destructive hover:text-destructive" aria-label={`Delete "${q.question}"`} onClick={() => setDeleting({ label: q.question, run: () => actions.deleteQuestion(q.id) })}>
                        <Trash2 />
                      </Button>
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-expanded={open === q.id}
                    onClick={() => setOpen(open === q.id ? null : q.id)}
                    className="mt-3 inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-full px-2 text-sm font-medium text-primary hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <ChevronDown className={cn("size-4 transition-transform", open === q.id && "rotate-180")} aria-hidden />
                    {open === q.id ? "Hide answer" : "Show answer"}
                  </button>
                  {open === q.id && (
                    <p className="mt-2 whitespace-pre-wrap rounded-2xl bg-muted p-3.5 text-sm">{q.answer || "No answer written yet. Use the pencil to add one."}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "checklist" && (
        <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
          <TaskList kind="checklist" title="Preparation checklist" hint="Add a checklist item" tasks={checklist} onDelete={(t) => setDeleting({ label: t.title, run: () => actions.deleteTask(t.id) })} />
          <TaskList kind="topic" title="Topics to revise" hint="Add a topic" tasks={topics} onDelete={(t) => setDeleting({ label: t.title, run: () => actions.deleteTask(t.id) })} />
        </div>
      )}

      {tab === "notes" &&
        (notes.length === 0 ? (
          <div className={panel}>
            <EmptyState
              icon={NotebookPen}
              title="No notes yet"
              description="Save tips, frameworks and things to remember before an interview."
              action={
                <Button variant="cta" onClick={() => setNoteTarget({ note: null })}>
                  <Plus /> Add Note
                </Button>
              }
            />
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {notes.map((n) => (
              <li key={n.id} className={cn(panel, "flex flex-col p-5")}>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="min-w-0 break-words text-lg font-medium">{n.title}</h2>
                  {n.isSample && <SampleBadge />}
                </div>
                <p className="mt-2 flex-1 whitespace-pre-wrap text-sm text-muted-foreground">{n.body || "Empty note"}</p>
                <div className="mt-4 flex items-center justify-between border-t pt-3">
                  <span className="text-xs text-muted-foreground">Updated {format(parseISO(n.updatedAt), "d MMM yyyy")}</span>
                  <span className="flex">
                    <Button variant="ghost" size="icon" className="rounded-full" aria-label={`Edit note "${n.title}"`} onClick={() => setNoteTarget({ note: n })}>
                      <Pencil />
                    </Button>
                    <Button variant="ghost" size="icon" className="rounded-full text-destructive hover:text-destructive" aria-label={`Delete note "${n.title}"`} onClick={() => setDeleting({ label: n.title, run: () => actions.deleteNote(n.id) })}>
                      <Trash2 />
                    </Button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        ))}

      <QuestionDialog target={questionTarget} onClose={() => setQuestionTarget(null)} />
      <NoteDialog target={noteTarget} onClose={() => setNoteTarget(null)} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this item?"
        description={`"${deleting?.label ?? ""}" will be removed. This can't be undone.`}
        onConfirm={() => {
          deleting?.run();
          toast.success("Deleted");
          setDeleting(null);
        }}
      />
    </div>
  );
}
