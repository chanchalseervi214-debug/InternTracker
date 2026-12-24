import { addDays, format, subDays } from "date-fns";
import type {
  AppState,
  Application,
  Interview,
  PrepNote,
  PrepQuestion,
  PrepTask,
  Reminder,
  Settings,
  Status,
} from "./types";

export const DEFAULT_SETTINGS: Settings = {
  name: "Alex Morgan",
  email: "",
  education: "",
  college: "",
  graduationYear: "",
  photo: "",
  theme: "light",
  dateFormat: "d MMM yyyy",
  currency: "INR",
  density: "comfortable",
  defaultSort: "newest",
};

export const EMPTY_STATE: AppState = {
  applications: [],
  interviews: [],
  reminders: [],
  questions: [],
  tasks: [],
  notes: [],
  documents: [],
  settings: DEFAULT_SETTINGS,
};

const STAGE_LABEL: Record<Status, string> = {
  applied: "Application submitted",
  assessment: "Moved to assessment",
  interview: "Interview stage",
  selected: "Offer received",
  rejected: "Application closed",
};

/** Sample records are fictional and dated relative to the day the app is first opened. */
export function buildSampleState(now: Date = new Date()): AppState {
  const d = (offset: number) => format(offset >= 0 ? addDays(now, offset) : subDays(now, -offset), "yyyy-MM-dd");

  const app = (
    n: number,
    company: string,
    role: string,
    location: string,
    daysAgo: number,
    stipend: number | null,
    path: Status[],
    priority: Application["priority"],
    followUp: number | null,
    notes: string,
  ): Application => {
    const step = Math.max(1, Math.floor(daysAgo / path.length));
    return {
      id: `sample-app-${n}`,
      company,
      role,
      website: "",
      link: "",
      location,
      description: `Illustrative listing for a ${role} at ${company}. Replace it with the real job description when you add your own applications.`,
      appliedOn: d(-daysAgo),
      stipend,
      status: path[path.length - 1] ?? "applied",
      priority,
      followUpDate: followUp === null ? "" : d(followUp),
      notes,
      documentIds: [],
      timeline: path.map((status, i) => ({
        id: `sample-app-${n}-t${i}`,
        date: d(-daysAgo + i * step),
        label: STAGE_LABEL[status],
        status,
      })),
      isSample: true,
      createdAt: new Date(now.getTime() - daysAgo * 86_400_000).toISOString(),
    };
  };

  const applications: Application[] = [
    app(1, "Northwind Labs", "Frontend Engineering Intern", "Bengaluru · Hybrid", 3, 35000, ["applied"], "high", 4, "Referred by a senior from the coding club."),
    app(2, "Bluepeak Analytics", "Data Analyst Intern", "Remote", 9, 25000, ["applied"], "medium", -2, "Portal says replies take two weeks."),
    app(3, "Lumen Robotics", "Embedded Systems Intern", "Pune · On-site", 16, 30000, ["applied", "assessment"], "high", 2, "Online test covers C and RTOS basics."),
    app(4, "Orbit Fintech", "Backend Developer Intern", "Mumbai · Hybrid", 24, 45000, ["applied", "assessment", "interview"], "high", null, "Two rounds: system design basics, then hiring manager."),
    app(5, "Harbor AI", "Machine Learning Intern", "Hyderabad · On-site", 31, 50000, ["applied", "assessment", "interview"], "high", null, "Revise gradient descent and evaluation metrics."),
    app(6, "Verdant Health", "Product Design Intern", "Remote", 44, 28000, ["applied", "assessment", "interview", "selected"], "medium", null, "Offer letter received. Reply before the deadline."),
    app(7, "Pixelforge Studio", "UI Engineering Intern", "Chennai · On-site", 52, 20000, ["applied", "rejected"], "low", null, "Role was filled internally."),
    app(8, "Quanta Cloud", "DevOps Intern", "Remote", 67, 40000, ["applied", "assessment", "rejected"], "medium", null, "Did not clear the timed assessment."),
    app(9, "Kestrel Mobility", "Android Developer Intern", "Gurugram · Hybrid", 78, 32000, ["applied", "assessment"], "medium", 6, "Take-home app due next week."),
    app(10, "Mosaic Commerce", "Full-Stack Intern", "Bengaluru · On-site", 95, 38000, ["applied", "assessment", "interview", "rejected"], "medium", null, "Good feedback on the project round."),
    app(11, "Tidewater Media", "Content Engineering Intern", "Remote", 118, null, ["applied"], "low", null, "Unpaid, but strong mentorship."),
    app(12, "Cobalt Systems", "QA Automation Intern", "Noida · On-site", 133, 22000, ["applied", "assessment", "interview", "selected"], "low", null, "Second offer, kept as a backup."),
  ];

  const interview = (
    n: number,
    appId: number,
    offset: number,
    time: string,
    round: string,
    mode: Interview["mode"],
    place: string,
    status: Interview["status"],
    notes: string,
  ): Interview => {
    const a = applications[appId - 1];
    return {
      id: `sample-int-${n}`,
      applicationId: a?.id ?? null,
      company: a?.company ?? "",
      role: a?.role ?? "",
      date: d(offset),
      time,
      round,
      mode,
      place,
      notes,
      status,
      isSample: true,
    };
  };

  const interviews: Interview[] = [
    interview(1, 4, 2, "10:30", "Technical round 1", "online", "https://meet.example.com/orbit-round-1", "upcoming", "Revise REST design, SQL joins and indexing."),
    interview(2, 5, 5, "15:00", "ML fundamentals", "online", "https://meet.example.com/harbor-ml", "upcoming", "Walk through the capstone project end to end."),
    interview(3, 4, 9, "11:00", "Hiring manager", "offline", "Orbit Fintech office, Lower Parel, Mumbai", "upcoming", "Prepare questions about the team's roadmap."),
    interview(4, 6, -18, "14:00", "Portfolio review", "online", "https://meet.example.com/verdant-portfolio", "completed", "Went well. They liked the onboarding case study."),
    interview(5, 10, -40, "16:30", "Project deep-dive", "online", "https://meet.example.com/mosaic-project", "completed", "Struggled with the caching question."),
    interview(6, 5, -6, "12:00", "Recruiter screen", "online", "https://meet.example.com/harbor-screen", "cancelled", "Recruiter rescheduled to the ML fundamentals round."),
  ];

  const reminder = (n: number, title: string, appId: number | null, offset: number, notes: string, completed = false): Reminder => ({
    id: `sample-rem-${n}`,
    title,
    applicationId: appId === null ? null : (applications[appId - 1]?.id ?? null),
    date: d(offset),
    notes,
    completed,
    completedAt: completed ? d(offset) : "",
    isSample: true,
  });

  const followUps: Reminder[] = applications
    .filter((a) => a.followUpDate)
    .map((a) => ({
      id: `fu-${a.id}`,
      title: `Follow up with ${a.company}`,
      applicationId: a.id,
      date: a.followUpDate,
      notes: "",
      completed: false,
      completedAt: "",
      isSample: true,
    }));

  const reminders: Reminder[] = [
    ...followUps,
    reminder(1, "Send thank-you note to the Verdant Health panel", 6, -1, "Mention the onboarding case study."),
    reminder(2, "Update resume with the hackathon project", null, 3, "Add metrics for the demo-day result."),
    reminder(3, "Submit Kestrel take-home app", 9, 7, "Record a short walkthrough video too."),
    reminder(4, "Ask Northwind referrer for an update", 1, -9, "", true),
  ];

  const q = (n: number, category: PrepQuestion["category"], question: string, answer: string, company = "", done = false): PrepQuestion => ({
    id: `sample-q-${n}`,
    category,
    question,
    answer,
    company,
    done,
    isSample: true,
  });
  const questions: PrepQuestion[] = [
    q(1, "technical", "Explain the difference between a process and a thread.", "A process has its own memory space; threads share the memory of their process and are cheaper to create and switch.", "", true),
    q(2, "technical", "How does a hash map handle collisions?", "Chaining (a list per bucket) or open addressing (probing for the next free slot). Resize when the load factor gets high.", "", true),
    q(3, "technical", "What happens when you type a URL into a browser?", "", ""),
    q(4, "technical", "Reverse a linked list iteratively and recursively.", "", ""),
    q(5, "hr", "Tell me about yourself.", "Present: final-year student building web apps. Past: two projects and a hackathon. Future: why this internship fits.", "", true),
    q(6, "hr", "Describe a time you disagreed with a teammate.", "", ""),
    q(7, "hr", "Where do you see yourself in three years?", "", ""),
    q(8, "company", "Why do you want to work on payments infrastructure?", "", "Orbit Fintech"),
    q(9, "company", "Which of our research posts did you find most interesting?", "", "Harbor AI"),
  ];

  const t = (n: number, kind: PrepTask["kind"], title: string, done = false): PrepTask => ({
    id: `sample-task-${n}`,
    kind,
    title,
    done,
    isSample: true,
  });
  const tasks: PrepTask[] = [
    t(1, "checklist", "Tailor resume to the role", true),
    t(2, "checklist", "Research the company's product and recent news", true),
    t(3, "checklist", "Prepare three questions for the interviewer"),
    t(4, "checklist", "Test camera, microphone and internet"),
    t(5, "checklist", "Rehearse a two-minute project walkthrough"),
    t(6, "topic", "Arrays, strings and hashing", true),
    t(7, "topic", "Trees and graphs"),
    t(8, "topic", "SQL joins and indexing"),
    t(9, "topic", "Operating system basics", true),
    t(10, "topic", "REST API design"),
  ];

  const notes: PrepNote[] = [
    {
      id: "sample-note-1",
      title: "STAR answer structure",
      body: "Situation → Task → Action → Result. Keep each answer under two minutes and end with a number where possible.",
      updatedAt: now.toISOString(),
      isSample: true,
    },
  ];

  return {
    applications,
    interviews,
    reminders,
    questions,
    tasks,
    notes,
    documents: [],
    settings: DEFAULT_SETTINGS,
  };
}
