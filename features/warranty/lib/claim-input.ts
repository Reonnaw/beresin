/** Rules for a warranty claim. Shared by the form, the server actions and the tests; the database checks them again. */

export const MIN_COMPLAINT_LENGTH = 20;
export const MAX_COMPLAINT_LENGTH = 2000;
export const MAX_CLAIM_FILES = 10;
export const MAX_REVIEW_NOTES_LENGTH = 2000;
export const MIN_REJECTION_LENGTH = 10;

export function validateComplaint(raw: string): string | null {
  const length = raw.trim().length;
  if (length < MIN_COMPLAINT_LENGTH) return `Jelaskan keluhanmu minimal ${MIN_COMPLAINT_LENGTH} karakter (sekarang ${length}).`;
  if (length > MAX_COMPLAINT_LENGTH) return `Keluhan maksimal ${MAX_COMPLAINT_LENGTH} karakter.`;
  return null;
}

/** "<warranty id>/": the storage folder of one warranty's claim evidence. */
export function claimFolder(warrantyId: string): string {
  return `${warrantyId}/`;
}

/**
 * Reads the list of uploaded paths the form sends back. Photos and videos are optional (an empty list is fine), but
 * everything listed must be a plain single-level file inside this warranty's own folder. The database checks again.
 */
export function parseClaimPaths(raw: unknown, warrantyId: string): string[] | { error: string } {
  if (raw === null || raw === undefined || raw === "") return [];
  if (typeof raw !== "string") return { error: "Berkas bukti tidak valid." };
  let list: unknown;
  try {
    list = JSON.parse(raw);
  } catch {
    return { error: "Berkas bukti tidak valid." };
  }
  if (!Array.isArray(list)) return { error: "Berkas bukti tidak valid." };
  if (list.length > MAX_CLAIM_FILES) return { error: `Maksimal ${MAX_CLAIM_FILES} berkas bukti.` };

  const folder = claimFolder(warrantyId);
  const paths: string[] = [];
  for (const item of list) {
    if (typeof item !== "string" || !item.startsWith(folder)) return { error: "Berkas bukti tidak valid." };
    if (!/^[0-9a-f-]{36}\.(jpg|png|webp|mp4|mov)$/.test(item.slice(folder.length))) return { error: "Berkas bukti tidak valid." };
    paths.push(item);
  }
  if (new Set(paths).size !== paths.length) return { error: "Berkas bukti tidak valid." };
  return paths;
}

export type ReviewAction = "review" | "approve_rework" | "reject";

export function isReviewAction(value: unknown): value is ReviewAction {
  return value === "review" || value === "approve_rework" || value === "reject";
}

/** Only the rejection needs words: the customer is owed a reason. */
export function validateReviewNotes(action: ReviewAction, raw: string): string | null {
  const notes = raw.trim();
  if (notes.length > MAX_REVIEW_NOTES_LENGTH) return `Catatan maksimal ${MAX_REVIEW_NOTES_LENGTH} karakter.`;
  if (action === "reject" && notes.length < MIN_REJECTION_LENGTH) return `Tulis alasan penolakan, minimal ${MIN_REJECTION_LENGTH} karakter.`;
  return null;
}
