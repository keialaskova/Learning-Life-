# Phase 1 data-safety update — December 8, 2026

This update tightens shared task reset behavior without changing either app's visual design.

## Included changes
- Shared task definitions now carry the Learning Life reset marker.
- Shared task completions now carry the LifeLog (or source-app) reset marker.
- The reset RPC clears shared task definitions when resetting Learning Life or both apps.
- A LifeLog-only reset clears LifeLog completion events while retaining Learning Life task definitions.
- Pending offline LifeLog completion events are cleared locally when a LifeLog reset is applied.
- Old offline clients that try to write task rows with a stale reset marker are rejected by Supabase triggers.
- The LifeLog daily completion bonus now treats regular tasks as complete after their first completion, while habits must be completed on the current local date; a bonus is only awarded when there is at least one related completion today, preventing already-finished one-time tasks from generating XP on later inactive days.
- Date-only fields used by the dashboard, Health, Debt Tracker, money-entry defaults, and memory/export dates now use the device local calendar date instead of UTC date slicing. UTC timestamps remain UTC instants.
- Incoming same-account app-data updates now preserve locally held central-ledger state (money tombstones, wallet state, and LifeLog work sessions) until their dedicated table sync reconciles it. First sign-in remains cloud-download-only so another account's local cache is not carried into the selected account.
- Service-worker app-shell entries now point at the updated reset-safe and shared-task scripts so offline loads do not intentionally precache stale versions of those modules.

## Required Supabase update
Use the full SQL sequence documented in `README-CLOUD-SYNC.md`: verify/install `SUPABASE-SHARED-MONEY.sql`, then run `COORDINATED-SYNC-SETUP.sql`, `SHARED-TASKS-SUPABASE-SETUP.sql`, and finally `RESET-DATA-SUPABASE-SETUP.sql`. The app ZIPs do not apply migrations automatically. Test in a non-production Supabase project first. Do not use a service-role key in the apps.

## Validation boundary
This package can be checked locally for JavaScript syntax, source references, and ZIP integrity. No live Supabase project is connected here, so SQL execution, RLS, Realtime, account switching, and multi-device stale-client behavior still require testing against a non-important test account before deploying to production.

## Preservation
The original December 6 source ZIPs are unchanged. The app appearance and existing feature pages were not redesigned. No live user data was read, migrated, reset, or modified as part of this local source update.


### Offline task availability refinement
- Added account-scoped local caches for shared task definitions and recent completion history in both apps.
- Signed-in users can still view their last saved task list while offline; a visible note distinguishes cached data from a fresh cloud sync.
- Cache entries are keyed by Supabase user ID, and reset handling clears or trims the cache according to reset scope.
- This does not add offline task creation or replace the authoritative Supabase records.


## Legacy task and habit preservation
- Learning Life now offers an explicit, user-confirmed import for older local task and habit lists into the shared task directory.
- A local backup of both original JSON lists is written before any import request is sent.
- Imported records use stable source identifiers and a unique database index, so repeat imports skip matching records rather than duplicate them.
- The original local lists remain in place. Legacy task completion flags and habit check-in dates are retained as metadata; no historical completion time is fabricated.
- LifeLog labels retained legacy habit check-ins as date-only history.
- Apply the updated `SHARED-TASKS-SUPABASE-SETUP.sql` before using this import control. The import is optional and requires a user confirmation on the device containing the legacy lists.

## Work-session sync resilience
- Work-session publishing now validates local Time In, Time Out, and updated timestamps before preparing a database batch.
- A malformed legacy session is skipped and left untouched on the device for review; it no longer causes valid sessions in the same batch to fail.
- Valid work sessions continue to sync, and the account status reports when older records need review.
- Added a focused test confirming a valid session uploads even when another local session has an invalid date.

## Learning Life shared task views
- The Learning Life Home task summary, Tasks manager, Habits manager, and task/habit report calculations now read the same shared task and completion records when signed in.
- The previous local task and habit lists remain available as a non-destructive legacy source for the optional import; signed-out legacy fallback is retained.
- This is a functional integration update only; the existing visual design and page layout are not redesigned.



## Money transaction maintenance
- Learning Life and LifeLog now provide edit/delete controls for standalone transactions created in that app. Edits retain the original transaction ID; deletes create sync tombstones so other devices can receive the deletion.
- Synced copies are read-only in the receiving app and direct users to edit the original entry in its source app. This avoids competing writers for one shared transaction.
- Payments linked to LifeLog activity records remain editable through their activity record. Learning Life debt-linked payments remain managed by Debt Tracker so repayment totals stay consistent.
- Learning Life transfer edits validate the source-wallet balance while crediting back the old transfer amount during validation, then recalculate balances from the updated ledger.
- Historical transactions that use an archived wallet retain that wallet selection in the edit form without making archived wallets available for new transactions.

## Additional account-switch safeguard
- Learning Life clears the Home task summary immediately when the signed-in account changes, before loading the next account's cache or cloud data. This prevents the previous account's task counts from remaining visible during the transition.


## Reset scope and local-date refinements
- Learning Life task caches and legacy import backups are preserved when only LifeLog is reset. They are cleared only for a Learning Life reset or a full reset.
- A LifeLog-only reset keeps the Learning Life-owned task definitions available offline but clears cached completion history and the pending offline completion queue. A full reset clears the LifeLog task cache as the definitions are also removed from Supabase.
- Shared money sync now uses the device's local calendar date if a transaction is missing its date, avoiding UTC/local-day mismatches near midnight. Existing transaction dates are not changed.


## Items intentionally left unchanged for data-safety reasons
- Learning Life Health logs and LifeLog daily activity records still use separate data structures. They have not been auto-merged because the same meal, sleep, or water entry could otherwise appear twice. A future integration needs explicit category mapping and duplicate-resolution rules.
- LifeLog Memories/media remain device-local in this phase; the app-data sync deliberately excludes the memories payload and the media store is not yet backed by a shared Storage workflow. Do not assume Memories are available on a second device.
- The shared wallet directory syncs wallet definitions. Older LifeLog `walletOpening` values are preserved locally and have not been promoted into a shared opening-balance model because Learning Life does not currently expose a matching source field. Reconcile this explicitly before treating historical opening balances as identical across both apps.
- The shared money table stores the transaction calendar date, not an independent time-of-day field. Existing app transaction dates are preserved, but cross-app sync should not be treated as a timestamp-precision ledger.
