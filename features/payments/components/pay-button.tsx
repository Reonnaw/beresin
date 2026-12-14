"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { type StartPaymentResult, startPayment } from "@/features/payments/actions";
import type { PaymentKind } from "@/features/payments/lib/escrow-split";

type SnapCallbacks = {
  onSuccess?: () => void;
  onPending?: () => void;
  onError?: () => void;
  onClose?: () => void;
};

declare global {
  interface Window {
    snap?: { pay: (token: string, callbacks: SnapCallbacks) => void };
  }
}

// Literal access, so Next.js can inline the public key into the bundle.
const CLIENT_KEY = process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY;

/** How long we keep asking the server whether the webhook has landed, and how often. */
const POLL_EVERY_MS = 3000;
const POLL_TIMES = 10;

function loadSnapScript(url: string, clientKey: string): Promise<void> {
  if (window.snap) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = url;
    script.async = true;
    script.dataset.clientKey = clientKey;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error("snap.js gagal dimuat"));
    };
    document.head.append(script);
  });
}

type PayButtonProps = {
  kind: PaymentKind;
  targetId: string;
  label?: string;
};

/**
 * Opens the Midtrans Snap popup. The result is only a hint for this screen: the order moves to
 * "dibayar_escrow" when Midtrans' webhook arrives, so after the popup we re-read the page until it does.
 */
export function PayButton({ kind, targetId, label = "Bayar sekarang" }: PayButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);

  // The button disappears when the page re-renders with the new status, which also ends this effect.
  useEffect(() => {
    if (!waiting) return;
    let count = 0;
    const timer = window.setInterval(() => {
      count += 1;
      router.refresh();
      if (count >= POLL_TIMES) {
        window.clearInterval(timer);
        setWaiting(false);
        setNotice("Pembayaran belum terkonfirmasi. Jika sudah membayar, muat ulang halaman ini beberapa saat lagi.");
      }
    }, POLL_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [waiting, router]);

  async function open(result: Extract<StartPaymentResult, { ok: true }>) {
    // Without the public key (or if snap.js is blocked) the hosted payment page does the same job.
    if (!CLIENT_KEY) {
      window.location.assign(result.redirectUrl);
      return;
    }
    try {
      await loadSnapScript(result.snapScriptUrl, CLIENT_KEY);
    } catch {
      window.location.assign(result.redirectUrl);
      return;
    }
    window.snap?.pay(result.token, {
      onSuccess: () => {
        setNotice("Pembayaran diterima. Menunggu konfirmasi dari Midtrans…");
        setWaiting(true);
      },
      onPending: () => {
        setNotice("Menunggu pembayaranmu. Selesaikan transfer atau scan sebelum batas waktu, lalu halaman ini akan diperbarui.");
        setWaiting(true);
      },
      onError: () => setError("Pembayaran gagal. Coba lagi atau pilih metode lain."),
      // Closing the popup is not a failure: the same payment can be reopened with the button.
      onClose: () => setNotice(null),
    });
  }

  function pay() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await startPayment(kind, targetId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      await open(result);
    });
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button onClick={pay} disabled={pending || waiting}>
        {pending ? "Menyiapkan pembayaran…" : waiting ? "Menunggu konfirmasi…" : label}
      </Button>
      <p className="text-sm text-danger empty:hidden" aria-live="polite">
        {error}
      </p>
      <p className="max-w-xs text-sm text-muted empty:hidden" role="status">
        {notice}
      </p>
    </div>
  );
}
