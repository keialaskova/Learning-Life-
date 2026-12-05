# Email-code sign-in setup (Learning Life / LifeLog)

The app now includes a passwordless email-code option for existing accounts. It uses Supabase Auth `signInWithOtp()` with `shouldCreateUser: false`, then verifies the entered code with `verifyOtp({ email, token, type: 'email' })`. It does not create new accounts and does not require a database migration or SQL script.

## Required Supabase email-template setting

Supabase chooses whether `signInWithOtp()` sends a clickable magic link or a numeric code based on the **Magic Link / OTP** email template. To send a code, open the Supabase project and go to **Authentication → Emails → Templates → Magic Link** (the label may appear as **Magic Link or OTP**). Replace the link-based body with a template containing `{{ .Token }}`, for example:

```html
<h2>Your Learning Life / LifeLog sign-in code</h2>
<p>Use this one-time code to sign in:</p>
<p style="font-size:28px;font-weight:700;letter-spacing:6px">{{ .Token }}</p>
<p>This code is for your account only. Do not share it with anyone.</p>
```

Save the template. Keep the **Confirm signup** template unchanged so the existing account-creation confirmation-link flow continues to work. The app's email-code option is restricted to accounts that already exist.

## Delivery and rate limits

Email delivery still depends on the project's email service / SMTP configuration. Supabase applies OTP request rate limits; repeated requests may be temporarily rejected. Wait before requesting another code if the dashboard reports a rate-limit error.

## What changed in the app

- Added **Sign in with email code** to the normal login screen.
- Added a six-digit code entry screen with mobile one-time-code keyboard support.
- Verifies the code through Supabase Auth and opens the existing account session.
- Prevents this sign-in method from creating a new account.
- Existing password login, sign-up, forgot-password, and recovery flows remain in place.

The JavaScript integration can be syntax-checked locally, but successful delivery and end-to-end verification require a working SMTP/email configuration and a live Supabase test.
