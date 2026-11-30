# XEINTY Beat Marketplace

Run locally with Node.js 22+:

```sh
npm ci
npm run dev
```

The marketplace currently demonstrates browsing, audio previews, profiles and checkout using sample data. Payment processing, seller accounts and payouts require a backend.

For GitHub Pages, the repository workflow builds the static Next.js export with the Pages base path and puts it under `marketplace/` in the same artifact as the Telegram Mini App.

## Accounts

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local` for local development. On Pages, the workflow reads the optional `MARKETPLACE_SUPABASE_URL` and `MARKETPLACE_SUPABASE_PUBLISHABLE_KEY` repository variables, with the existing Mini App public values as defaults. Never use a service-role or secret key here.

In Supabase Auth, enable email and password, keep email confirmation enabled, and allow `https://prod-xeinty.github.io/xeinty-bot/marketplace/profile/` in **URL Configuration → Redirect URLs**. For local registration also allow `http://localhost:3000/profile/`. Configure custom SMTP for public registration. The default mailer only delivers to permitted project team addresses. [Supabase SMTP documentation](https://supabase.com/docs/guides/auth/auth-smtp)

The personal profile saves its display name to the signed-in account's user metadata. It does not grant producer privileges or modify the Telegram application's data.

### Quick sign-in

Enable Google under Supabase Auth → Sign In / Providers and enter a Web OAuth Client ID and Secret there. For the Google OAuth client use `https://prod-xeinty.github.io` as the application origin and the callback URL shown in the Supabase provider settings as the authorized redirect URI. Keep the marketplace profile address in the Supabase redirect allowlist. The app enables the Google button based on the project's public Auth settings.

The artist / producer choice is self-declared account metadata for the interface. It must not be used as server-side authorization for publishing, purchases or payment operations.
