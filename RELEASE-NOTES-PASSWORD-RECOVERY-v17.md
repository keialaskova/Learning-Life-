# Password Recovery Fix — Learning Life v17 + LifeLog v11

## Changes
- Subscribe to Supabase auth-state events before awaiting the initial session check so PASSWORD_RECOVERY cannot be missed during URL detection.
- Keep browser-client implicit flow explicit and continue to detect recovery tokens from the redirect URL.
- Use a clean, app-local redirect URL without stale query or fragment parameters for reset and confirmation emails.
- Parse expired/invalid callback errors and show a useful recovery message instead of silently returning to sign-in.
- Use privacy-preserving reset confirmation: the page says a link was requested if an account exists, because Supabase intentionally does not disclose whether an email is registered.
- After a successful password update, sign out only the current app's local recovery session and explicitly ask the user to sign in with the new password.
- Clear auth callback parameters after recovery is completed or an invalid callback is handled.
- Preserve separate per-app auth storage keys; Learning Life and LifeLog still use the same Supabase user but have independent local sessions.
- Bumped app script and service-worker cache versions.

## Required Supabase configuration
For each deployed app, add the exact published app root URL to Authentication → URL Configuration → Redirect URLs. The redirect URL used by the app is its current origin plus path, with query and fragment removed. Ensure Site URL points to the primary app URL. If an old email template hardcodes `{{ .SiteURL }}`, update it to use `{{ .RedirectTo }}` when using a dynamic redirectTo value.

Email delivery also depends on Supabase Auth email settings. The default email service has a low rate limit and best-effort delivery; configure custom SMTP for production use, and check Spam/Junk. Supabase may return success for a reset request even when no account exists for the email address.

## Verification status
- Static JavaScript syntax and archive integrity checks are performed for this release.
- Live Supabase email delivery, redirect allowlist, recovery-link redemption, and actual device sign-in cannot be verified from the source package alone and must be tested in the deployed apps.
- No Supabase tables, user accounts, or existing app records were changed by this source update.
