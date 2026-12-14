import { computeEscrowSplit, type EscrowSplit, type PaymentKind } from "@/features/payments/lib/escrow-split";
import { classifyNotification, parseGrossAmount, parseNotification, verifySignature, type PaymentOutcome } from "@/lib/midtrans";

/** What the webhook needs to know about the payment attempt a notification refers to. */
export type PaymentLookup = { kind: PaymentKind; hasTechnician: boolean };

export type ApplyArgs = {
  midtransOrderId: string;
  outcome: PaymentOutcome;
  transactionStatus: string;
  fraudStatus: string | null;
  paymentType: string | null;
  midtransTransactionId: string | null;
  grossAmount: number;
  payload: Record<string, unknown>;
  split: EscrowSplit;
};

/** What apply_midtrans_notification answers. Everything but "amount_mismatch" is a normal, safe-to-ack result. */
export type ApplyResult =
  | "paid"
  | "failed"
  | "pending"
  | "duplicate"
  | "recorded"
  | "ignored"
  | "unknown_order"
  | "amount_mismatch";

export type WebhookDeps = {
  /** Signature Secret Key from the Midtrans dashboard (the server key on accounts that have not moved yet). */
  signatureSecret: string;
  lookupPayment: (midtransOrderId: string) => Promise<PaymentLookup | null>;
  apply: (args: ApplyArgs) => Promise<ApplyResult>;
  /** Called with the cause when processing fails, so the log shows why Midtrans got a 500. */
  onError?: (error: unknown) => void;
};

export type WebhookResponse = { status: 200 | 400 | 401 | 500; body: { ok: boolean; result?: string; error?: string } };

/**
 * One Midtrans HTTP notification, start to finish. Order matters:
 *  1. shape, 2. signature (nothing is looked up or written for an unsigned request), 3. amount, 4. the DB call.
 *
 * Status codes tell Midtrans what to do: 200 means "stop retrying" (also for notifications we do not care
 * about, like dashboard test pings), 5xx means "try again later", 4xx means "this will never work".
 *
 * Idempotency is the database's job: apply_midtrans_notification locks the attempt row and the ledger has a
 * unique key per payment, so a notification that arrives twice, or at the same moment, books the money once.
 */
export async function handleNotification(body: unknown, deps: WebhookDeps): Promise<WebhookResponse> {
  const notification = parseNotification(body);
  if (!notification) return { status: 400, body: { ok: false, error: "invalid_payload" } };

  if (!verifySignature(notification, deps.signatureSecret)) {
    return { status: 401, body: { ok: false, error: "invalid_signature" } };
  }

  const grossAmount = parseGrossAmount(notification.gross_amount);
  if (grossAmount === null) return { status: 400, body: { ok: false, error: "invalid_amount" } };

  try {
    const payment = await deps.lookupPayment(notification.order_id);
    // Not one of our payments (a dashboard test, or another app sharing the account): acknowledge and move on.
    if (!payment) return { status: 200, body: { ok: true, result: "unknown_order" } };

    const outcome = classifyNotification(notification);
    const split =
      outcome === "paid"
        ? computeEscrowSplit(payment.kind, grossAmount, payment.hasTechnician)
        : { platformFee: 0, technicianAmount: 0, partAmount: grossAmount };

    const result = await deps.apply({
      midtransOrderId: notification.order_id,
      outcome,
      transactionStatus: notification.transaction_status,
      fraudStatus: notification.fraud_status ?? null,
      paymentType: notification.payment_type ?? null,
      midtransTransactionId: notification.transaction_id ?? null,
      grossAmount,
      payload: body as Record<string, unknown>,
      split,
    });

    // A signed notification for the wrong amount is not something a retry can fix.
    if (result === "amount_mismatch") return { status: 400, body: { ok: false, error: "amount_mismatch" } };
    return { status: 200, body: { ok: true, result } };
  } catch (error) {
    // Database or split failure: let Midtrans retry.
    deps.onError?.(error);
    return { status: 500, body: { ok: false, error: "processing_failed" } };
  }
}
