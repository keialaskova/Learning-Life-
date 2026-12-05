-- Run this separately AFTER CHAT-WITH-ADMIN-SUPABASE-SETUP.sql.
-- Replace the email below with the email of YOUR Learning Life administrator account.
-- Run in Supabase SQL Editor (owner privileges). Do not place this email in app code.

insert into public.learning_life_support_admins (user_id)
select id
from auth.users
where lower(email) = lower('YOUR_LOGIN_EMAIL@example.com')
on conflict (user_id) do nothing;

-- Verify: this should show exactly your administrator account.
select u.id, u.email, a.added_at
from public.learning_life_support_admins a
join auth.users u on u.id = a.user_id
where lower(u.email) = lower('YOUR_LOGIN_EMAIL@example.com');
