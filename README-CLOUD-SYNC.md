# Working Life + LifeLog account sync and Reset data

## Upload
1. Use the complete **Phase 1 coordinated sync SQL order** below in the shared Supabase project before deploying either app. Do not run only one or two scripts from that sequence. This database setup does not reset or delete any data by itself.
2. Extract this ZIP.
3. Upload all extracted files into the root of the existing GitHub Pages repository for this app.
4. Replace matching files. Keep the repository's existing `assets` folder unchanged.
5. Repeat with the other app's ZIP in its own repository.

## Account switching
- Creating an account while another account is signed in first signs out only the current browser session.
- Signing in to a different account clears the previous account's app data from this device before the new account's cloud data is loaded.
- Both apps use a shared same-origin account-owner marker so each app detects account changes.
- Guest records are not uploaded during account switching.

## Reset data
- Reset LifeLog data clears LifeLog records and LifeLog-origin money transactions from the signed-in account.
- Reset Working Life data clears Working Life records and Working Life-origin money transactions.
- Reset both apps' data clears both apps' records and all shared money transactions.
- Each reset verifies the account password, requires typing `RESET`, and asks Supabase to revoke other sessions while retaining the current device. Other devices apply the cloud marker, clear reset data, and sign out locally when they reconnect.
- Reset markers are written and data deletion runs in one database transaction. Offline devices check the marker before syncing on reconnect. New clients attach the marker ID to uploads; the database rejects uploads from old app versions that haven't applied the reset.
- App preferences such as theme, text size, display name, and LifeLog categories/PIN are kept. Transaction/history records, reminders, notes, tasks, savings, debts, and other app records are cleared according to the chosen scope. LifeLog photo/video blobs in local IndexedDB are deleted when the reset is applied on that device.
- Offline devices cannot be remotely wiped while disconnected. When they reconnect, the updated app checks the marker, clears the selected data, and signs out that device so a fresh sign-in is required. Supabase access tokens already issued may remain valid until they expire; the updated app enforces local sign-out when it sees the marker, and the database reset-marker guard prevents older app versions from restoring previous data. All devices must be running the updated app to perform the automatic local clearing and sign-out.

## Verification status
The ZIP structure, JavaScript syntax, inline app scripts, versioned script references, reset RPC SQL, and reset marker checks are verified. A live Supabase reset and cross-device test still needs to be performed after deployment. Test with a non-important account before relying on it for important records.

## Phase 1 coordinated sync SQL order
Before deploying the Phase 1 update, use the same Supabase project for both apps and verify the shared-money setup is already installed. If it is not, run `SUPABASE-SHARED-MONEY.sql` first. Then run these scripts in order:

1. `COORDINATED-SYNC-SETUP.sql` — shared wallet directory and work-session table.
2. `SHARED-TASKS-SUPABASE-SETUP.sql` — shared task/habit definitions, completion history, and safe legacy-import columns.
3. `RESET-DATA-SUPABASE-SETUP.sql` — reset markers and stale-write protection for app data, money, tasks, completions, and work sessions.

These scripts are designed to be rerun for their listed objects, but run them first in a non-production/test Supabase project and review any SQL errors before deploying the app ZIPs. The application ZIPs do not execute database migrations automatically.

The older Learning Life Tasks/Habits import is optional and runs only after signing in, from the device that holds those older local lists. It prompts before importing, saves a local backup first, and leaves the original lists intact.

## Known data-sync boundaries
- Learning Life Health logs and LifeLog daily records remain separate; no automatic merge is performed to avoid duplicate activities.
- LifeLog Memories and media remain device-local until a shared Storage workflow is added and tested.
- The shared wallet directory synchronizes wallet definitions only. Legacy LifeLog opening-balance values are retained locally and are not yet a shared opening-balance source.
- Shared money transactions store a calendar date, not a separate time-of-day value.
