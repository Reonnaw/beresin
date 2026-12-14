"use client";

import { useActionState, useId, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";
import { submitClaim, type ClaimFormState } from "@/features/warranty/claim-actions";
import { claimFolder, MAX_CLAIM_FILES, MAX_COMPLAINT_LENGTH, MIN_COMPLAINT_LENGTH, validateComplaint } from "@/features/warranty/lib/claim-input";
import { sniffMediaType, validateFileSize } from "@/features/warranty/lib/work-proof-input";
import { createClient } from "@/lib/supabase/client";

const BUCKET = "claim-evidence";
const ACCEPT = "image/jpeg,image/png,image/webp,video/mp4,video/quicktime";

function sizeLabel(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/**
 * The claim form: what came back, plus optional photos or a video of it. As with the work proof, the files go from the
 * browser straight to the private claim-evidence bucket (a video would not fit through a server action) and only their
 * paths and the description reach the server action.
 */
export function ClaimForm({ warrantyId }: { warrantyId: string }) {
  const id = useId();
  const [state, formAction, submitting] = useActionState<ClaimFormState, FormData>(submitClaim, {});
  const [, startTransition] = useTransition();
  const [files, setFiles] = useState<File[]>([]);
  const [description, setDescription] = useState("");
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string>();
  // A retry after a failed submit must not upload the same files again.
  const uploaded = useRef(new Map<File, string>());
  const input = useRef<HTMLInputElement>(null);

  const length = description.trim().length;
  const descriptionOk = validateComplaint(description) === null;
  const busy = uploading || submitting;

  function addFiles(list: FileList | null) {
    if (!list) return;
    setLocalError(undefined);
    const next = [...files];
    for (const file of list) {
      const sizeError = validateFileSize(file.size);
      if (sizeError) {
        setLocalError(`${file.name}: ${sizeError}`);
        continue;
      }
      if (next.some((f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified)) continue;
      next.push(file);
    }
    if (next.length > MAX_CLAIM_FILES) setLocalError(`Maksimal ${MAX_CLAIM_FILES} berkas bukti.`);
    setFiles(next.slice(0, MAX_CLAIM_FILES));
    if (input.current) input.current.value = "";
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validateComplaint(description);
    if (problem) {
      setLocalError(problem);
      return;
    }
    setLocalError(undefined);
    setUploading(true);
    try {
      const supabase = createClient();
      for (const file of files) {
        if (uploaded.current.has(file)) continue;
        // The name and file.type come from whoever picked the file; its first bytes say what it really is.
        const type = sniffMediaType(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
        if (!type) throw new Error(`${file.name} bukan foto (JPG, PNG, WebP) atau video (MP4, MOV) yang didukung.`);
        const path = `${claimFolder(warrantyId)}${crypto.randomUUID()}.${type.ext}`;
        const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: type.mime, upsert: false });
        if (error) throw new Error(`${file.name} gagal diunggah. Periksa koneksi lalu coba lagi.`);
        uploaded.current.set(file, path);
      }
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : "Unggahan gagal. Coba lagi.");
      setUploading(false);
      return;
    }
    setUploading(false);

    const data = new FormData();
    data.set("warrantyId", warrantyId);
    data.set("description", description);
    data.set("paths", JSON.stringify(files.flatMap((file) => uploaded.current.get(file) ?? [])));
    startTransition(() => formAction(data));
  }

  if (state.saved) {
    return (
      <p role="status" className="text-sm text-success">
        {state.saved}
      </p>
    );
  }

  const error = localError ?? state.error;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <Field
        id={`${id}-description`}
        label="Apa yang bermasalah lagi?"
        hint={`Jelaskan gejalanya dan kapan muncul. Minimal ${MIN_COMPLAINT_LENGTH} karakter. ${length} / ${MAX_COMPLAINT_LENGTH}`}
      >
        <textarea
          id={`${id}-description`}
          rows={4}
          maxLength={MAX_COMPLAINT_LENGTH + 200}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          className={inputStyles}
          aria-describedby={`${id}-description-message`}
        />
      </Field>

      <div className="flex flex-col items-start gap-2 rounded-sm border border-dashed border-border bg-surface-muted p-4">
        <p className="text-sm font-semibold">Foto atau video kendala (opsional, tapi membantu teknisi)</p>
        <p className="text-xs text-muted">
          JPG, PNG, WebP, MP4, atau MOV. Maksimal {MAX_CLAIM_FILES} berkas, masing-masing 50 MB.
        </p>
        <input ref={input} id={`${id}-files`} type="file" accept={ACCEPT} multiple className="sr-only" onChange={(event) => addFiles(event.target.files)} />
        <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => input.current?.click()}>
          Pilih berkas
        </Button>
      </div>

      {files.length > 0 && (
        <ul className="flex flex-col divide-y divide-border border-y border-border" aria-label="Berkas yang akan dikirim">
          {files.map((file) => (
            <li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium">{file.name}</span>
                <span className="text-xs text-muted tabular-nums">{sizeLabel(file.size)}</span>
              </span>
              <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => setFiles(files.filter((f) => f !== file))}>
                Hapus<span className="sr-only"> {file.name}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}

      <p role="alert" className="text-sm text-danger empty:hidden">
        {error}
      </p>
      <Button type="submit" size="lg" className="self-start" disabled={busy || !descriptionOk}>
        {uploading ? "Mengunggah berkas…" : submitting ? "Mengirim…" : "Kirim klaim"}
      </Button>
    </form>
  );
}
