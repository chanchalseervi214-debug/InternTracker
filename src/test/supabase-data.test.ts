import { describe, expect, it } from "vitest";
import { applicationFromRow, applicationToRow } from "@/lib/supabase-data";
import type { ApplicationInput } from "@/lib/types";

const application: ApplicationInput = {
  company: "Acme Labs",
  role: "Frontend Intern",
  website: "https://acme.example",
  link: "",
  location: "Remote",
  description: "",
  appliedOn: "2026-12-01",
  stipend: 25000,
  status: "interview",
  priority: "high",
  followUpDate: "",
  notes: "Ask about the team.",
};

describe("Supabase application mapping", () => {
  it("writes an authenticated user's record with database enum labels and nullable fields", () => {
    expect(applicationToRow("user-123", application)).toEqual({
      user_id: "user-123",
      company_name: "Acme Labs",
      job_role: "Frontend Intern",
      company_website: "https://acme.example",
      application_link: null,
      location: "Remote",
      stipend: 25000,
      application_date: "2026-12-01",
      follow_up_date: null,
      application_status: "Interview",
      priority_level: "High",
      job_description: null,
      personal_notes: "Ask about the team.",
    });
  });

  it("maps persisted rows back to the application's display model", () => {
    const row = {
      id: "app-123",
      ...applicationToRow("user-123", application),
      stipend: "25000",
      created_at: "2026-12-01T10:00:00.000Z",
      updated_at: "2026-12-01T10:00:00.000Z",
    };

    expect(applicationFromRow(row)).toMatchObject({
      id: "app-123",
      company: "Acme Labs",
      role: "Frontend Intern",
      appliedOn: "2026-12-01",
      stipend: 25000,
      status: "interview",
      priority: "high",
      followUpDate: "",
      notes: "Ask about the team.",
      isSample: false,
    });
  });
});
