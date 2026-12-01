# Working Life + LifeLog shared cloud sync

This build connects both apps to the existing Supabase Auth project and `public.user_app_data`. Both apps use the same account credentials.

## Upload
1. Extract this ZIP.
2. Upload all extracted files into the root of the app's existing GitHub Pages repository.
3. Replace matching non-assets files. Keep the existing `assets` folder unchanged.
4. Open each app online and sign in with the same email/password.

## Account data behavior
- Guest/local records are never migrated or uploaded when a user signs in.
- On first account binding on a device, the app clears its guest app-data keys locally, records the new account owner, and reloads so in-memory guest data cannot be re-saved.
- The app then downloads only rows belonging to the signed-in Supabase user. If that account has no saved data yet, the app starts with clean defaults.
- Only edits made after the account data has loaded are queued for `public.user_app_data`.
- Switching accounts clears the previous account's local app-data keys before loading the new account. Cloud rows are not deleted by this local cleanup.
- `shared_money_transactions` remains the source of truth for money transaction synchronization. Money sync waits until app-data ownership is established, so guest transactions are not uploaded during sign-in.
- LifeLog memories/media blobs and its optional privacy PIN remain device-local; their cross-device sync requires a separate Supabase Storage implementation.

## Realtime publication (recommended)
The current table and RLS policies have already been created successfully. To enable live updates while both apps remain open, run this additional statement once in Supabase SQL Editor:

```sql
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.user_app_data;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
```

If you skip this, the apps still fetch updates on app focus, page show, and reconnect, but updates may not appear immediately while the app remains open.

## Safety
Do not clear browser storage or reset the apps during migration. No service-role key is included in the browser code. The SQL RLS policies limit each user to their own rows. The ZIP and JavaScript syntax checks do not replace end-to-end testing on the deployed apps; verify with a small test record on one device and confirm it appears on the other before relying on cloud sync.
