# Learning Life v12 — Chat with Admin + Night Mode repair

## New: Chat with Admin
- Added More → Chat with Admin.
- One private ongoing support conversation per registered user.
- Central admin inbox for the administrator account.
- Realtime message updates and unread badge.
- Sent/delivered/read message indicators.
- Admin can reply and mark conversations resolved or reopen them.
- JPG, PNG, WebP, and GIF screenshot attachments up to 5 MB in private Supabase Storage.
- User conversations and attachments are protected with Row Level Security. Admin role is assigned only through SQL Editor; users cannot promote themselves.

## Night Mode
- Expanded dark-theme contrast rules across Learning Life feature pages, cards, inline-styled cards, headings, labels, tabs, inputs, filters, and buttons.
- Preserves the pink accent palette and existing artwork. Light and Original themes are not intentionally changed.

## Database setup
- Run `CHAT-WITH-ADMIN-SUPABASE-SETUP.sql` once.
- Then follow `CHAT-WITH-ADMIN-README.md` and grant the one central administrator account using `CHAT-ADMIN-ASSIGN-ADMIN.sql`.
- Do not rerun earlier shared-money, reset-data, or coordinated-sync migrations for this addition.

## Data safety
- No existing app records are deleted, rewritten, or reset by the SQL migration or this release.
- Chat conversations and screenshots are new, separate data.

## Validation
- JavaScript syntax, HTML IDs, local asset references, CSS parsing, and archive integrity are checked locally.
- Live Supabase execution and physical iPhone/Android messaging tests remain to be completed after deployment.
