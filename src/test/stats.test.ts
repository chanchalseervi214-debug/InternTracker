import { describe, expect, it } from "vitest";
import { applicationsToCsv, csvToApplications } from "@/lib/csv";
import { computeStats } from "@/lib/stats";
import type { Application, Interview, Status } from "@/lib/types";

const app = (id: string, status: Status, appliedOn: string, extra: Partial<Application> = {}): Application => ({
  id,
  company: `Company ${id}`,
  role: "Intern",
  website: "",
  link: "",
  location: "",
  description: "",
  appliedOn,
  stipend: null,
  status,
  priority: "medium",
  followUpDate: "",
  notes: "",
  documentIds: [],
  timeline: [],
  isSample: false,
  createdAt: "",
  ...extra,
});

const now = new Date(2026, 11, 12);

describe("computeStats", () => {
  const apps = [
    app("1", "applied", "2026-12-01"),
    app("2", "assessment", "2026-12-03"),
    app("3", "interview", "2026-11-10"),
    app("4", "selected", "2026-11-12"),
    app("5", "rejected", "2026-11-20"),
    app("6", "rejected", "2026-11-25", {
      timeline: [{ id: "t", date: "2026-11-30", label: "Interview", status: "interview" }],
    }),
    app("7", "applied", "2026-08-02"),
    app("8", "applied", "2026-08-09"),
  ];
  const interviews: Interview[] = [
    { id: "i1", applicationId: "3", company: "", role: "", date: "2026-12-15", time: "10:00", round: "", mode: "online", place: "", notes: "", status: "upcoming", isSample: false },
    { id: "i2", applicationId: "3", company: "", role: "", date: "2026-12-01", time: "10:00", round: "", mode: "online", place: "", notes: "", status: "upcoming", isSample: false },
    { id: "i3", applicationId: "4", company: "", role: "", date: "2026-12-20", time: "10:00", round: "", mode: "online", place: "", notes: "", status: "cancelled", isSample: false },
  ];
  const stats = computeStats(apps, interviews, now);

  it("counts applications by status from the records", () => {
    expect(stats.total).toBe(8);
    expect(stats.byStatus).toEqual({ applied: 3, assessment: 1, interview: 1, selected: 1, rejected: 2 });
  });

  it("counts only upcoming interviews dated today or later as scheduled", () => {
    expect(stats.interviewsScheduled).toBe(1);
  });

  it("counts priorities and upcoming versus overdue application follow-ups", () => {
    const result = computeStats(
      [
        app("high", "applied", "2026-12-01", {
          priority: "high",
          followUpDate: "2026-12-12",
        }),
        app("low", "rejected", "2026-12-02", {
          priority: "low",
          followUpDate: "2026-12-11",
        }),
        app("medium", "interview", "2026-12-03", { followUpDate: "2026-12-20" }),
      ],
      [],
      now,
    );

    expect(result.byPriority).toEqual({ high: 1, medium: 1, low: 1 });
    expect(result.followUpsUpcoming).toBe(2);
    expect(result.followUpsOverdue).toBe(1);
  });

  it("works out selection, rejection and interview rates as a share of all applications", () => {
    expect(stats.selectionRate).toBe(13); // 1 of 8
    expect(stats.rejectionRate).toBe(25); // 2 of 8
    expect(stats.reachedInterview).toBe(3); // interview, selected, and one rejected after an interview
    expect(stats.interviewRate).toBe(38);
  });

  it("groups applications per month and names the busiest month", () => {
    expect(stats.months.map((m) => m.count)).toEqual([0, 2, 0, 0, 4, 2]);
    expect(stats.thisMonth).toBe(2);
    expect(stats.lastMonth).toBe(4);
    expect(stats.bestMonth?.label).toBe("November 2026");
  });

  it("returns zero rates instead of dividing by zero when there are no applications", () => {
    const empty = computeStats([], [], now);
    expect(empty.selectionRate).toBe(0);
    expect(empty.interviewRate).toBe(0);
    expect(empty.bestMonth).toBeNull();
  });
});

describe("CSV export and import", () => {
  it("brings back the same records it exported, commas and quotes included", () => {
    const original = [
      app("1", "interview", "2026-12-01", {
        company: 'Acme, "Labs"',
        notes: "line one\nline two",
        stipend: 25000,
        priority: "high",
        followUpDate: "2026-12-20",
      }),
    ];
    const { records, errors } = csvToApplications(applicationsToCsv(original));
    expect(errors).toEqual([]);
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      company: 'Acme, "Labs"',
      notes: "line one\nline two",
      stipend: 25000,
      status: "interview",
      priority: "high",
      followUpDate: "2026-12-20",
    });
  });

  it("rejects rows without a company, a role or a valid date", () => {
    const { records, errors } = csvToApplications(
      "Company,Job Role,Application Date\n,Intern,2026-12-01\nAcme,Intern,next week\nAcme,Intern,2026-12-01",
    );
    expect(records).toHaveLength(1);
    expect(errors).toHaveLength(2);
  });
});
