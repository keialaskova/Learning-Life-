FINAL UPDATE — SHARED TASKS & DAILY HABITS

What changed:
- Working Life now has a shared Tasks & Daily Habits manager on its Tasks page.
- Create regular tasks or daily habits in Working Life.
- LifeLog displays active items from Working Life and lets you submit completions.
- Completion timestamps are stored automatically; daily habits can be completed once per local calendar day.
- Working Life shows recent completion history.

IMPORTANT SETUP:
1. Open Supabase SQL Editor in the same project used by both apps.
2. Run SHARED-TASKS-SUPABASE-SETUP.sql once.
3. Upload the complete contents of this ZIP to the matching GitHub Pages repository, replacing the previous files.
4. Sign in to both apps using the same account. Create a test task in Working Life, then check that it appears in LifeLog. Submit it and confirm the completion appears in Working Life.

Limitations / testing:
- This package update does not prove live Supabase connectivity. The SQL must be run first.
- Browser JavaScript syntax and ZIP integrity are checked separately; real account, device, offline, and cross-device tests still need to be performed.
- Existing local task and habit lists are preserved; the new shared manager is the cross-app task source. Existing legacy entries are not automatically migrated into the shared list.
