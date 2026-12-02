# Working Life + LifeLog account sync and Reset data

## Upload
1. Run `RESET-DATA-SUPABASE-SETUP.sql` in Supabase SQL Editor once for this Supabase project, before deploying either app. This is a database setup only; it does not delete any records by itself. It adds reset-generation columns, a password-protected reset RPC, and database guards that reject stale uploads after a reset.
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
