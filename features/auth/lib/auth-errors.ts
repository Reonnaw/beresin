/** The slice of Supabase's AuthError that we map. Messages from Supabase are English and can leak details. */
export type AuthErrorLike = { code?: string; status?: number };

const RATE_LIMITED = "Terlalu banyak percobaan. Tunggu beberapa saat, lalu coba lagi.";
const WEAK_PASSWORD = "Kata sandi terlalu mudah ditebak. Gunakan kombinasi yang lebih panjang atau unik.";
const UNAVAILABLE = "Layanan akun sedang tidak dapat dihubungi. Coba lagi sebentar lagi.";

// status 0 is how supabase-js reports a failed network request.
function isUnavailable({ status }: AuthErrorLike) {
  return status === 0 || (status !== undefined && status >= 500);
}

export function signInErrorMessage(error: AuthErrorLike): string {
  switch (error.code) {
    case "invalid_credentials":
      return "Email atau kata sandi salah.";
    case "email_not_confirmed":
      return "Email belum dikonfirmasi. Buka link konfirmasi yang kami kirim ke email kamu.";
    case "over_request_rate_limit":
      return RATE_LIMITED;
    default:
      return isUnavailable(error) ? UNAVAILABLE : "Tidak dapat masuk. Periksa email dan kata sandi kamu.";
  }
}

export function signUpErrorMessage(error: AuthErrorLike): string {
  switch (error.code) {
    case "user_already_exists":
    case "email_exists":
      return "Email ini sudah terdaftar. Silakan masuk.";
    case "weak_password":
      return WEAK_PASSWORD;
    case "email_address_invalid":
      return "Alamat email ini tidak dapat digunakan.";
    case "signup_disabled":
      return "Pendaftaran akun baru sedang ditutup.";
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return RATE_LIMITED;
    default:
      return isUnavailable(error) ? UNAVAILABLE : "Pendaftaran gagal. Periksa data kamu, lalu coba lagi.";
  }
}

export function updatePasswordErrorMessage(error: AuthErrorLike): string {
  switch (error.code) {
    case "same_password":
      return "Kata sandi baru harus berbeda dari yang lama.";
    case "weak_password":
      return WEAK_PASSWORD;
    case "over_request_rate_limit":
      return RATE_LIMITED;
    default:
      return isUnavailable(error) ? UNAVAILABLE : "Kata sandi gagal disimpan. Minta link baru, lalu coba lagi.";
  }
}

/**
 * Only for an outage. Every other failure, such as a second request within a minute, happens just for
 * registered addresses, so showing it would tell a stranger who has an account.
 */
export function resetRequestErrorMessage(error: AuthErrorLike): string | null {
  return isUnavailable(error) ? UNAVAILABLE : null;
}
