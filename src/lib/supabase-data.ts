import { supabase } from "@/lib/supabase";
import {
  PRIORITY_LABEL,
  STATUS_LABEL,
  STATUSES,
  PRIORITIES,
  type Application,
  type ApplicationInput,
  type Priority,
  type Settings,
  type Status,
} from "@/lib/types";

export interface ApplicationRow {
  id: string;
  user_id: string;
  company_name: string;
  job_role: string;
  company_website: string | null;
  application_link: string | null;
  location: string | null;
  stipend: number | string | null;
  application_date: string;
  follow_up_date: string | null;
  application_status: string;
  priority_level: string;
  job_description: string | null;
  personal_notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProfileRow {
  id: string;
  full_name: string | null;
  email: string | null;
  education: string | null;
  college_name: string | null;
  graduation_year: number | null;
  profile_picture_url: string | null;
  created_at: string;
  updated_at: string;
}

type ApplicationDbValues = Omit<ApplicationRow, "id" | "created_at" | "updated_at">;
type ApplicationDbPatch = Partial<Omit<ApplicationDbValues, "user_id">>;

const nullable = (value: string) => value.trim() || null;

function statusFromLabel(label: string): Status {
  const status = STATUSES.find((candidate) => STATUS_LABEL[candidate] === label);
  if (!status) throw new Error(`Unsupported application status returned by Supabase: ${label}`);
  return status;
}

function priorityFromLabel(label: string): Priority {
  const priority = PRIORITIES.find((candidate) => PRIORITY_LABEL[candidate] === label);
  if (!priority) throw new Error(`Unsupported priority returned by Supabase: ${label}`);
  return priority;
}

export function applicationFromRow(row: ApplicationRow): Application {
  const stipend = row.stipend === null ? null : Number(row.stipend);
  if (stipend !== null && !Number.isFinite(stipend)) {
    throw new Error(`Application ${row.id} has an invalid stipend value.`);
  }
  return {
    id: row.id,
    company: row.company_name,
    role: row.job_role,
    website: row.company_website ?? "",
    link: row.application_link ?? "",
    location: row.location ?? "",
    description: row.job_description ?? "",
    appliedOn: row.application_date,
    stipend,
    status: statusFromLabel(row.application_status),
    priority: priorityFromLabel(row.priority_level),
    followUpDate: row.follow_up_date ?? "",
    notes: row.personal_notes ?? "",
    documentIds: [],
    timeline: [],
    isSample: false,
    createdAt: row.created_at,
  };
}

export function applicationToRow(userId: string, input: ApplicationInput): ApplicationDbValues {
  return {
    user_id: userId,
    company_name: input.company.trim(),
    job_role: input.role.trim(),
    company_website: nullable(input.website),
    application_link: nullable(input.link),
    location: nullable(input.location),
    stipend: input.stipend,
    application_date: input.appliedOn,
    follow_up_date: nullable(input.followUpDate),
    application_status: STATUS_LABEL[input.status],
    priority_level: PRIORITY_LABEL[input.priority],
    job_description: nullable(input.description),
    personal_notes: nullable(input.notes),
  };
}

export async function importCachedApplications(userId: string, applications: Application[]) {
  if (applications.length === 0) return [];
  const { data, error } = await supabase
    .from("applications")
    .insert(
      applications.map((app) => ({
        id: app.id,
        ...applicationToRow(userId, {
          company: app.company,
          role: app.role,
          website: app.website,
          link: app.link,
          location: app.location,
          description: app.description,
          appliedOn: app.appliedOn,
          stipend: app.stipend,
          status: app.status,
          priority: app.priority,
          followUpDate: app.followUpDate,
          notes: app.notes,
        }),
      })),
    )
    .select("*")
    .returns<ApplicationRow[]>();
  if (error) throw error;
  return data.map(applicationFromRow);
}

function applicationPatchToRow(patch: Partial<ApplicationInput>): ApplicationDbPatch {
  const row: ApplicationDbPatch = {};
  if ("company" in patch) row.company_name = patch.company?.trim() ?? "";
  if ("role" in patch) row.job_role = patch.role?.trim() ?? "";
  if ("website" in patch) row.company_website = patch.website ? nullable(patch.website) : null;
  if ("link" in patch) row.application_link = patch.link ? nullable(patch.link) : null;
  if ("location" in patch) row.location = patch.location ? nullable(patch.location) : null;
  if ("stipend" in patch) row.stipend = patch.stipend ?? null;
  if ("appliedOn" in patch) row.application_date = patch.appliedOn ?? "";
  if ("followUpDate" in patch)
    row.follow_up_date = patch.followUpDate ? nullable(patch.followUpDate) : null;
  if ("status" in patch && patch.status) row.application_status = STATUS_LABEL[patch.status];
  if ("priority" in patch && patch.priority) row.priority_level = PRIORITY_LABEL[patch.priority];
  if ("description" in patch)
    row.job_description = patch.description ? nullable(patch.description) : null;
  if ("notes" in patch) row.personal_notes = patch.notes ? nullable(patch.notes) : null;
  return row;
}

async function readProfile(userId: string) {
  return supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle()
    .overrideTypes<ProfileRow, { merge: false }>();
}

export async function loadProfile(
  userId: string,
  defaults: Pick<Settings, "name" | "email">,
): Promise<{ profile: ProfileRow; photo: string }> {
  const initial = await readProfile(userId);
  if (initial.error) throw initial.error;
  let profile = initial.data;

  if (!profile) {
    const created = await supabase
      .from("profiles")
      .insert({
        id: userId,
        full_name: defaults.name.trim() || null,
        email: defaults.email.trim() || null,
      })
      .select("*")
      .single()
      .overrideTypes<ProfileRow, { merge: false }>();
    if (created.error?.code === "23505") {
      const existing = await readProfile(userId);
      if (existing.error) throw existing.error;
      profile = existing.data;
    } else if (created.error) {
      throw created.error;
    } else {
      profile = created.data;
    }
  }

  if (!profile) throw new Error("The profile record could not be loaded or created.");

  let photo = "";
  if (profile.profile_picture_url) {
    const { data, error: photoError } = await supabase.storage
      .from("profile-pictures")
      .createSignedUrl(profile.profile_picture_url, 60 * 60 * 24);
    if (photoError) throw photoError;
    photo = data.signedUrl;
  }
  return { profile, photo };
}

export async function saveProfile(
  userId: string,
  profile: Pick<Settings, "name" | "email" | "education" | "college" | "graduationYear">,
) {
  const year = profile.graduationYear.trim();
  const { error } = await supabase.from("profiles").upsert(
    {
      id: userId,
      full_name: nullable(profile.name),
      email: nullable(profile.email),
      education: nullable(profile.education),
      college_name: nullable(profile.college),
      graduation_year: year ? Number(year) : null,
    },
    { onConflict: "id" },
  );
  if (error) throw error;
}

export async function uploadProfilePicture(userId: string, image: Blob) {
  const path = `${userId}/profile.jpg`;
  const { error: uploadError } = await supabase.storage
    .from("profile-pictures")
    .upload(path, image, { contentType: "image/jpeg", upsert: true });
  if (uploadError) throw uploadError;

  const { data, error: urlError } = await supabase.storage
    .from("profile-pictures")
    .createSignedUrl(path, 60 * 60 * 24);
  if (urlError) throw urlError;

  const { error: profileError } = await supabase
    .from("profiles")
    .update({ profile_picture_url: path })
    .eq("id", userId);
  if (profileError) throw profileError;

  return data.signedUrl;
}

export async function removeProfilePicture(userId: string, path: string | null) {
  const { error: profileError } = await supabase
    .from("profiles")
    .update({ profile_picture_url: null })
    .eq("id", userId);
  if (profileError) throw profileError;
  if (!path) return null;

  const { error: storageError } = await supabase.storage.from("profile-pictures").remove([path]);
  return storageError;
}

export async function listApplications(userId: string): Promise<Application[]> {
  const { data, error } = await supabase
    .from("applications")
    .select("*")
    .eq("user_id", userId)
    .order("application_date", { ascending: false })
    .order("created_at", { ascending: false })
    .overrideTypes<ApplicationRow[], { merge: false }>();
  if (error) throw error;
  return data.map(applicationFromRow);
}

export async function insertApplication(userId: string, input: ApplicationInput) {
  const { data, error } = await supabase
    .from("applications")
    .insert(applicationToRow(userId, input))
    .select("*")
    .single()
    .overrideTypes<ApplicationRow, { merge: false }>();
  if (error) throw error;
  return applicationFromRow(data);
}

export async function insertApplications(userId: string, inputs: ApplicationInput[]) {
  if (inputs.length === 0) return [];
  const { data, error } = await supabase
    .from("applications")
    .insert(inputs.map((input) => applicationToRow(userId, input)))
    .select("*")
    .overrideTypes<ApplicationRow[], { merge: false }>();
  if (error) throw error;
  return data.map(applicationFromRow);
}

export async function updateApplication(
  userId: string,
  id: string,
  patch: Partial<ApplicationInput>,
) {
  const { data, error } = await supabase
    .from("applications")
    .update(applicationPatchToRow(patch))
    .eq("id", id)
    .eq("user_id", userId)
    .select("*")
    .single()
    .overrideTypes<ApplicationRow, { merge: false }>();
  if (error) throw error;
  return applicationFromRow(data);
}

export async function deleteApplication(userId: string, id: string) {
  const { error } = await supabase.from("applications").delete().eq("id", id).eq("user_id", userId);
  if (error) throw error;
}

export async function deleteAllApplications(userId: string) {
  const { error } = await supabase.from("applications").delete().eq("user_id", userId);
  if (error) throw error;
}
