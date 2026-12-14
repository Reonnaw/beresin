import { NextResponse, type NextRequest } from "next/server";

import { type ApplyResult, handleNotification } from "@/features/payments/lib/webhook";
import { getMidtransConfig } from "@/lib/midtrans-config";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_BODY_BYTES = 64 * 1024;

/**
 * Midtrans HTTP notification endpoint. Set it as "Payment Notification URL" in the Midtrans dashboard
 * (Settings > Configuration). It is called by Midtrans, not by a browser, so there is no session here: the
 * signature is the authentication, and the database is reached with the service role.
 */
export async function POST(request: NextRequest) {
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, error: "payload_too_large" }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  let signatureSecret: string;
  let supabase: ReturnType<typeof createAdminClient>;
  try {
    signatureSecret = getMidtransConfig().signatureSecret;
    supabase = createAdminClient();
  } catch (error) {
    // Misconfiguration is ours to fix; a 500 makes Midtrans retry once the keys are in place.
    console.error("Webhook Midtrans belum dikonfigurasi:", error);
    return NextResponse.json({ ok: false, error: "not_configured" }, { status: 500 });
  }

  const response = await handleNotification(body, {
    signatureSecret,
    onError: (error) => console.error("Webhook Midtrans gagal diproses:", error),
    lookupPayment: async (midtransOrderId) => {
      const { data, error } = await supabase
        .from("payment_transactions")
        .select("order_id, booking_id, technician_id")
        .eq("midtrans_order_id", midtransOrderId)
        .maybeSingle();
      if (error) throw new Error(`Gagal membaca transaksi: ${error.message}`);
      if (!data) return null;
      return { kind: data.order_id ? "order" : "booking", hasTechnician: data.technician_id !== null };
    },
    apply: async (args) => {
      const { data, error } = await supabase.rpc("apply_midtrans_notification", {
        p_midtrans_order_id: args.midtransOrderId,
        p_outcome: args.outcome,
        p_transaction_status: args.transactionStatus,
        p_fraud_status: args.fraudStatus ?? undefined,
        p_payment_type: args.paymentType ?? undefined,
        p_midtrans_transaction_id: args.midtransTransactionId ?? undefined,
        p_gross_amount: args.grossAmount,
        // The raw payload is kept for audit. It holds a signature hash, never the server key itself.
        p_payload: args.payload as never,
        p_platform_fee: args.split.platformFee,
        p_technician_amount: args.split.technicianAmount,
        p_part_amount: args.split.partAmount,
      });
      if (error) throw new Error(`apply_midtrans_notification: ${error.message}`);
      return data as ApplyResult;
    },
  });

  return NextResponse.json(response.body, { status: response.status });
}
