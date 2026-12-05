# Coordinated login update — Learning Life v16 and LifeLog v10

## Included
- Matching, responsive pastel login screens for both apps, styled around the existing blue/peach/cream/pink Bubu & Dudu look.
- Session check after the app loading screen: an existing valid session opens the app; otherwise the login screen appears before the app can be used.
- Email/password sign-in, account creation, forgot-password email, and password update after the recovery link.
- Same Supabase project and account credentials across both apps. Existing app-specific session storage keys are preserved so signing out of one app does not automatically sign out of the other app on the same device.
- Splash/app icons have their transparent outer pixels composited onto the matching pastel background to prevent Android from rendering black corners.
- Service-worker cache versions and auth script URLs updated.

## Safety and data handling
- No Supabase schema changes or SQL migrations are required for this login UI update.
- No existing local or cloud records are deleted or reset by this update.
- Passwords are entered directly into Supabase Auth over the configured HTTPS endpoint; they are not stored in app code or local app data.
- Email confirmation and password recovery depend on the Supabase Auth email settings and redirect URL allowlist being configured for each app URL.

## Validation performed
- JavaScript syntax checks for auth and application scripts.
- HTML parse checks and duplicate-ID scan.
- PNG alpha/background checks for app icons.
- ZIP integrity checks.

## Not yet verified
- Live Supabase sign-in, sign-up confirmation, and password recovery.
- Physical Android/iPhone/tablet behavior and the actual installed PWA splash screen.
