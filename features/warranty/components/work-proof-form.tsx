"use client";

import { useActionState, useId, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";
import { submitWorkProof, type WarrantyFormState } from "@/features/warranty/actions";
import {
  MAX_NOTES_LENGTH,
  MAX_PROOF_FILES,
  MIN_NOTES_LENGTH,
  proofFolder,
  sniffMediaType,
  validateFileCount,
  validateFileSize,
  validateNotes,
  type WorkKind,
} from "@/features/warranty/lib/work-proof-input";
import { cn } from "@/lib/cn";
import { createClient } from "@/lib/supabase/client";

const BUCKET = "work-proofs";
const ACCEPT = "image/jpeg,image/png,image/webp,video/mp4,video/quicktime";

type WorkProofFormProps = {
  kind: WorkKind;
  targetId: string;
  /** True when proof was already sent and the customer has not confirmed yet: sending again replaces it. */
  resubmitting?: boolean;
};

function sizeLabel(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function Requirement({ met, children }: { met: boolean; children: string }) {
  return (
    <li className={cn("flex items-center gap-2 text-sm", met ? "text-success" : "text-muted")}>
      <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        {met ? <path d="M5 12.5l4.5 4.5L19 7.5" /> : <circle cx="12" cy="12" r="8" />}
      </svg>
      <span className={met ? "text-foreground" : undefined}>{children}</span>
      <span className="sr-only">{met ? " (terpenuhi)" : " (belum terpenuhi)"}</span>
    </li>
  );
}

/**
 * Work proof: photos or videos showing the device works, plus notes on what was done. The files go straight from the
 * browser to the private work-proofs bucket (a video would not fit through a server action); only their paths and the
 * notes are sent to the server, which hands them to submit_work_proof.
 */
export function WorkProofForm({ kind, targetId, resubmitting = false }: WorkProofFormProps) {
  const id = useId();
  const [state, formAction, submitting] = useActionState<WarrantyFormState, FormData>(submitWorkProof, {});
  const [, startTransition] = useTransition();
  const [files, setFiles] = useState<File[]>([]);
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string>();
  // A retry after a failed submit must not upload the same files again.
  const uploaded = useRef(new Map<File, string>());
  const input = useRef<HTMLInputElement>(null);

  const notesLength = notes.trim().length;
  const notesOk = validateNotes(notes) === null;
  const filesOk = validateFileCount(files.length) === null;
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
    if (next.length > MAX_PROOF_FILES) setLocalError(validateFileCount(next.length) ?? undefined);
    setFiles(next.slice(0, MAX_PROOF_FILES));
    if (input.current) input.current.value = "";
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validateFileCount(files.length) ?? validateNotes(notes);
    if (problem) {
      setLocalError(problem);
      return;
    }
    setLocalError(undefined);
    setUploading(true);
    try {
      const supabase = createClient();
      const folder = proofFolder(kind, targetId);
      for (const file of files) {
        if (uploaded.current.has(file)) continue;
        // The name and file.type come from whoever picked the file; its first bytes say what it really is.
        const type = sniffMediaType(new Uint8Array(await file.slice(0, 12).arrayBuffer()));
        if (!type) throw new Error(`${file.name} bukan foto (JPG, PNG, WebP) atau video (MP4, MOV) yang didukung.`);
        const path = `${folder}${crypto.randomUUID()}.${type.ext}`;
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
    data.set("kind", kind);
    data.set("targetId", targetId);
    data.set("notes", notes);
    data.set("paths", JSON.stringify(files.map((file) => uploaded.current.get(file))));
    startTransition(() => formAction(data));
  }

  const error = localError ?? state.error;

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      {resubmitting && (
        <p className="rounded-sm border border-border bg-surface-muted p-3 text-sm text-muted">
          Bukti sudah dikirim dan menunggu konfirmasi pelanggan. Mengirim lagi menggantikan bukti sebelumnya.
        </p>
      )}

      <div className="flex flex-col items-start gap-3 rounded-sm border border-dashed border-border bg-surface-muted p-5">
        <p className="font-semibold">Foto atau video bukti perangkat berfungsi</p>
        <p className="text-sm text-muted">
          JPG, PNG, WebP, MP4, atau MOV. Maksimal {MAX_PROOF_FILES} berkas, masing-masing 50 MB.
        </p>
        <input
          ref={input}
          id={`${id}-files`}
          type="file"
          accept={ACCEPT}
          multiple
          className="sr-only"
          onChange={(event) => addFiles(event.target.files)}
          aria-describedby={`${id}-files-hint`}
        />
        <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={() => input.current?.click()}>
          Pilih berkas
        </Button>
        <span id={`${id}-files-hint`} className="sr-only">
          Pilih satu atau lebih foto atau video
        </span>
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

      <Field
        id={`${id}-notes`}
        label="Catatan tindakan"
        hint={`Apa yang diperiksa, diganti, atau diperbaiki, dan hasil ujinya. Minimal ${MIN_NOTES_LENGTH} karakter. ${notesLength} / ${MAX_NOTES_LENGTH}`}
      >
        <textarea
          id={`${id}-notes`}
          rows={4}
          maxLength={MAX_NOTES_LENGTH + 200}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={inputStyles}
          aria-describedby={`${id}-notes-message`}
        />
      </Field>

      <ul className="flex flex-col gap-1.5" aria-label="Syarat pengiriman bukti">
        <Requirement met={filesOk}>Minimal satu foto atau video</Requirement>
        <Requirement met={notesOk}>Catatan tindakan terisi</Requirement>
      </ul>

      <p role="alert" className="text-sm text-danger empty:hidden">
        {error}
      </p>
      <p role="status" className="text-sm text-success empty:hidden">
        {state.saved}
      </p>
      <Button type="submit" size="lg" className="self-start" disabled={busy || !filesOk || !notesOk}>
        {uploading ? "Mengunggah berkas…" : submitting ? "Mengirim…" : "Kirim bukti kerja"}
      </Button>
    </form>
  );
}
