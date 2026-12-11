export type ProfileInput = { full_name: string; phone: string | null };

// Digits with optional +, spaces and dashes: covers 0812-3456-7890 and +62 812 3456 7890.
const PHONE = /^\+?\d[\d -]{7,18}$/;

export function parseProfile(name: unknown, phone: unknown): ProfileInput | { error: string } {
  const full_name = typeof name === "string" ? name.trim() : "";
  if (!full_name) return { error: "Nama lengkap wajib diisi." };
  if (full_name.length > 100) return { error: "Nama maksimal 100 karakter." };

  const number = typeof phone === "string" ? phone.trim() : "";
  if (number && !PHONE.test(number)) return { error: "Nomor telepon tidak valid. Contoh: 0812-3456-7890." };
  return { full_name, phone: number || null };
}
