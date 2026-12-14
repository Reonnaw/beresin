/** Rules for the proof a technician (or admin) uploads. Shared by the form, the server action and the tests. */

export const MIN_NOTES_LENGTH = 20;
export const MAX_NOTES_LENGTH = 2000;
export const MAX_PROOF_FILES = 10;
/** The work-proofs bucket refuses anything larger. */
export const MAX_PROOF_FILE_BYTES = 50 * 1024 * 1024;

export type MediaType = {
  mime: "image/jpeg" | "image/png" | "image/webp" | "video/mp4" | "video/quicktime";
  ext: "jpg" | "png" | "webp" | "mp4" | "mov";
  kind: "image" | "video";
};

function at(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

/**
 * The type of a file, read from its first bytes. The browser's file.type and the file name are chosen by whoever
 * uploads, so they do not decide what gets stored. Needs at least the first 12 bytes.
 */
export function sniffMediaType(bytes: Uint8Array): MediaType | null {
  if (at(bytes, [0xff, 0xd8, 0xff])) return { mime: "image/jpeg", ext: "jpg", kind: "image" };
  if (at(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: "image/png", ext: "png", kind: "image" };
  // RIFF....WEBP
  if (at(bytes, [0x52, 0x49, 0x46, 0x46]) && at(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    return { mime: "image/webp", ext: "webp", kind: "image" };
  }
  // ISO base media: 4 size bytes, then "ftyp", then the brand. "qt  " is QuickTime (.mov), anything else MP4.
  if (at(bytes, [0x66, 0x74, 0x79, 0x70], 4)) {
    return at(bytes, [0x71, 0x74, 0x20, 0x20], 8)
      ? { mime: "video/quicktime", ext: "mov", kind: "video" }
      : { mime: "video/mp4", ext: "mp4", kind: "video" };
  }
  return null;
}

export function validateNotes(raw: string): string | null {
  const length = raw.trim().length;
  if (length < MIN_NOTES_LENGTH) return `Catatan tindakan minimal ${MIN_NOTES_LENGTH} karakter (sekarang ${length}).`;
  if (length > MAX_NOTES_LENGTH) return `Catatan tindakan maksimal ${MAX_NOTES_LENGTH} karakter.`;
  return null;
}

export function validateFileCount(count: number): string | null {
  if (count < 1) return "Unggah minimal satu foto atau video bukti perangkat berfungsi.";
  if (count > MAX_PROOF_FILES) return `Maksimal ${MAX_PROOF_FILES} berkas bukti.`;
  return null;
}

export function validateFileSize(size: number): string | null {
  if (size <= 0) return "Berkas kosong.";
  if (size > MAX_PROOF_FILE_BYTES) return "Setiap berkas maksimal 50 MB.";
  return null;
}

export type WorkKind = "booking" | "order";

export function isWorkKind(value: unknown): value is WorkKind {
  return value === "booking" || value === "order";
}

/** "bookings/<id>/" or "orders/<id>/": the storage folder of one job. */
export function proofFolder(kind: WorkKind, targetId: string): string {
  return `${kind === "booking" ? "bookings" : "orders"}/${targetId}/`;
}

/**
 * Reads the list of uploaded paths the form sends back. Anything that is not a plain list of this job's own
 * single-level files is refused here; submit_work_proof checks it again, and that check has the last word.
 */
export function parseProofPaths(raw: unknown, kind: WorkKind, targetId: string): string[] | { error: string } {
  if (typeof raw !== "string") return { error: "Berkas bukti tidak valid." };
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    return { error: "Berkas bukti tidak valid." };
  }
  if (!Array.isArray(list)) return { error: "Berkas bukti tidak valid." };
  const countError = validateFileCount(list.length);
  if (countError) return { error: countError };

  const folder = proofFolder(kind, targetId);
  const paths: string[] = [];
  for (const item of list) {
    if (typeof item !== "string" || !item.startsWith(folder)) return { error: "Berkas bukti tidak valid." };
    const name = item.slice(folder.length);
    if (!/^[0-9a-f-]{36}\.(jpg|png|webp|mp4|mov)$/.test(name)) return { error: "Berkas bukti tidak valid." };
    paths.push(item);
  }
  return paths;
}

export function isVideoPath(path: string): boolean {
  return /\.(mp4|mov)$/i.test(path);
}
