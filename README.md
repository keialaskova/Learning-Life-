# Working Life — account-based cloud sync v2

This build connects Working Life to the shared Supabase account also used by LifeLog.

## Important account behavior
- Before sign-in, records are local guest records on this device.
- On first sign-in or account switch, guest/previous-account Working Life keys are cleared locally. They are not migrated or uploaded.
- Working Life then downloads only the signed-in user's cloud records.
- Changes made after account data has loaded are synchronized to `public.user_app_data`.
- Money transactions continue to use `public.shared_money_transactions`; guest money transactions are not uploaded during the sign-in transition.

## Upload
1. Extract this ZIP.
2. Upload all extracted files to the root of your existing Working Life GitHub Pages repository.
3. Replace existing non-assets files and keep the current `assets` folder.
4. Open Working Life online and sign in with your shared account.

## Notes
- Use the same Supabase email/password in Working Life and LifeLog.
- The app uses the public publishable Supabase key and user-scoped RLS policies. Never put a service-role key in browser code.
- First sign-in on a device reloads once after guest data is cleared, then restores cloud records.
- Test a new schedule or note on one device and confirm it appears on another device before relying on the sync.
