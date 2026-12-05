# Level Up release notes

- Shared XP ledger and Level Up dashboard are available in Learning Life and LifeLog.
- Level names, progress bars, activity statistics, XP history, and badge-only rewards are included.
- Existing themes are not replaced. The Level Up panels use the current app's theme colors.
- XP changes are idempotent, queued offline per signed-in account, and shared between both apps through the same Supabase project.
- Completing every active shared task and habit in the same local calendar day awards a +25 XP bonus. Undoing a completion reverses the bonus if the full set is no longer complete that day.
- Undoing a shared task/habit completion, deleting the last LifeLog activity record for a credited category/day, deleting a completed LifeLog work session, or deleting a credited Learning Life item reverses its XP while retaining the event history. Re-completion can reactivate the same event rather than create a duplicate.
- Daily LifeLog activity credit is limited to one award per category per local calendar day. Editing a record does not award XP again; changing/removing the last credited category/day record reverses the old event.
- The Learning Life savings target is stored in the existing account-synced app-data channel and is shared across devices. The savings milestone is one-time per account, even if the target amount is later changed.
- Existing historical records are not awarded retroactively. XP starts when the feature is deployed and users create new eligible activity.
- No money, salary, wallet, transaction, or work-time records are changed by Level Up.

## Supabase setup

Run `LEVEL-UP-SUPABASE-SETUP.sql` once in the existing app Supabase project. It is additive and creates the XP table/RPCs. The same project must be used by both apps. If an earlier version of this Level Up migration was already run, this updated migration adds the reversal fields and RPC without deleting existing ledger rows.

The admin chat continues to use the existing `CHAT-WITH-ADMIN-SUPABASE-SETUP.sql` and protected admin allowlist. Do not rerun the old SQL if it was already completed. Confirm that the intended admin account is already assigned through the protected admin SQL.
