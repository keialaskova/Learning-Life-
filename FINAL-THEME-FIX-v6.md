# Working Life — Theme Persistence and Palette Fix v6

This update applies to **Working Life only**. LifeLog is intentionally unchanged.

## Fixed
- Light, Dark, and Original now save to device-local `learningLifeTheme` storage.
- Selecting a theme applies it immediately and persists it before refresh.
- App startup restores the saved theme from local storage.
- The account-data sync no longer downloads an older cloud `learningLifeTheme` value over the device preference. This preference is presentation-only; tasks, money, notes, and other account data remain cloud-synced.
- Added broader light/dark color coverage for dashboard, calendar, money, feature pages, forms, cards, and bottom navigation.
- Updated asset query versions and the service-worker cache identity to avoid reusing old CSS/JavaScript.
- Existing stickers, animations, and videos are not removed or hidden by the theme system.

## Theme behavior
- Light: neutral light palette.
- Dark: dark charcoal/slate palette.
- Original: original beach/pastel palette.

## Validation
ZIP integrity and JavaScript syntax are checked when packaging. Live GitHub Pages, Supabase, browser-cache, and phone rendering still require user-side testing.
