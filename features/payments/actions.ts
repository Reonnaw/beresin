"use server";

import { getCurrentUser } from "@/features/auth/services/auth-service";
import type { PaymentKind } from "@/features/payments/lib/escrow-split";
import { buildSnapBody, createSnapTransaction, MidtransError, snapScriptUrl, type SnapItem } from "@/lib/midtrans";
import { getMidtransConfig } from "@/lib/midtrans-config";
import { requestOrigin } from "@/lib/request-origin";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/uuid";

export type StartPaymentResult =
  | { ok: true; token: string; redirectUrl: string; snapScriptUrl: string }
  | { ok: false; error: string };

/** Snap shows a payment page for this long; the order keeps its reserved stock until then. */
const EXPIRY_MINUTES = { order: 60, booking: 24 * 60 } as const;

type AttemptRow = {
  payment_id: string;
  midtrans_order_id: string;
  gross_amount: number;
  snap_token: string | null;
  snap_redirect_url: string | null;
};

function readAttempt(value: unknown): AttemptRow | null {
  if (typeof value !== "object" || value === null) return null;
  const row = value as Record<string, unknown>;
  if (typeof row.payment_id !== "string" || typeof row.midtrans_order_id !== "string" || typeof row.gross_amount !== "number") {
    return null;
  }
  return {
    payment_id: row.payment_id,
    midtrans_order_id: row.midtrans_order_id,
    gross_amount: row.gross_amount,
    snap_token: typeof row.snap_token === "string" ? row.snap_token : null,
    snap_redirect_url: typeof row.snap_redirect_url === "string" ? row.snap_redirect_url : null,
  };
}

/** What the payer is buying, as lines for the Snap page. The amount itself already came from the database. */
async function loadItems(
  supabase: Awaited<ReturnType<typeof createClient>>,
  kind: PaymentKind,
  targetId: string,
): Promise<{ items: SnapItem[]; finishPath: string }> {
  if (kind === "order") {
    const { data } = await supabase
      .from("orders")
      .select("order_items(quantity, unit_price, spare_parts(sku, name))")
      .eq("id", targetId)
      .maybeSingle();
    const items = (data?.order_items ?? []).map((item) => ({
      id: item.spare_parts.sku,
      name: item.spare_parts.name,
      price: item.unit_price,
      quantity: item.quantity,
    }));
    return { items, finishPath: `/account/orders/${targetId}?payment=finish` };
  }
  // A ticket has one price (the quote), so Snap shows a single line.
  return {
    items: [{ id: targetId.slice(0, 8).toUpperCase(), name: "Servis laptop Beresin", price: 0, quantity: 1 }],
    finishPath: `/service/track?booking=${targetId}&payment=finish`,
  };
}

/**
 * Starts (or resumes) paying an order or a service ticket and returns what the browser needs to open Snap.
 * The amount is read from the database inside create_payment_transaction, never from this request, and a
 * second call while a payment is open returns the same Snap token.
 */
export async function startPayment(kind: PaymentKind, targetId: string): Promise<StartPaymentResult> {
  if ((kind !== "order" && kind !== "booking") || !isUuid(targetId)) {
    return { ok: false, error: "Data pembayaran tidak valid." };
  }
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sesi berakhir. Silakan masuk lagi." };

  let config;
  try {
    config = getMidtransConfig();
  } catch (error) {
    console.error("Midtrans belum dikonfigurasi:", error);
    return { ok: false, error: "Pembayaran online belum tersedia. Hubungi kami." };
  }
  const scriptUrl = snapScriptUrl(config.isProduction);

  const supabase = await createClient();
  const { data: created, error: createError } = await supabase.rpc("create_payment_transaction", {
    p_kind: kind,
    p_target: targetId,
  });
  if (createError) {
    // P0001 / 28000 carry messages the database wrote for the customer.
    const known = createError.code === "P0001" || createError.code === "28000";
    return { ok: false, error: known ? createError.message : "Pembayaran gagal dimulai. Coba beberapa saat lagi." };
  }
  const attempt = readAttempt(created);
  if (!attempt) return { ok: false, error: "Pembayaran gagal dimulai. Coba beberapa saat lagi." };

  if (attempt.snap_token && attempt.snap_redirect_url) {
    return { ok: true, token: attempt.snap_token, redirectUrl: attempt.snap_redirect_url, snapScriptUrl: scriptUrl };
  }

  const origin = await requestOrigin();
  if (!origin) return { ok: false, error: "Pembayaran gagal dimulai. Muat ulang halaman lalu coba lagi." };

  const { items, finishPath } = await loadItems(supabase, kind, targetId);
  // A ticket's single line carries the full amount; an order's lines must add up to it (buildSnapBody checks).
  const lines = kind === "booking" ? items.map((item) => ({ ...item, price: attempt.gross_amount })) : items;

  const body = buildSnapBody({
    orderId: attempt.midtrans_order_id,
    grossAmount: attempt.gross_amount,
    items: lines,
    customer: { name: user.full_name, email: user.email, phone: user.phone },
    finishUrl: `${origin}${finishPath}`,
    expiryMinutes: EXPIRY_MINUTES[kind],
    enabledPayments: config.enabledPayments,
  });

  try {
    const snap = await createSnapTransaction(config, body);
    const { error: attachError } = await supabase.rpc("attach_snap_token", {
      p_payment: attempt.payment_id,
      p_token: snap.token,
      p_redirect_url: snap.redirectUrl,
      p_expires_at: new Date(Date.now() + EXPIRY_MINUTES[kind] * 60_000).toISOString(),
    });
    if (attachError) {
      // Another click attached its token first: use that one, so both tabs open the same payment.
      const { data: again } = await supabase.rpc("create_payment_transaction", { p_kind: kind, p_target: targetId });
      const winner = readAttempt(again);
      if (winner?.snap_token && winner.snap_redirect_url) {
        return { ok: true, token: winner.snap_token, redirectUrl: winner.snap_redirect_url, snapScriptUrl: scriptUrl };
      }
      return { ok: false, error: "Pembayaran gagal dimulai. Coba beberapa saat lagi." };
    }
    return { ok: true, token: snap.token, redirectUrl: snap.redirectUrl, snapScriptUrl: scriptUrl };
  } catch (error) {
    console.error("Snap token gagal dibuat:", error);
    // A duplicate order_id means a parallel request is still setting this attempt up, so leave it alone.
    if (error instanceof MidtransError && error.isDuplicateOrderId) {
      return { ok: false, error: "Pembayaran sedang disiapkan. Coba lagi sebentar." };
    }
    // Nothing can be paid on this attempt, so free the slot and let the customer try again.
    await supabase.rpc("fail_payment_attempt", { p_payment: attempt.payment_id });
    return { ok: false, error: "Midtrans tidak merespons. Coba beberapa saat lagi." };
  }
}
