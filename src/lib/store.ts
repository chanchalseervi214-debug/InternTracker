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
  type TimelineEvent,
} from "./types";
import {
  deleteAllApplications,
  deleteApplication as deleteRemoteApplication,
  insertApplication,
  insertApplications,
  importCachedApplications,
  listApplications,
  loadProfile,
  updateApplication as updateRemoteApplication,
} from "./supabase-data";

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
    window.localStorage.setItem(
      activeStorageKey,
      JSON.stringify({ ...state, settings: { ...state.settings, photo: "" } }),
    );
    return true;
  } catch {
    toast.error("Couldn't save — this browser's storage is full or blocked.");
    return false;
  }
}

export function userStorageKey(userId: string): string {
  return `${STORAGE_KEY}:user:${userId}`;
}

function timelineFor(app: Application): TimelineEvent[] {
  return [
    { id: uid(), date: app.appliedOn, label: "Application submitted", status: "applied" },
    ...(app.status === "applied"
      ? []
      : [
          {
            id: uid(),
            date: app.createdAt.slice(0, 10) || app.appliedOn,
            label: `Marked as ${STATUS_LABEL[app.status]}`,
            status: app.status,
          },
        ]),
  ];
}

function localApplication(app: Application): Application {
  return { ...app, timeline: timelineFor(app) };
}

function listenToStorageChanges() {
  if (storageListenerInstalled) return;
  window.addEventListener("storage", (e) => {
    if (e.key !== activeStorageKey || !activeStorageKey) return;
    state = read(activeStorageKey) ?? state;
    emit();
  });
  storageListenerInstalled = true;
}

export async function hydrateStore(
  userId: string,
  defaults: Pick<Settings, "name" | "email"> = { name: "", email: "" },
): Promise<void> {
  if (!userId) throw new Error("A signed-in user is required to load the store.");
  if (hydratedUserId === userId) return;
  const storageKey = userStorageKey(userId);
  activeStorageKey = storageKey;
  hydratedUserId = null;
  const stored = read(storageKey);
  state = stored ?? buildSampleState();
  if (!stored) {
    state = {
      ...state,
      settings: {
        ...state.settings,
        name: defaults.name.trim() || state.settings.name,
        email: defaults.email.trim(),
      },
    };
  }

  try {
    const [initialApplications, { profile, photo }] = await Promise.all([
      listApplications(userId),
      loadProfile(userId, defaults),
    ]);
    if (activeStorageKey !== storageKey) return;

    const migrationKey = `${storageKey}:supabase-applications-v1`;
    let applications = initialApplications;
    let migrationComplete = false;
    try {
      migrationComplete = window.localStorage.getItem(migrationKey) === "true";
    } catch {
      migrationComplete = false;
    }
    if (!migrationComplete) {
      const remoteIds = new Set(applications.map((app) => app.id));
      const cachedApplications = state.applications.filter(
        (app) => !app.isSample && !remoteIds.has(app.id),
      );
      if (cachedApplications.length > 0) {
        await importCachedApplications(userId, cachedApplications);
        applications = await listApplications(userId);
      }
      try {
        window.localStorage.setItem(migrationKey, "true");
      } catch {
        toast.error("Your applications were synced, but this browser couldn't remember the sync marker.");
      }
    }

    const cachedApplications = new Map(state.applications.map((app) => [app.id, app]));
    const remoteApplications = applications.map((app) => {
      const cached = cachedApplications.get(app.id);
      return {
        ...app,
        documentIds: cached?.documentIds ?? [],
        timeline: cached?.timeline.length ? cached.timeline : timelineFor(app),
      };
    });
    const fallbackName = defaults.name.trim() || state.settings.name;
    const fallbackEmail = defaults.email.trim() || state.settings.email;
    state = {
      ...state,
      applications: remoteApplications,
      reminders: syncApplicationFollowUps(remoteApplications, state.reminders),
      settings: {
        ...state.settings,
        name: profile.full_name ?? fallbackName,
        email: profile.email ?? fallbackEmail,
        education: profile.education ?? "",
        college: profile.college_name ?? "",
        graduationYear: profile.graduation_year ? String(profile.graduation_year) : "",
        photo,
        photoPath: profile.profile_picture_url ?? "",
      },
    };
    persist();
  } catch (error) {
    if (activeStorageKey === storageKey) {
      const cachedApplications = state.applications.filter((app) => !app.isSample);
      state = {
        ...state,
        applications: cachedApplications,
        reminders: syncApplicationFollowUps(cachedApplications, state.reminders),
        settings: { ...state.settings, photo: "", photoPath: "" },
      };
      hydratedUserId = userId;
      persist();
      listenToStorageChanges();
      emit();
    }
    throw error;
  }

  hydratedUserId = userId;
  listenToStorageChanges();
  emit();
}

export function dehydrateStore() {
  hydratedUserId = null;
  activeStorageKey = null;
  state = EMPTY_STATE;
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

function syncApplicationFollowUps(applications: Application[], reminders: Reminder[]): Reminder[] {
  const appIds = new Set(applications.map((app) => app.id));
  const retained = reminders.filter(
    (reminder) => !reminder.id.startsWith("fu-") || appIds.has(reminder.applicationId ?? ""),
  );
  return applications.reduce(syncFollowUp, retained);
}

function set(update: (s: AppState) => AppState) {
  const previous = state;
  state = update(state);
  if (!persist()) state = previous;
  emit();
}

function setRemote(update: (s: AppState) => AppState) {
  state = update(state);
  persist();
  emit();
}

function requireUserId(): string {
  if (!hydratedUserId) throw new Error("Sign in again before changing your saved data.");
  return hydratedUserId;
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
  async addApplication(input: ApplicationInput): Promise<string> {
    const app = localApplication(await insertApplication(requireUserId(), input));
    setRemote((s) => ({
      ...s,
      applications: [app, ...s.applications],
      reminders: syncFollowUp(s.reminders, app),
    }));
    return app.id;
  },
  async importApplications(inputs: ApplicationInput[]) {
    const apps = (await insertApplications(requireUserId(), inputs)).map(localApplication);
    setRemote((s) => ({
      ...s,
      applications: [...apps, ...s.applications],
      reminders: apps.reduce(syncFollowUp, s.reminders),
    }));
  },
  async updateApplication(id: string, patch: Partial<ApplicationInput>) {
    const userId = requireUserId();
    const current = state.applications.find((app) => app.id === id);
    if (!current) throw new Error("This application is no longer available.");
    const saved = await updateRemoteApplication(userId, id, patch);
    setRemote((s) => {
      const current = s.applications.find((a) => a.id === id);
      if (!current) return s;
      const next: Application = {
        ...current,
        ...saved,
        documentIds: current.documentIds,
        timeline: current.timeline,
      };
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
  async moveApplication(id: string, status: Status) {
    await actions.updateApplication(id, { status });
  },
  async deleteApplication(id: string) {
    await deleteRemoteApplication(requireUserId(), id);
    setRemote((s) => ({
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
  async updateReminder(id: string, patch: Partial<ReminderInput>) {
    if (id.startsWith("fu-") && patch.date) {
      const app = state.applications.find((a) => followUpId(a.id) === id);
      if (app) await actions.updateApplication(app.id, { followUpDate: patch.date });
    }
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
  async deleteReminder(id: string) {
    if (id.startsWith("fu-")) {
      const app = state.applications.find((a) => followUpId(a.id) === id);
      if (app) await actions.updateApplication(app.id, { followUpDate: "" });
    }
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
  updateProfileSettings(patch: Partial<Settings>) {
    setRemote((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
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
  async clearAll() {
    await deleteAllApplications(requireUserId());
    setRemote((s) => ({ ...EMPTY_STATE, settings: s.settings }));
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
