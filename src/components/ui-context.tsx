import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { CommandPalette } from "@/components/command-palette";
import {
  ApplicationFormDialog,
  InterviewFormDialog,
  ReminderFormDialog,
  type InterviewTarget,
  type ReminderTarget,
} from "@/components/forms";

interface Ui {
  openApplication: (id?: string) => void;
  openInterview: (target?: Partial<InterviewTarget>) => void;
  openReminder: (target?: Partial<ReminderTarget>) => void;
  openPalette: () => void;
}

const UiContext = createContext<Ui | null>(null);

export function useUi(): Ui {
  const ui = useContext(UiContext);
  if (!ui) throw new Error("useUi must be used inside UiProvider");
  return ui;
}

/** Owns the add/edit dialogs and the search palette so any page can open them. */
export function UiProvider({ children }: { children: ReactNode }) {
  const [appTarget, setAppTarget] = useState<{ id: string | null } | null>(null);
  const [interviewTarget, setInterviewTarget] = useState<InterviewTarget | null>(null);
  const [reminderTarget, setReminderTarget] = useState<ReminderTarget | null>(null);
  const [palette, setPalette] = useState(false);

  const openApplication = useCallback((id?: string) => setAppTarget({ id: id ?? null }), []);
  const openInterview = useCallback(
    (target?: Partial<InterviewTarget>) => setInterviewTarget({ id: null, ...target }),
    [],
  );
  const openReminder = useCallback((target?: Partial<ReminderTarget>) => setReminderTarget({ id: null, ...target }), []);
  const openPalette = useCallback(() => setPalette(true), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const value = useMemo(
    () => ({ openApplication, openInterview, openReminder, openPalette }),
    [openApplication, openInterview, openReminder, openPalette],
  );

  return (
    <UiContext.Provider value={value}>
      {children}
      <ApplicationFormDialog target={appTarget} onClose={() => setAppTarget(null)} />
      <InterviewFormDialog target={interviewTarget} onClose={() => setInterviewTarget(null)} />
      <ReminderFormDialog target={reminderTarget} onClose={() => setReminderTarget(null)} />
      <CommandPalette open={palette} onOpenChange={setPalette} />
    </UiContext.Provider>
  );
}
