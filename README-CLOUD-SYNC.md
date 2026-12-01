# Working Life + LifeLog shared cloud sync

This build connects both apps to the existing Supabase Auth project and `public.user_app_data`. Both apps use the same account credentials.

## Upload
1. Extract this ZIP.
2. Upload all extracted files into the root of the app's existing GitHub Pages repository.
3. Replace matching non-assets files. Keep the existing `assets` folder unchanged.
4. Open each app online and sign in with the same email/password.

## Migration behavior
- Existing local data is not cleared. On first sign-in, locally stored data is uploaded if no cloud row exists. If a cloud row already exists, arrays/objects are merged by record id/name with cloud values taking precedence for matching items.
- After the first sync, newer local changes are uploaded and cloud updates are applied to the app. Sync also retries on focus, reconnect, and page show. Realtime is subscribed when the Supabase publication includes the table.
- Switching accounts on the same device archives that app's previous account's local records and loads the newly selected account's records, rather than uploading the previous account's records to the new account.
- The existing `shared_money_transactions` table remains the source for transaction synchronization. The general payload excludes transaction arrays to prevent duplicate transactions. Wallet configuration and other money settings sync in app data.
- LifeLog photos/videos are still stored as local IndexedDB media. The associated media blobs are not uploaded by this build; a separate Supabase Storage bucket and policies are needed for media sync. LifeLog's optional PIN also stays on the device.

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
