import { createFileRoute } from "@tanstack/react-router";
import {
  Download,
  FileText,
  FolderOpen,
  HardDrive,
  Link2,
  Pencil,
  Trash2,
  Upload,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";
import {
  AreaField,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  PageSkeleton,
  SelectField,
  TextField,
  panel,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { deliverFile } from "@/lib/download";
import { deleteFile, getFile, putFile } from "@/lib/files-db";
import { fmtBytes, fmtDate, todayStr } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { actions, useAppState, useStoreReady } from "@/lib/store";
import { DOC_CATEGORIES, DOC_LABEL, type DocCategory, type DocMeta } from "@/lib/types";
import { useAuth } from "@/lib/use-auth";
import { cn } from "@/lib/utils";

const MAX_BYTES = 15 * 1024 * 1024;

export const Route = createFileRoute("/documents")({
  validateSearch: z.object({ category: z.string().optional() }),
  head: () =>
    pageHead(
      "Document Manager",
      "Keep resumes, cover letters and certificates ready for every application.",
    ),
  component: DocumentsPage,
});

const categoryOptions = DOC_CATEGORIES.map((c) => ({ value: c, label: DOC_LABEL[c] }));
const fileType = (d: Pick<DocMeta, "name" | "mime">) =>
  d.name.includes(".") ? (d.name.split(".").pop() ?? "").toUpperCase() : d.mime || "File";

function DocumentForm({
  existing,
  userId,
  onDone,
}: {
  existing: DocMeta | null;
  userId: string;
  onDone: () => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState(existing?.name ?? "");
  const [category, setCategory] = useState<DocCategory>(existing?.category ?? "resume");
  const [version, setVersion] = useState(existing?.version ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [errors, setErrors] = useState<{ file?: string; name?: string }>({});
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: { file?: string; name?: string } = {};
    if (!existing && !file) next.file = "Choose a file to upload.";
    if (file && file.size > MAX_BYTES) next.file = "That file is larger than 15 MB.";
    if (!name.trim()) next.name = "Give the document a name.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    const details = {
      name: name.trim(),
      category,
      version: version.trim(),
      description: description.trim(),
    };
    if (existing) {
      actions.updateDocument(existing.id, details);
      toast.success("Document updated");
      onDone();
      return;
    }
    if (!file) return;
    setSaving(true);
    try {
      const id = crypto.randomUUID();
      await putFile(userId, id, file);
      actions.addDocument({
        ...details,
        id,
        mime: file.type,
        size: file.size,
        uploadedAt: todayStr(),
      });
      toast.success(`${details.name} saved on this device`);
      onDone();
    } catch {
      toast.error(
        "Couldn't save the file in this browser. Private windows and full storage can block it.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
      {!existing && (
        <div className="space-y-1.5">
          <Label htmlFor="doc-file">
            File{" "}
            <span className="text-destructive" aria-hidden>
              *
            </span>
          </Label>
          <input
            id="doc-file"
            type="file"
            aria-describedby={errors.file ? "doc-file-error" : undefined}
            onChange={(e) => {
              const picked = e.target.files?.[0] ?? null;
              setFile(picked);
              if (picked && !name) setName(picked.name);
            }}
            className="block w-full cursor-pointer rounded-xl border border-dashed border-input bg-muted p-3 text-sm file:mr-3 file:cursor-pointer file:rounded-full file:border-0 file:bg-cta file:px-4 file:py-2 file:text-sm file:font-medium file:text-cta-foreground"
          />
          {errors.file && (
            <p id="doc-file-error" role="alert" className="text-xs font-medium text-destructive">
              {errors.file}
            </p>
          )}
        </div>
      )}
      <TextField
        id="doc-name"
        label="Document name"
        required
        value={name}
        onChange={setName}
        error={errors.name}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id="doc-category"
          label="Category"
          value={category}
          onChange={(v) => setCategory(v as DocCategory)}
          options={categoryOptions}
        />
        <TextField
          id="doc-version"
          label="Version label"
          value={version}
          onChange={setVersion}
          placeholder="e.g. v2 — backend roles"
        />
      </div>
      <AreaField
        id="doc-description"
        label="Description"
        value={description}
        onChange={setDescription}
        rows={2}
      />
      <DialogFooter className="gap-2">
        <Button type="button" variant="soft" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" variant="cta" disabled={saving}>
          {saving ? "Saving…" : existing ? "Save changes" : "Upload document"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function DocumentsPage() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const ready = useStoreReady();
  const { documents, applications, settings } = useAppState();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [target, setTarget] = useState<{ doc: DocMeta | null } | null>(null);
  const [deleting, setDeleting] = useState<DocMeta | null>(null);
  const busy = useRef(false);
  if (!ready || !userId) return <PageSkeleton />;
  const authenticatedUserId = userId;

  const category = DOC_CATEGORIES.find((c) => c === search.category);
  const shown = documents.filter((d) => !category || d.category === category);

  async function download(doc: DocMeta) {
    if (busy.current) return;
    busy.current = true;
    try {
      const blob = await getFile(authenticatedUserId, doc.id);
      if (!blob) {
        toast.error("This file is no longer in this browser's storage.");
        return;
      }
      await deliverFile(blob, doc.name);
    } catch {
      toast.error("Couldn't open the file.");
    } finally {
      busy.current = false;
    }
  }

  const toggleLink = (appId: string, docId: string) => {
    const app = applications.find((a) => a.id === appId);
    if (!app) return;
    actions.setApplicationDocuments(
      appId,
      app.documentIds.includes(docId)
        ? app.documentIds.filter((d) => d !== docId)
        : [...app.documentIds, docId],
    );
  };
  const chip = (active: boolean) =>
    cn(
      "min-h-9 shrink-0 cursor-pointer rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
      active ? "bg-card shadow-card" : "text-muted-foreground hover:text-foreground",
    );

  return (
    <div>
      <PageHeader
        title="Document Manager"
        description="Keep your resumes, cover letters and certificates ready to send."
        crumbs={[{ label: "Dashboard", to: "/" }, { label: "Document Manager" }]}
        actions={
          <Button variant="cta" className="h-11 px-5" onClick={() => setTarget({ doc: null })}>
            <Upload /> Upload Document
          </Button>
        }
      />

      <p className="mb-4 flex items-start gap-2.5 rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-3.5 text-sm">
        <HardDrive className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <span>
          <span className="font-semibold">Files stay in this browser on this device.</span>{" "}
          <span className="text-muted-foreground">
            They survive a refresh, but they aren't backed up online and disappear if you clear your
            browser data. Keep your originals.
          </span>
        </span>
      </p>

      <div
        role="group"
        aria-label="Filter documents by category"
        className="mb-4 flex w-full gap-1 overflow-x-auto rounded-full bg-muted p-1 sm:w-fit"
      >
        <button
          type="button"
          aria-pressed={!category}
          className={chip(!category)}
          onClick={() => void navigate({ to: ".", search: {}, replace: true })}
        >
          All ({documents.length})
        </button>
        {DOC_CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={category === c}
            className={chip(category === c)}
            onClick={() => void navigate({ to: ".", search: { category: c }, replace: true })}
          >
            {DOC_LABEL[c]} ({documents.filter((d) => d.category === c).length})
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className={panel}>
          <EmptyState
            icon={FolderOpen}
            title={category ? `No ${DOC_LABEL[category].toLowerCase()} yet` : "No documents yet"}
            description="Upload a resume, cover letter or certificate to keep it handy and link it to applications."
            action={
              <Button variant="cta" onClick={() => setTarget({ doc: null })}>
                <Upload /> Upload Document
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((d) => {
            const used = applications.filter((a) => a.documentIds.includes(d.id));
            return (
              <li key={d.id} className={cn(panel, "flex flex-col p-5")}>
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
                  <span className="flex size-11 items-center justify-center rounded-xl bg-primary/12 text-primary">
                    <FileText className="size-5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <h2
                      className="truncate font-sans text-base font-semibold tracking-normal"
                      title={d.name}
                    >
                      {d.name}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {fileType(d)} · {fmtBytes(d.size)} · Uploaded{" "}
                      {fmtDate(d.uploadedAt, settings.dateFormat)}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                  <span className="rounded-full bg-muted px-2.5 py-1 font-semibold">
                    {DOC_LABEL[d.category]}
                  </span>
                  {d.version && (
                    <span className="rounded-full bg-primary/12 px-2.5 py-1 font-semibold text-primary">
                      {d.version}
                    </span>
                  )}
                </div>
                {d.description && (
                  <p className="mt-3 text-sm text-muted-foreground">{d.description}</p>
                )}
                <p className="mt-3 flex-1 text-xs text-muted-foreground">
                  {used.length === 0
                    ? "Not linked to any application yet."
                    : `Submitted with: ${used.map((a) => a.company).join(", ")}`}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-1 border-t pt-3">
                  <Button variant="soft" size="sm" onClick={() => void download(d)}>
                    <Download /> Download
                  </Button>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="rounded-full"
                        aria-label={`Link ${d.name} to applications`}
                      >
                        <Link2 /> Link
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent align="start" className="w-72 rounded-2xl p-3">
                      <p className="mb-2 text-sm font-semibold">Submitted with</p>
                      {applications.length === 0 ? (
                        <p className="text-sm text-muted-foreground">Add an application first.</p>
                      ) : (
                        <ul className="max-h-64 space-y-1 overflow-y-auto">
                          {applications.map((a) => (
                            <li key={a.id}>
                              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg p-2 text-sm hover:bg-accent">
                                <Checkbox
                                  checked={a.documentIds.includes(d.id)}
                                  onCheckedChange={() => toggleLink(a.id, d.id)}
                                />
                                <span className="min-w-0 truncate">
                                  {a.company}{" "}
                                  <span className="text-muted-foreground">· {a.role}</span>
                                </span>
                              </label>
                            </li>
                          ))}
                        </ul>
                      )}
                    </PopoverContent>
                  </Popover>
                  <span className="ml-auto flex">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="rounded-full"
                      aria-label={`Edit details of ${d.name}`}
                      onClick={() => setTarget({ doc: d })}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="rounded-full text-destructive hover:text-destructive"
                      aria-label={`Delete ${d.name}`}
                      onClick={() => setDeleting(d)}
                    >
                      <Trash2 />
                    </Button>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Dialog open={target !== null} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-3xl sm:max-w-xl">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-medium">
              {target?.doc ? "Edit document details" : "Upload document"}
            </DialogTitle>
            <DialogDescription>
              Up to 15 MB. Use the version label to tell resume versions apart.
            </DialogDescription>
          </DialogHeader>
          {target && (
            <DocumentForm
              key={target.doc?.id ?? "new"}
              existing={target.doc}
              userId={authenticatedUserId}
              onDone={() => setTarget(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "document"}?`}
        description="The file is removed from this browser and unlinked from any applications. This can't be undone."
        onConfirm={() => {
          if (!deleting) return;
          const doc = deleting;
          setDeleting(null);
          actions.deleteDocument(doc.id);
          void deleteFile(authenticatedUserId, doc.id).catch(() => undefined);
          toast.success(`${doc.name} deleted`);
        }}
      />
    </div>
  );
}
