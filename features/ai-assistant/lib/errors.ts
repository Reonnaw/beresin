import type { ChatErrorCode } from "../types/index.ts";

/** Failure with a user-safe message. `cause` keeps the technical detail for server logs only. */
export class AssistantError extends Error {
  code: ChatErrorCode;
  status: number;

  constructor(code: ChatErrorCode, status: number, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "AssistantError";
    this.code = code;
    this.status = status;
  }
}

export const USER_MESSAGES = {
  invalid_request: "Pesan tidak valid. Periksa isi pesanmu lalu coba lagi.",
  payload_too_large: "Pesan terlalu besar.",
  unsupported_media_type: "Format permintaan tidak didukung.",
  rate_limited: "Terlalu banyak pertanyaan dalam waktu singkat. Coba lagi sebentar lagi.",
  assistant_not_configured: "Asisten AI belum dikonfigurasi di server ini.",
  llm_unavailable: "Asisten AI sedang tidak dapat dihubungi. Coba lagi beberapa saat lagi.",
  llm_timeout: "Asisten AI terlalu lama merespons. Coba lagi atau persingkat pertanyaanmu.",
  llm_bad_response: "Asisten AI memberi respons yang tidak bisa dibaca. Coba kirim ulang pertanyaanmu.",
  internal: "Terjadi kesalahan pada server. Coba lagi beberapa saat lagi.",
} as const satisfies Record<ChatErrorCode, string>;

export function assistantError(code: ChatErrorCode, status: number, cause?: unknown): AssistantError {
  return new AssistantError(code, status, USER_MESSAGES[code], cause === undefined ? undefined : { cause });
}
