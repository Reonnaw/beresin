import { createHash, timingSafeEqual } from "node:crypto";

// Midtrans Snap (https://docs.midtrans.com). Plain fetch against the official REST API, no SDK.
// Nothing here reads the environment: lib/midtrans-config.ts hands in the keys, so these functions stay testable.

export type MidtransConfig = {
  /** Authorizes requests to Snap. */
  serverKey: string;
  /** Verifies the signature_key of notifications. Midtrans moved this off the server key on 28 Oct 2026. */
  signatureSecret: string;
  isProduction: boolean;
  /** Snap payment types to offer. Empty or missing means every method active on the merchant account. */
  enabledPayments?: readonly string[];
};

/** QRIS, bank transfer (virtual account) and e-wallets: the methods the shop advertises. */
export const DEFAULT_ENABLED_PAYMENTS = [
  "other_qris",
  "gopay",
  "shopeepay",
  "bca_va",
  "bni_va",
  "bri_va",
  "permata_va",
  "cimb_va",
] as const;

export function midtransOrigin(isProduction: boolean): string {
  return isProduction ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com";
}

/** The script a page loads to open the Snap popup. */
export function snapScriptUrl(isProduction: boolean): string {
  return `${midtransOrigin(isProduction)}/snap/snap.js`;
}

/**
 * Old-style sandbox keys start with "SB-"; newer keys do not carry a prefix, so only the one mix-up that can be
 * recognised for sure is caught here: a key marked sandbox while MIDTRANS_IS_PRODUCTION=true.
 */
export function keyModeProblem(serverKey: string, isProduction: boolean): string | null {
  if (isProduction && serverKey.startsWith("SB-")) return "MIDTRANS_SERVER_KEY adalah key sandbox, tetapi MIDTRANS_IS_PRODUCTION=true.";
  return null;
}

// Webhook ------------------------------------------------------------------------

/** The fields of an HTTP notification this app reads. Midtrans sends many more. */
export type MidtransNotification = {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_status: string;
  fraud_status?: string;
  payment_type?: string;
  transaction_id?: string;
};

/** SHA512(order_id + status_code + gross_amount + signature secret key), as documented for every notification. */
export function computeSignature(orderId: string, statusCode: string, grossAmount: string, secret: string): string {
  return createHash("sha512").update(`${orderId}${statusCode}${grossAmount}${secret}`).digest("hex");
}

/**
 * Checks the signature over the exact strings Midtrans sent. gross_amount must not be re-formatted first:
 * "100000.00" and "100000" hash differently.
 */
export function verifySignature(
  notification: Pick<MidtransNotification, "order_id" | "status_code" | "gross_amount" | "signature_key">,
  secret: string,
): boolean {
  const expected = Buffer.from(
    computeSignature(notification.order_id, notification.status_code, notification.gross_amount, secret),
    "utf8",
  );
  const given = Buffer.from(notification.signature_key, "utf8");
  // timingSafeEqual throws on different lengths, and a length mismatch is already a failed check.
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Narrows an untrusted JSON body to the fields the webhook needs; null when any is missing or not a string. */
export function parseNotification(body: unknown): MidtransNotification | null {
  if (typeof body !== "object" || body === null) return null;
  const record = body as Record<string, unknown>;
  for (const key of ["order_id", "status_code", "gross_amount", "signature_key", "transaction_status"]) {
    if (typeof record[key] !== "string" || record[key] === "") return null;
  }
  const optional = (key: string) => (typeof record[key] === "string" ? (record[key] as string) : undefined);
  return {
    order_id: record.order_id as string,
    status_code: record.status_code as string,
    gross_amount: record.gross_amount as string,
    signature_key: record.signature_key as string,
    transaction_status: record.transaction_status as string,
    fraud_status: optional("fraud_status"),
    payment_type: optional("payment_type"),
    transaction_id: optional("transaction_id"),
  };
}

/** "200000.00" -> 200000. Rupiah has no cents here, so anything that is not a whole amount is rejected. */
export function parseGrossAmount(value: string): number | null {
  const match = /^(\d{1,12})(?:\.0{1,2})?$/.exec(value.trim());
  if (!match) return null;
  const amount = Number(match[1]);
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

/**
 * What a notification means for the order:
 *  - paid: money is confirmed (settlement, or a card capture that passed fraud screening)
 *  - pending: not decided yet (bank transfer waiting, card authorised, capture under fraud challenge)
 *  - failed: it will never be paid (deny, cancel, expire, failure)
 *  - ignored: refunds and chargebacks made on Midtrans' side, and anything unknown
 */
export type PaymentOutcome = "paid" | "pending" | "failed" | "ignored";

export function classifyNotification(
  notification: Pick<MidtransNotification, "transaction_status" | "fraud_status" | "status_code">,
): PaymentOutcome {
  const { transaction_status: status, fraud_status: fraud, status_code: code } = notification;
  switch (status) {
    case "settlement":
      // Settlement is final, but a fraud flag on it still blocks release.
      if (fraud === "deny") return "failed";
      return fraud === "challenge" || code !== "200" ? "pending" : "paid";
    case "capture":
      // A card capture is only money once fraud screening says "accept".
      if (fraud === "deny") return "failed";
      return fraud === "accept" && code === "200" ? "paid" : "pending";
    case "pending":
    case "authorize":
      return "pending";
    case "deny":
    case "cancel":
    case "expire":
    case "failure":
      return "failed";
    default:
      return "ignored";
  }
}

// Snap token -----------------------------------------------------------------------

export type SnapItem = { id: string; name: string; price: number; quantity: number };

export type SnapInput = {
  orderId: string;
  grossAmount: number;
  items: readonly SnapItem[];
  customer?: { name?: string | null; email?: string | null; phone?: string | null };
  finishUrl: string;
  expiryMinutes: number;
  enabledPayments?: readonly string[];
};

const MAX_ITEM_FIELD = 50;

function clip(text: string): string {
  return text.length > MAX_ITEM_FIELD ? `${text.slice(0, MAX_ITEM_FIELD - 1)}…` : text;
}

/**
 * Midtrans rejects a request whose items do not add up to gross_amount, so a mismatch falls back to one
 * line for the whole amount instead of failing the payment.
 */
export function buildSnapBody(input: SnapInput) {
  const itemsTotal = input.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemsAdd =
    input.items.length > 0 &&
    itemsTotal === input.grossAmount &&
    input.items.every((item) => Number.isInteger(item.price) && item.price >= 0 && Number.isInteger(item.quantity) && item.quantity > 0);
  const items = itemsAdd
    ? input.items.map((item) => ({ id: clip(item.id), name: clip(item.name), price: item.price, quantity: item.quantity }))
    : [{ id: clip(input.orderId), name: "Pembayaran Beresin", price: input.grossAmount, quantity: 1 }];

  const customer = input.customer ?? {};
  const phone = customer.phone?.replace(/[^\d+]/g, "");
  return {
    transaction_details: { order_id: input.orderId, gross_amount: input.grossAmount },
    item_details: items,
    customer_details: {
      ...(customer.name ? { first_name: customer.name.slice(0, 100) } : {}),
      ...(customer.email ? { email: customer.email } : {}),
      // Snap validates the phone format and rejects the whole request over a bad one.
      ...(phone && phone.length >= 6 && phone.length <= 19 ? { phone } : {}),
    },
    ...(input.enabledPayments && input.enabledPayments.length > 0 ? { enabled_payments: [...input.enabledPayments] } : {}),
    expiry: { unit: "minutes", duration: input.expiryMinutes },
    callbacks: { finish: input.finishUrl },
  };
}

export class MidtransError extends Error {
  readonly status: number;
  readonly messages: readonly string[];

  constructor(status: number, messages: readonly string[]) {
    super(`Midtrans menolak permintaan (${status}): ${messages.join("; ") || "tanpa pesan"}`);
    this.name = "MidtransError";
    this.status = status;
    this.messages = messages;
  }

  /** Snap refuses to open a second session for one order_id. It means a parallel request got there first. */
  get isDuplicateOrderId(): boolean {
    return this.messages.some((message) => /already been utilized|sudah digunakan/i.test(message));
  }
}

export type SnapTransaction = { token: string; redirectUrl: string };

/** Asks Snap for a payment token. The server key stays in the Authorization header and never in an error message. */
export async function createSnapTransaction(
  config: MidtransConfig,
  body: ReturnType<typeof buildSnapBody>,
  fetchImpl: typeof fetch = fetch,
): Promise<SnapTransaction> {
  const response = await fetchImpl(`${midtransOrigin(config.isProduction)}/snap/v1/transactions`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Basic ${Buffer.from(`${config.serverKey}:`).toString("base64")}`,
    },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  const payload: unknown = await response.json().catch(() => null);
  const record = (typeof payload === "object" && payload !== null ? payload : {}) as Record<string, unknown>;
  if (!response.ok) {
    const messages = Array.isArray(record.error_messages) ? record.error_messages.filter((m) => typeof m === "string") : [];
    throw new MidtransError(response.status, messages);
  }
  if (typeof record.token !== "string" || typeof record.redirect_url !== "string") {
    throw new MidtransError(response.status, ["Balasan Midtrans tidak berisi token."]);
  }
  return { token: record.token, redirectUrl: record.redirect_url };
}
