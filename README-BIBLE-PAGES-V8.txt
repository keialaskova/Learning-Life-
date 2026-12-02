WORKING LIFE — MY DAILY WALK BIBLE PAGES v8

WHAT CHANGED
- Rebuilt the Bible section as a clickable My Daily Walk dashboard.
- Added dedicated Read Bible, Devotional Notes, Prayer Journal, Saved Verses, Today's Reflection, and Reading Plans pages.
- Each Bible dashboard card opens its own view; each view has a Back to My Daily Walk button.
- Added Bubu and Dudu sticker artwork to the dashboard and every dedicated Bible page, using the existing assets/stickers files.
- Added the Bible version preference to Settings (KJV, WEB, ASV); the preference syncs with the signed-in account.
- Added online passage lookup by reference and book/chapter browsing, with an in-chapter word filter.
- Added Save passage offline for an opened reference or chapter. Offline copies are local to the current device/browser and are not synced.
- Saved verses retain their reference and translation. Devotional notes, reflections, prayers, bookmarks, and reading-plan progress use the shared app-data sync keys.
- Increased the Bible screen bottom padding so the fixed bottom navigation does not cover the last content.

IMPORTANT LIMITS
- Bible passage text is loaded online from bible-api.com. Its documentation lists KJV, WEB, and ASV and states browser CORS is supported. The service is rate-limited and is a third-party hobby service, so online access is not guaranteed.
- Offline support in this build stores individual opened passages/chapters, not a complete offline download of an entire translation.
- Keyword filtering searches the currently opened chapter. The reference search accepts a passage reference such as John 3:16.
- If WEB or ASV cannot be fetched (for example, while offline), the Daily Verse falls back to the built-in KJV wording and labels it as KJV.

INSTALL
Upload the contents of this ZIP to the existing Working Life GitHub repository, replacing matching files. Keep the existing repository and assets. No Supabase SQL migration is required for this Bible page update.
