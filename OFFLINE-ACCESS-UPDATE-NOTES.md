# Learning Life — Offline Access Update (2026-12-09)

## What changed
- The app no longer blocks its first screen while trying to download the Supabase JavaScript SDK when the device is offline.
- During offline startup, it checks the saved Supabase session record and requires both the app-specific owner marker and shared account-owner marker to match that saved user. Signed-out and reset-forced-reauth markers prevent offline unlock.
- An account that has previously signed in on this app and device can open the locally saved app data in local-only mode. No fake Supabase session or cloud authentication is created.
- The app shows an offline status notice with a Reconnect action. Reconnect reloads the app so normal Supabase authentication and sync modules can initialize again.
- Account-scoped shared-task caches are loaded offline. Learning Life shows cached task/habit definitions read-only; LifeLog can record task/habit completions to its existing per-user offline queue.
- App data edits made while offline are marked in device-local sync metadata so the next online sync can reconcile them instead of treating the device as a first-time download.
- Late Supabase session callbacks are ignored after offline mode has been selected, preventing a delayed login check from replacing the usable offline state.

## Important usage limits
- First-time sign-in, account creation, password recovery, and cloud account changes still require an internet connection. Each app must have been signed into at least once on that device.
- Only data already saved on that device is available offline. Cloud records never downloaded to this device cannot be displayed offline.
- Cloud-dependent operations (for example, shared task creation/archiving, shared wallet management, account settings, and support chat) wait until the app reconnects.
- Offline changes stay on this device until the user reconnects and reloads using the Reconnect button. LifeLog's queued task/habit completions are submitted on the next successful online task sync.
- A remote sign-out or reset performed on a different device cannot be discovered while this device is fully offline; it is checked again after reconnect.

## Installation and first offline-use setup
1. Replace the deployed app files with this complete package, preserving the app's published URL and folder structure.
2. While connected to the internet, open this app once and sign in with the intended account.
3. Leave the app open long enough for the updated service worker to install and cache the new offline bootstrap, app shell, and task module. Then reload the app once.
4. Test offline mode by enabling Airplane mode and reopening the app. The offline notice should appear instead of an endless sign-in/loading screen.
5. Turn the internet back on and select Reconnect. Confirm the app returns to normal cloud mode and queued changes synchronize.

## Database and validation
- This offline-startup update requires no Supabase SQL migration.
- Static JavaScript syntax, inline script syntax, service-worker local asset references, offline bootstrap simulation, account-owner isolation, and offline task-cache rendering were checked in the working source.
- Supabase network authentication and actual installed PWA behavior still require testing on the deployed site and physical devices.
