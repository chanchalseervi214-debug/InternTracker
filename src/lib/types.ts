export const STATUSES = ["applied", "assessment", "interview", "selected", "rejected"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = {
  applied: "Applied",
  assessment: "Assessment",
  interview: "Interview",
  selected: "Selected",
  rejected: "Rejected",
};

export const PRIORITIES = ["high", "medium", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_LABEL: Record<Priority, string> = { high: "High", medium: "Medium", low: "Low" };

export interface TimelineEvent {
  id: string;
  date: string;
  label: string;
  status: Status | null;
}

export interface Application {
  id: string;
  company: string;
  role: string;
  website: string;
  link: string;
  location: string;
  description: string;
  appliedOn: string;
  /** Monthly stipend in the user's currency; null when unpaid or not listed. */
  stipend: number | null;
  status: Status;
  priority: Priority;
  followUpDate: string;
  notes: string;
  documentIds: string[];
  timeline: TimelineEvent[];
  isSample: boolean;
  createdAt: string;
}
export type ApplicationInput = Omit<
  Application,
  "id" | "documentIds" | "timeline" | "isSample" | "createdAt"
>;

export const INTERVIEW_STATUSES = ["upcoming", "completed", "cancelled"] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];
export interface Interview {
  id: string;
  applicationId: string | null;
  company: string;
  role: string;
  date: string;
  time: string;
  round: string;
  mode: "online" | "offline";
  /** Meeting link for online interviews, address for offline ones. */
  place: string;
  notes: string;
  status: InterviewStatus;
  isSample: boolean;
}
export type InterviewInput = Omit<Interview, "id" | "isSample">;

export interface Reminder {
  id: string;
  title: string;
  applicationId: string | null;
  date: string;
  notes: string;
  completed: boolean;
  completedAt: string;
  isSample: boolean;
}
export type ReminderInput = Pick<Reminder, "title" | "applicationId" | "date" | "notes">;

export const PREP_CATEGORIES = ["technical", "hr", "company"] as const;
export type PrepCategory = (typeof PREP_CATEGORIES)[number];
export const PREP_LABEL: Record<PrepCategory, string> = {
  technical: "Technical",
  hr: "HR",
  company: "Company-specific",
};
export interface PrepQuestion {
  id: string;
  category: PrepCategory;
  question: string;
  answer: string;
  company: string;
  done: boolean;
  isSample: boolean;
}
export interface PrepTask {
  id: string;
  kind: "checklist" | "topic";
  title: string;
  done: boolean;
  isSample: boolean;
}
export interface PrepNote {
  id: string;
  title: string;
  body: string;
  updatedAt: string;
  isSample: boolean;
}

export const DOC_CATEGORIES = ["resume", "cover-letter", "certificate", "other"] as const;
export type DocCategory = (typeof DOC_CATEGORIES)[number];
export const DOC_LABEL: Record<DocCategory, string> = {
  resume: "Resumes",
  "cover-letter": "Cover Letters",
  certificate: "Certificates",
  other: "Other Documents",
};
export interface DocMeta {
  id: string;
  name: string;
  category: DocCategory;
  mime: string;
  size: number;
  uploadedAt: string;
  description: string;
  version: string;
}

export const CURRENCIES = ["INR", "USD", "EUR", "GBP"] as const;
export type Currency = (typeof CURRENCIES)[number];
export interface Settings {
  name: string;
  email: string;
  education: string;
  college: string;
  graduationYear: string;
  photo: string;
  photoPath?: string;
  theme: "light" | "dark";
  dateFormat: string;
  currency: Currency;
  density: "comfortable" | "compact";
  defaultSort: "newest" | "oldest";
}

export interface AppState {
  applications: Application[];
  interviews: Interview[];
  reminders: Reminder[];
  questions: PrepQuestion[];
  tasks: PrepTask[];
  notes: PrepNote[];
  documents: DocMeta[];
  settings: Settings;
}
