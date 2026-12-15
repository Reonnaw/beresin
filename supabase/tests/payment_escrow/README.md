# Payment and escrow SQL scenarios

Run only against a **disposable** Postgres database, never your Supabase project: they insert fixture users
and `stubs.sql` creates stand-ins for `auth` and `storage`.

1. Apply `stubs.sql`, then every migration in `supabase/migrations/` in order, in a scratch database.
2. Run `scenario.sql`, `scenario_orders.sql`, `scenario_more.sql`, `scenario_cancel.sql`, `scenario_work_proof.sql` and
   `scenario_warranty_claims.sql` in that order in one `psql` session (`scenario.sql` defines the helpers and fixtures the others use).

Each check prints `ok ...`; any failure raises an exception and stops. They cover amount-from-database,
idempotent webhook replays, out-of-order notifications, release/refund rules, the cancel guard, payouts
and storage RLS.

`scenario_work_proof.sql` covers F6: proof upload rules and storage policies, the customer-only confirmation, the
warranty row (30/90 day expiry, SHA-256 hash against a fixed vector that `lib/blockchain/blockchain.test.mjs` asserts
too), escrow released on confirmation, the server-only blockchain functions, and the public (initials-only) lookup.
Since F6 an order or ticket can only be completed through `confirm_work_proof`; the older scenarios use the `t_complete`
helper in `scenario.sql` to reach that state.

`scenario_warranty_claims.sql` covers F7 (needs `20261215000000_warranty_claims.sql`): the public lookup (initials only, no
phone, address or e-mail, no complaint text), who may file and read a claim, the claim evidence storage policies, the
warranty turning `claimed`, notifications to the technician and admins, rejecting, approving into a free repeat ticket
(no quote, no escrow), the repeat ticket finishing or being cancelled, and expired warranties.
