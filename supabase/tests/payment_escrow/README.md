# Payment and escrow SQL scenarios

Run only against a **disposable** Postgres database, never your Supabase project: they insert fixture users
and `stubs.sql` creates stand-ins for `auth` and `storage`.

1. Apply `stubs.sql`, then every migration in `supabase/migrations/` in order, in a scratch database.
2. Run `scenario.sql`, `scenario_orders.sql`, `scenario_more.sql` and `scenario_cancel.sql` in that order
   in one `psql` session (`scenario.sql` defines the helpers and fixtures the others use).

Each check prints `ok ...`; any failure raises an exception and stops. They cover amount-from-database,
idempotent webhook replays, out-of-order notifications, release/refund rules, the cancel guard, payouts
and storage RLS.
