export type AuthField = "fullName" | "email" | "password";
export type FieldErrors = Partial<Record<AuthField, string>>;

export const MIN_PASSWORD_LENGTH = 8;
// Supabase hashes with bcrypt, which only reads the first 72 characters.
export const MAX_PASSWORD_LENGTH = 72;
const MAX_NAME_LENGTH = 100;
const MAX_EMAIL_LENGTH = 254;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function checkEmail(email: string): string | undefined {
  if (!email) return "Email wajib diisi.";
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) return "Format email tidak valid.";
  return undefined;
}

function checkNewPassword(password: string): string | undefined {
  if (!password) return "Kata sandi wajib diisi.";
  if (password.length < MIN_PASSWORD_LENGTH) return `Kata sandi minimal ${MIN_PASSWORD_LENGTH} karakter.`;
  if (password.length > MAX_PASSWORD_LENGTH) return `Kata sandi maksimal ${MAX_PASSWORD_LENGTH} karakter.`;
  return undefined;
}

function compact(errors: FieldErrors): FieldErrors {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as FieldErrors;
}

/** Login only checks presence: older accounts may predate the current password rules. */
export function validateLogin(input: { email: string; password: string }): FieldErrors {
  return compact({
    email: checkEmail(input.email),
    password: input.password ? undefined : "Kata sandi wajib diisi.",
  });
}

export function validateRegister(input: { fullName: string; email: string; password: string }): FieldErrors {
  let fullName: string | undefined;
  if (!input.fullName) fullName = "Nama lengkap wajib diisi.";
  else if (input.fullName.length > MAX_NAME_LENGTH) fullName = `Nama maksimal ${MAX_NAME_LENGTH} karakter.`;

  return compact({ fullName, email: checkEmail(input.email), password: checkNewPassword(input.password) });
}

export const validateResetRequest = (email: string): FieldErrors => compact({ email: checkEmail(email) });

export const validateNewPassword = (password: string): FieldErrors => compact({ password: checkNewPassword(password) });
