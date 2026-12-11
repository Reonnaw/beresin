import assert from "node:assert/strict";
import { test } from "node:test";

import { resetRequestErrorMessage, signInErrorMessage, signUpErrorMessage } from "./auth-errors.ts";
import { validateLogin, validateRegister, validateNewPassword, validateResetRequest } from "./validation.ts";

test("login requires an email in a valid format and a password", () => {
  assert.deepEqual(validateLogin({ email: "a@b.co", password: "x" }), {});
  assert.deepEqual(Object.keys(validateLogin({ email: "", password: "" })).sort(), ["email", "password"]);
  assert.equal(validateLogin({ email: "bukan-email", password: "x" }).email, "Format email tidak valid.");
  assert.equal(validateLogin({ email: "a b@c.co", password: "x" }).email, "Format email tidak valid.");
});

test("login does not apply the registration password length", () => {
  assert.deepEqual(validateLogin({ email: "a@b.co", password: "pendek" }), {});
});

test("register accepts valid input", () => {
  assert.deepEqual(validateRegister({ fullName: "Budi", email: "budi@mail.id", password: "12345678" }), {});
});

test("register reports every invalid field at once", () => {
  const errors = validateRegister({ fullName: "", email: "x", password: "123" });
  assert.deepEqual(Object.keys(errors).sort(), ["email", "fullName", "password"]);
  assert.equal(errors.password, "Kata sandi minimal 8 karakter.");
});

test("register enforces upper bounds", () => {
  const ok = { fullName: "Budi", email: "budi@mail.id" };
  assert.match(validateRegister({ ...ok, password: "a".repeat(73) }).password ?? "", /maksimal 72/);
  assert.deepEqual(validateRegister({ ...ok, password: "a".repeat(72) }), {});
  assert.match(validateRegister({ ...ok, fullName: "n".repeat(101), password: "12345678" }).fullName ?? "", /maksimal 100/);
});

test("sign-in errors map to Indonesian without leaking the raw message", () => {
  assert.equal(signInErrorMessage({ code: "invalid_credentials" }), "Email atau kata sandi salah.");
  assert.match(signInErrorMessage({ code: "email_not_confirmed" }), /belum dikonfirmasi/);
  assert.match(signInErrorMessage({ code: "over_request_rate_limit" }), /Terlalu banyak/);
  assert.match(signInErrorMessage({ status: 0 }), /tidak dapat dihubungi/);
  assert.match(signInErrorMessage({ status: 503 }), /tidak dapat dihubungi/);
  assert.match(signInErrorMessage({ code: "something_new", status: 400 }), /Tidak dapat masuk/);
});

test("sign-up errors map to Indonesian", () => {
  assert.match(signUpErrorMessage({ code: "user_already_exists" }), /sudah terdaftar/);
  assert.match(signUpErrorMessage({ code: "weak_password" }), /mudah ditebak/);
  assert.match(signUpErrorMessage({ code: "over_email_send_rate_limit" }), /Terlalu banyak/);
  assert.match(signUpErrorMessage({ code: "signup_disabled" }), /ditutup/);
  assert.match(signUpErrorMessage({ code: "unknown", status: 400 }), /Pendaftaran gagal/);
});

test("a new password follows the same rules as registration", () => {
  assert.match(validateNewPassword("").password ?? "", /wajib/);
  assert.match(validateNewPassword("1234567").password ?? "", /minimal 8/);
  assert.match(validateNewPassword("a".repeat(73)).password ?? "", /maksimal 72/);
  assert.deepEqual(validateNewPassword("12345678"), {});
  assert.match(validateResetRequest("bukan-email").email ?? "", /tidak valid/);
});

test("a reset request only reports an outage, never anything about the address", () => {
  assert.match(resetRequestErrorMessage({ status: 503 }) ?? "", /tidak dapat dihubungi/);
  assert.equal(resetRequestErrorMessage({ code: "over_email_send_rate_limit", status: 429 }), null);
  assert.equal(resetRequestErrorMessage({ code: "user_not_found", status: 404 }), null);
});
