# Learning Life v14 — Screenshot Contrast and Chat Setup Guidance

## Updated
- Improved dark-theme contrast for the Goals empty state and the empty progress rail.
- Kept the Bible Reader title and subtitle dark on the pastel beach header in Dark theme.
- Improved contrast of the About page navigation pills in Dark theme.
- Replaced the Reset data browser-default buttons with app-styled controls and made the Reset data card theme-aware.
- Made the dynamically inserted Shared account card and its controls readable in Dark theme.
- Changed the Chat with Admin setup error to explain the correct installation order when the support-admin table is missing or not yet in the API schema cache.
- Added `NOTIFY pgrst, 'reload schema'` to the Chat with Admin database setup SQL.
- Updated the service-worker cache identity and changed resource query versions to v14.

## Preserved
- Existing Light, Dark, and Original theme choices and pink accent style.
- Existing Bubu & Dudu artwork, stickers, animations, and page structure.
- Existing app data, Supabase records, wallets, tasks, and work sessions. No reset or deletion is performed by this release.

## Required Chat with Admin setup order
1. Run `CHAT-WITH-ADMIN-SUPABASE-SETUP.sql` in the existing Supabase project's SQL Editor.
2. Confirm it succeeds. The script sends a PostgREST schema-cache reload notification.
3. Only after the setup succeeds, replace the placeholder email in `CHAT-ADMIN-ASSIGN-ADMIN.sql` with the existing registered account's email and run that assignment query.
4. Refresh Learning Life and test the admin inbox and a normal user's own conversation.

## Validation
- Node syntax checks passed for all external JavaScript files.
- HTML parsed successfully; 265 IDs were found with no duplicates.
- CSS brace-balance check passed.
- ZIP integrity checked after packaging.
- Not tested against the live Supabase project or physical Android/iPhone devices. User-side Supabase execution and device verification are still required.
