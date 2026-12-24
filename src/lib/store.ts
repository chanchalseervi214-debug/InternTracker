import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { todayStr } from "./format";
import { buildSampleState, DEFAULT_SETTINGS, EMPTY_STATE } from "./sample-data";
import {
  STATUS_LABEL,
  type AppState,
  type Application,
  type ApplicationInput,
  type DocMeta,
  type Interview,
  type InterviewInput,
  type PrepNote,
  type PrepQuestion,
  type PrepTask,
  type Reminder,
  type ReminderInput,
  type Settings,
  type Status,
} from "./types";

// Legacy data stays at this key; authenticated accounts use separate keys below.
export const STORAGE_KEY = "interntrack:v1";

let state: AppState = EMPTY_STATE;
let hydratedUserId: string | null = null;
let activeStorageKey: string | null = null;
let storageListenerInstalled = false;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function read(storageKey: string): AppState | null {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...EMPTY_STATE,
      ...parsed,
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    };
  } catch {
    return null;
  }
}

function persist(): boolean {
  if (!activeStorageKey) return false;
  try {
    window.localStorage.setItem(activeStorageKey, JSON.stringify(state));
    return true;
  } catch {
    toast.error("Couldn't save — this browser's storage is full or blocked.");
    return false;
  }
}

export function userStorageKey(userId: string): string {
  return `${STORAGE_KEY}:user:${userId}`;
}

export function hydrateStore(userId: string, profile?: Pick<Settings, "name" | "email">) {
  if (!userId) throw new Error("A signed-in user is required to load the store.");
  if (hydratedUserId === userId) return;
  activeStorageKey = userStorageKey(userId);
  hydratedUserId = null;
  state = EMPTY_STATE;
  const stored = read(activeStorageKey);
  state = stored ?? buildSampleState();
  if (!stored) {
    if (profile) {
      state = {
        ...state,
        settings: {
          ...state.settings,
          name: profile.name.trim() || state.settings.name,
          email: profile.email.trim(),
        },
      };
    }
    persist();
  }
  hydratedUserId = userId;
  if (!storageListenerInstalled) {
    window.addEventListener("storage", (e) => {
      if (e.key !== activeStorageKey || !activeStorageKey) return;
      state = read(activeStorageKey) ?? state;
      emit();
    });
    storageListenerInstalled = true;
  }
  emit();
}

export function useStoreReady(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => hydratedUserId !== null,
    () => false,
  );
}
export function useStoreReadyFor(userId: string | undefined): boolean {
  return useSyncExternalStore(
    subscribe,
    () => userId !== undefined && hydratedUserId === userId,
    () => false,
  );
}

const uid = () => crypto.randomUUID();
const followUpId = (appId: string) => `fu-${appId}`;

/** Keeps one reminder in step with an application's follow-up date. */
function syncFollowUp(reminders: Reminder[], app: Application): Reminder[] {
  const id = followUpId(app.id);
  const existing = reminders.find((r) => r.id === id);
  const title = `Follow up with ${app.company}`;
  if (!app.followUpDate)
    return existing && !existing.completed ? reminders.filter((r) => r.id !== id) : reminders;
  if (existing && existing.date === app.followUpDate) {
    return reminders.map((r) => (r.id === id ? { ...r, title } : r));
  }
  const next: Reminder = {
    id,
    title,
    applicationId: app.id,
    date: app.followUpDate,
    notes: existing?.notes ?? "",
    completed: false,
    completedAt: "",
    isSample: app.isSample,
  };
  return [...reminders.filter((r) => r.id !== id), next];
}

function newApplication(input: ApplicationInput): Application {
  const id = uid();
  return {
    ...input,
    id,
    documentIds: [],
    timeline: [
      { id: uid(), date: input.appliedOn, label: "Application submitted", status: "applied" },
      ...(input.status === "applied"
        ? []
        : [
            {
              id: uid(),
              date: todayStr(),
              label: `Marked as ${STATUS_LABEL[input.status]}`,
              status: input.status,
            },
          ]),
    ],
    isSample: false,
    createdAt: new Date().toISOString(),
  };
}

function set(update: (s: AppState) => AppState) {
  const previous = state;
  state = update(state);
  if (!persist()) state = previous;
  emit();
}

export function useAppState(): AppState {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => EMPTY_STATE,
  );
}

export const getState = () => state;

export const actions = {
  addApplication(input: ApplicationInput): string {
    const app = newApplication(input);
    set((s) => ({
      ...s,
      applications: [app, ...s.applications],
      reminders: syncFollowUp(s.reminders, app),
    }));
    return app.id;
  },
  importApplications(inputs: ApplicationInput[]) {
    const apps = inputs.map(newApplication);
    set((s) => ({
      ...s,
      applications: [...apps, ...s.applications],
      reminders: apps.reduce(syncFollowUp, s.reminders),
    }));
  },
  updateApplication(id: string, patch: Partial<ApplicationInput>) {
    set((s) => {
      const current = s.applications.find((a) => a.id === id);
      if (!current) return s;
      const next: Application = { ...current, ...patch };
      if (patch.status && patch.status !== current.status) {
        next.timeline = [
          ...current.timeline,
          {
            id: uid(),
            date: todayStr(),
            label: `Moved to ${STATUS_LABEL[patch.status]}`,
            status: patch.status,
          },
        ];
      }
      return {
        ...s,
        applications: s.applications.map((a) => (a.id === id ? next : a)),
        interviews: s.interviews.map((i) =>
          i.applicationId === id ? { ...i, company: next.company, role: next.role } : i,
        ),
        reminders: syncFollowUp(s.reminders, next),
      };
    });
  },
  moveApplication(id: string, status: Status) {
    actions.updateApplication(id, { status });
  },
  deleteApplication(id: string) {
    set((s) => ({
      ...s,
      applications: s.applications.filter((a) => a.id !== id),
      interviews: s.interviews.filter((i) => i.applicationId !== id),
      reminders: s.reminders.filter((r) => r.applicationId !== id),
    }));
  },
  setApplicationDocuments(id: string, documentIds: string[]) {
    set((s) => ({
      ...s,
      applications: s.applications.map((a) => (a.id === id ? { ...a, documentIds } : a)),
    }));
  },

  addInterview(input: InterviewInput) {
    set((s) => ({ ...s, interviews: [...s.interviews, { ...input, id: uid(), isSample: false }] }));
  },
  updateInterview(id: string, patch: Partial<InterviewInput>) {
    set((s) => ({
      ...s,
      interviews: s.interviews.map((i) => (i.id === id ? { ...i, ...patch } : i)),
    }));
  },
  deleteInterview(id: string) {
    set((s) => ({ ...s, interviews: s.interviews.filter((i) => i.id !== id) }));
  },

  addReminder(input: ReminderInput) {
    set((s) => ({
      ...s,
      reminders: [
        ...s.reminders,
        { ...input, id: uid(), completed: false, completedAt: "", isSample: false },
      ],
    }));
  },
  updateReminder(id: string, patch: Partial<ReminderInput>) {
    set((s) => {
      const reminders = s.reminders.map((r) => (r.id === id ? { ...r, ...patch } : r));
      // An application's own follow-up reminder carries that application's follow-up date.
      const applications =
        id.startsWith("fu-") && patch.date
          ? s.applications.map((a) =>
              followUpId(a.id) === id ? { ...a, followUpDate: patch.date ?? "" } : a,
            )
          : s.applications;
      return { ...s, reminders, applications };
    });
  },
  toggleReminder(id: string) {
    set((s) => ({
      ...s,
      reminders: s.reminders.map((r) =>
        r.id === id
          ? { ...r, completed: !r.completed, completedAt: r.completed ? "" : todayStr() }
          : r,
      ),
    }));
  },
  deleteReminder(id: string) {
    set((s) => ({
      ...s,
      reminders: s.reminders.filter((r) => r.id !== id),
      applications: id.startsWith("fu-")
        ? s.applications.map((a) => (followUpId(a.id) === id ? { ...a, followUpDate: "" } : a))
        : s.applications,
    }));
  },

  saveQuestion(input: Omit<PrepQuestion, "id" | "isSample" | "done">, id?: string) {
    set((s) => ({
      ...s,
      questions: id
        ? s.questions.map((q) => (q.id === id ? { ...q, ...input } : q))
        : [...s.questions, { ...input, id: uid(), done: false, isSample: false }],
    }));
  },
  toggleQuestion(id: string) {
    set((s) => ({
      ...s,
      questions: s.questions.map((q) => (q.id === id ? { ...q, done: !q.done } : q)),
    }));
  },
  deleteQuestion(id: string) {
    set((s) => ({ ...s, questions: s.questions.filter((q) => q.id !== id) }));
  },
  saveTask(kind: PrepTask["kind"], title: string, id?: string) {
    set((s) => ({
      ...s,
      tasks: id
        ? s.tasks.map((t) => (t.id === id ? { ...t, title } : t))
        : [...s.tasks, { id: uid(), kind, title, done: false, isSample: false }],
    }));
  },
  toggleTask(id: string) {
    set((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }));
  },
  deleteTask(id: string) {
    set((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));
  },
  saveNote(input: Pick<PrepNote, "title" | "body">, id?: string) {
    const updatedAt = new Date().toISOString();
    set((s) => ({
      ...s,
      notes: id
        ? s.notes.map((n) => (n.id === id ? { ...n, ...input, updatedAt } : n))
        : [{ ...input, id: uid(), updatedAt, isSample: false }, ...s.notes],
    }));
  },
  deleteNote(id: string) {
    set((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) }));
  },

  addDocument(doc: DocMeta) {
    set((s) => ({ ...s, documents: [doc, ...s.documents] }));
  },
  updateDocument(
    id: string,
    patch: Partial<Pick<DocMeta, "name" | "description" | "version" | "category">>,
  ) {
    set((s) => ({
      ...s,
      documents: s.documents.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  },
  deleteDocument(id: string) {
    set((s) => ({
      ...s,
      documents: s.documents.filter((d) => d.id !== id),
      applications: s.applications.map((a) =>
        a.documentIds.includes(id)
          ? { ...a, documentIds: a.documentIds.filter((x) => x !== id) }
          : a,
      ),
    }));
  },

  updateSettings(patch: Partial<Settings>) {
    set((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  },
  removeSampleData() {
    set((s) => {
      const sampleIds = new Set(s.applications.filter((a) => a.isSample).map((a) => a.id));
      const linked = (id: string | null) => id !== null && sampleIds.has(id);
      return {
        ...s,
        applications: s.applications.filter((a) => !a.isSample),
        interviews: s.interviews.filter((i) => !i.isSample && !linked(i.applicationId)),
        reminders: s.reminders.filter((r) => !r.isSample && !linked(r.applicationId)),
        questions: s.questions.filter((q) => !q.isSample),
        tasks: s.tasks.filter((t) => !t.isSample),
        notes: s.notes.filter((n) => !n.isSample),
      };
    });
  },
  /** Removes every record but keeps the profile and preferences. */
  clearAll() {
    set((s) => ({ ...EMPTY_STATE, settings: s.settings }));
  },
};

export function hasSampleData(s: AppState): boolean {
  return (
    s.applications.some((a) => a.isSample) ||
    s.interviews.some((i) => i.isSample) ||
    s.reminders.some((r) => r.isSample) ||
    s.questions.some((q) => q.isSample) ||
    s.tasks.some((t) => t.isSample) ||
    s.notes.some((n) => n.isSample)
  );
}
