import "server-only";

import { DEFAULT_ENABLED_PAYMENTS, keyModeProblem, type MidtransConfig } from "@/lib/midtrans";

/** Reads the Midtrans settings. Throws a readable error so a missing key is obvious in the logs. */
export function getMidtransConfig(): MidtransConfig {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) {
    throw new Error("Missing environment variable MIDTRANS_SERVER_KEY. See .env.example.");
  }
  // Since 28 Oct 2026 Midtrans signs notifications with the Signature Secret Key. Accounts that have not
  // moved yet still sign with the server key, so that is the fallback when the variable is unset.
  const signatureSecret = process.env.MIDTRANS_SIGNATURE_SECRET_KEY?.trim() || serverKey;
  const isProduction = process.env.MIDTRANS_IS_PRODUCTION?.trim().toLowerCase() === "true";
  const problem = keyModeProblem(serverKey, isProduction);
  if (problem) throw new Error(problem);

  // An explicit empty value means "every method active on the account"; unset means the default list.
  const override = process.env.MIDTRANS_ENABLED_PAYMENTS;
  const enabledPayments =
    override === undefined
      ? [...DEFAULT_ENABLED_PAYMENTS]
      : override
          .split(",")
          .map((method) => method.trim())
          .filter(Boolean);

  return { serverKey, signatureSecret, isProduction, enabledPayments };
}
