import { createFileRoute } from "@tanstack/react-router";
import { Camera, Download, Moon, Sparkles, Sun, Trash2, Upload } from "lucide-react";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import {
  ConfirmDialog,
  PageHeader,
  PageSkeleton,
  SelectField,
  TextField,
  panel,
} from "@/components/common";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { applicationsToCsv, csvToApplications } from "@/lib/csv";
import { deliverFile } from "@/lib/download";
import { clearFiles } from "@/lib/files-db";
import { DATE_FORMATS, initials, todayStr } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { actions, hasSampleData, useAppState, useStoreReady } from "@/lib/store";
import {
  removeProfilePicture,
  saveProfile,
  uploadProfilePicture,
} from "@/lib/supabase-data";
import { CURRENCIES, type Currency, type Settings } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/use-auth";

export const Route = createFileRoute("/settings")({
  head: () => pageHead("Settings", "Your profile, appearance, preferences and data."),
  component: SettingsPage,
});

async function toAvatar(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const size = 192;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");
  const side = Math.min(bitmap.width, bitmap.height);
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  bitmap.close();
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("The image could not be encoded."))),
      "image/jpeg",
      0.85,
    );
  });
}

function ProfileForm({ settings, userId }: { settings: Settings; userId: string }) {
  const [f, setF] = useState({
    name: settings.name,
    email: settings.email,
    education: settings.education,
    college: settings.college,
    graduationYear: settings.graduationYear,
  });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof f, string>>>({});
  const [saving, setSaving] = useState(false);
  const photoInput = useRef<HTMLInputElement>(null);
  const set = (key: keyof typeof f) => (value: string) => setF((p) => ({ ...p, [key]: value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!f.name.trim()) next.name = "Enter your name.";
    if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim()))
      next.email = "Enter a valid email address.";
    if (f.graduationYear.trim() && !/^(19|20)\d{2}$/.test(f.graduationYear.trim()))
      next.graduationYear = "Enter a four-digit year.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setSaving(true);
    try {
      const profile = {
        name: f.name.trim(),
        email: f.email.trim(),
        education: f.education.trim(),
        college: f.college.trim(),
        graduationYear: f.graduationYear.trim(),
      };
      await saveProfile(userId, profile);
      actions.updateProfileSettings(profile);
      toast.success("Profile saved");
    } catch (error) {
      toast.error("Couldn't save your profile.", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function pickPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const photo = await uploadProfilePicture(userId, await toAvatar(file));
      actions.updateProfileSettings({ photo, photoPath: `${userId}/profile.jpg` });
      toast.success("Profile photo updated");
    } catch (error) {
      toast.error("Couldn't update your profile photo.", {
        description:
          error instanceof Error ? error.message : "Check the image and try again.",
      });
    }
  }

  async function clearPhoto() {
    try {
      const cleanupError = await removeProfilePicture(userId, settings.photoPath ?? null);
      actions.updateProfileSettings({ photo: "", photoPath: "" });
      if (cleanupError) {
        toast.warning("Profile photo removed; its storage file couldn't be deleted.", {
          description: cleanupError.message,
        });
      } else {
        toast.success("Profile photo removed");
      }
    } catch (error) {
      toast.error("Couldn't remove your profile photo.", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    }
  }

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="space-y-5">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar className="size-20">
          {settings.photo && <AvatarImage src={settings.photo} alt="Your profile photo" />}
          <AvatarFallback className="bg-primary-soft font-display text-2xl text-foreground">
            {initials(settings.name || "You")}
          </AvatarFallback>
        </Avatar>
        <div className="flex flex-wrap gap-2">
          <input
            ref={photoInput}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Upload profile photo"
            tabIndex={-1}
            onChange={(e) => void pickPhoto(e)}
          />
          <Button type="button" variant="soft" onClick={() => photoInput.current?.click()}>
            <Camera /> {settings.photo ? "Change photo" : "Upload photo"}
          </Button>
          {settings.photo && (
            <Button
              type="button"
              variant="ghost"
              className="rounded-full"
              onClick={() => void clearPhoto()}
            >
              Remove
            </Button>
          )}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id="set-name"
          label="Full name"
          required
          value={f.name}
          onChange={set("name")}
          error={errors.name}
        />
        <TextField
          id="set-email"
          label="Email"
          type="email"
          value={f.email}
          onChange={set("email")}
          error={errors.email}
          placeholder="you@example.com"
        />
        <TextField
          id="set-education"
          label="Education"
          value={f.education}
          onChange={set("education")}
          placeholder="e.g. B.Tech, Computer Science"
        />
        <TextField
          id="set-college"
          label="College name"
          value={f.college}
          onChange={set("college")}
        />
        <TextField
          id="set-year"
          label="Graduation year"
          value={f.graduationYear}
          onChange={set("graduationYear")}
          error={errors.graduationYear}
          placeholder="2027"
        />
      </div>
      <Button type="submit" variant="cta" className="h-11 px-6" disabled={saving}>
        {saving ? "Saving…" : "Save profile"}
      </Button>
    </form>
  );
}

function SettingsPage() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const ready = useStoreReady();
  const state = useAppState();
  const [confirm, setConfirm] = useState<"clear" | "sample" | null>(null);
  const importInput = useRef<HTMLInputElement>(null);
  if (!ready || !userId) return <PageSkeleton />;
  const { settings, applications } = state;

  function exportCsv() {
    if (applications.length === 0) {
      toast.error("There are no applications to export yet.");
      return;
    }
    const blob = new Blob(["\uFEFF" + applicationsToCsv(applications)], {
      type: "text/csv;charset=utf-8",
    });
    void deliverFile(blob, `interntrack-applications-${todayStr()}.csv`);
    toast.success(`Exported ${applications.length} applications`);
  }

  async function importCsv(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const { records, errors } = csvToApplications(await file.text());
    if (records.length > 0) {
      try {
        await actions.importApplications(records);
      } catch (error) {
        toast.error("Couldn't import applications.", {
          description: error instanceof Error ? error.message : "Please try again.",
        });
        return;
      }
    }
    if (records.length > 0 && errors.length === 0)
      toast.success(`Imported ${records.length} applications`);
    else if (records.length > 0)
      toast.warning(`Imported ${records.length} applications, skipped ${errors.length}`, {
        description: errors.slice(0, 3).join(" "),
      });
    else
      toast.error("Nothing was imported", {
        description: errors.slice(0, 3).join(" ") || "No rows found in that file.",
      });
  }

  const themes = [
    {
      id: "light" as const,
      label: "Light",
      hint: "Soft grey and white",
      icon: Sun,
      preview: "bg-[oklch(0.95_0_0)]",
      dot: "bg-[oklch(0.56_0.23_286)]",
    },
    {
      id: "dark" as const,
      label: "Dark purple",
      hint: "Deep purple with lavender",
      icon: Moon,
      preview: "bg-[oklch(0.2_0.04_295)]",
      dot: "bg-[oklch(0.709_0.159_293.5)]",
    },
  ];

  return (
    <div>
      <PageHeader
        title="Settings"
        description="Your profile, appearance, preferences and data."
        crumbs={[{ label: "Dashboard", to: "/" }, { label: "Settings" }]}
      />
      <div className="grid gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="min-w-0 space-y-4 sm:space-y-5">
          <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="profile-title">
            <h2 id="profile-title" className="text-xl font-medium">
              Profile
            </h2>
            <p className="mb-5 mt-1 text-sm text-muted-foreground">
              Shown in the sidebar and on your dashboard greeting.
            </p>
            <ProfileForm settings={settings} userId={userId} />
          </section>

          <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="prefs-title">
            <h2 id="prefs-title" className="text-xl font-medium">
              General preferences
            </h2>
            <p className="mb-5 mt-1 text-sm text-muted-foreground">
              Changes apply straight away across every page.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                id="pref-date"
                label="Date format"
                value={settings.dateFormat}
                onChange={(v) => actions.updateSettings({ dateFormat: v })}
                options={DATE_FORMATS}
              />
              <SelectField
                id="pref-currency"
                label="Currency"
                value={settings.currency}
                onChange={(v) => actions.updateSettings({ currency: v as Currency })}
                options={CURRENCIES.map((c) => ({ value: c, label: c }))}
              />
              <SelectField
                id="pref-density"
                label="Application table rows"
                value={settings.density}
                onChange={(v) => actions.updateSettings({ density: v as Settings["density"] })}
                options={[
                  { value: "comfortable", label: "Comfortable" },
                  { value: "compact", label: "Compact" },
                ]}
              />
              <SelectField
                id="pref-sort"
                label="Default application order"
                value={settings.defaultSort}
                onChange={(v) =>
                  actions.updateSettings({ defaultSort: v as Settings["defaultSort"] })
                }
                options={[
                  { value: "newest", label: "Newest first" },
                  { value: "oldest", label: "Oldest first" },
                ]}
              />
            </div>
          </section>
        </div>

        <div className="min-w-0 space-y-4 sm:space-y-5">
          <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="appearance-title">
            <h2 id="appearance-title" className="text-xl font-medium">
              Appearance
            </h2>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">
              Choose how InternTrack looks on this device.
            </p>
            <div role="radiogroup" aria-label="Theme" className="grid grid-cols-2 gap-3">
              {themes.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={settings.theme === t.id}
                  onClick={() => actions.updateSettings({ theme: t.id })}
                  className={cn(
                    "cursor-pointer rounded-2xl border-2 p-3 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
                    settings.theme === t.id
                      ? "border-primary bg-primary/8"
                      : "border-border hover:bg-accent",
                  )}
                >
                  <span
                    className={cn("mb-3 flex h-16 items-end gap-1.5 rounded-xl p-2", t.preview)}
                    aria-hidden
                  >
                    <span className={cn("h-6 w-3 rounded-full", t.dot)} />
                    <span className={cn("h-10 w-3 rounded-full", t.dot)} />
                    <span className={cn("h-4 w-3 rounded-full opacity-60", t.dot)} />
                  </span>
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <t.icon className="size-4" aria-hidden /> {t.label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{t.hint}</span>
                </button>
              ))}
            </div>
          </section>

          <section className={cn(panel, "p-5 sm:p-6")} aria-labelledby="data-title">
            <h2 id="data-title" className="text-xl font-medium">
              Data management
            </h2>
            <p className="mb-4 mt-1 text-sm text-muted-foreground">
              Applications and profile details sync to your account. Other tracker data stays on this device.
            </p>
            <div className="space-y-2">
              <Button variant="soft" className="h-11 w-full justify-start px-4" onClick={exportCsv}>
                <Download /> Export applications as CSV
              </Button>
              <input
                ref={importInput}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                aria-label="Import applications from a CSV file"
                tabIndex={-1}
                onChange={(e) => void importCsv(e)}
              />
              <Button
                variant="soft"
                className="h-11 w-full justify-start px-4"
                onClick={() => importInput.current?.click()}
              >
                <Upload /> Import applications from CSV
              </Button>
              <p className="px-1 text-xs text-muted-foreground">
                Import uses the same columns as the export: Company, Job Role and Application Date
                (2026-12-31) are required.
              </p>
              {hasSampleData(state) && (
                <Button
                  variant="soft"
                  className="h-11 w-full justify-start px-4"
                  onClick={() => setConfirm("sample")}
                >
                  <Sparkles /> Remove sample data
                </Button>
              )}
              <Button
                variant="soft"
                className="h-11 w-full justify-start px-4 text-destructive hover:text-destructive"
                onClick={() => setConfirm("clear")}
              >
                <Trash2 /> Clear all data
              </Button>
            </div>
          </section>
        </div>
      </div>

      <ConfirmDialog
        open={confirm === "sample"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Remove sample data?"
        description="All records tagged Sample are removed. Anything you added yourself stays."
        confirmLabel="Remove samples"
        onConfirm={() => {
          actions.removeSampleData();
          toast.success("Sample data removed");
          setConfirm(null);
        }}
      />
      <ConfirmDialog
        open={confirm === "clear"}
        onOpenChange={(o) => !o && setConfirm(null)}
        title="Clear all data?"
        description="Every application in your Supabase account and every interview, reminder, preparation item and uploaded document stored on this device will be deleted. Your profile and preferences stay. This can't be undone."
        confirmLabel="Clear everything"
        onConfirm={() => {
          void actions.clearAll().then(async () => {
            await clearFiles(userId);
            toast.success("All data cleared");
            setConfirm(null);
          }).catch((error: unknown) => {
            toast.error("Couldn't clear all data.", {
              description: error instanceof Error ? error.message : "Please try again.",
            });
          });
        }}
      />
    </div>
  );
}
