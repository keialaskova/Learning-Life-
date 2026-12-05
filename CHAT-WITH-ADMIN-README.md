# Learning Life — Chat with Admin setup

This is an additive feature for the existing Learning Life Supabase project. It does not require re-running the shared-money, reset-data, or coordinated-sync scripts. It does not delete or rewrite existing app records.

## 1. Install the chat database objects

1. Open the existing Supabase project used by Learning Life.
2. Open SQL Editor.
3. Run `CHAT-WITH-ADMIN-SUPABASE-SETUP.sql` once.
4. Confirm it completes successfully.

This creates the private support conversations/messages tables, read/status RPCs, private screenshot bucket, RLS policies, and Realtime publication entries.

## 2. Grant the central admin account

1. In Supabase Dashboard, open Authentication → Users.
2. Find the Learning Life account that should receive all support messages.
3. Copy that account's exact email address.
4. Open `CHAT-ADMIN-ASSIGN-ADMIN.sql`, replace `YOUR_LOGIN_EMAIL@example.com` in both places with that email, and run it in SQL Editor.
5. The verification query at the bottom should show the intended account.

Only someone with SQL Editor/database owner access can grant or revoke this admin role. The app does not expose an admin self-promotion control. Do not share the Supabase service-role key or put it in the app.

## 3. Deploy Learning Life

Upload the contents of this release to the existing Learning Life repository, preserving all assets and files. The new card appears under More → Chat with Admin. Users must sign in to send or receive messages. The central admin account sees the inbox; other users see only their own conversation.

## Attachments and security

Users and the admin can attach JPG, PNG, WebP, or GIF screenshots up to 5 MB. Attachments are in a private Storage bucket and are accessed through short-lived signed URLs. Row Level Security restricts each conversation and its attachments to its owner and the authorized admin.

## Notes

- The app uses the same Supabase sign-in as Learning Life; no second password is created.
- Messages are stored in Supabase and update through Realtime when connected.
- Sent message read receipts are recorded when the recipient opens the conversation.
- No email/push notifications are configured in this release; unread messages show a badge in More.
- If the admin account is changed later, grant the new account through SQL Editor and remove the old row from `learning_life_support_admins`.


The Chat with Admin page is available in both Learning Life and LifeLog. Both apps use the same Supabase support tables and protected admin allowlist, so the authorized administrator sees one central inbox.
