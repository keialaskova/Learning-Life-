# Email-code sign-in update

Added passwordless sign-in by email code to the existing authentication screen. Users can request a one-time code for an existing account and verify it to create a Supabase session. This flow explicitly sets `shouldCreateUser: false`; it does not create duplicate accounts.

Supabase's Magic Link / OTP email template must include `{{ .Token }}` for the email to contain a code rather than a clickable link. See `EMAIL-CODE-SIGN-IN-SETUP.md`. No SQL changes or data reset are required.

Validation: JavaScript syntax and ZIP integrity checks. Live email delivery and device testing are not claimed.
