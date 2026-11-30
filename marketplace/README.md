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

### Sign in with Yandex ID

1. In [Yandex OAuth](https://oauth.yandex.ru/) register a web application for signing in to a third-party service. Enable the `login:info` permission only.
2. In Supabase **Authentication → Sign In / Providers** add a custom OAuth2 provider using manual configuration:

   | Field | Value |
   | --- | --- |
   | Identifier | `custom:yandex` |
   | Client ID / Client Secret | Values from Yandex OAuth |
   | Authorization URL | `https://oauth.yandex.ru/authorize` |
   | Token URL | `https://oauth.yandex.ru/token` |
   | UserInfo URL | `https://uszbngzvyvsgbqpibigd.supabase.co/functions/v1/marketplace-yandex-userinfo` |
   | Scopes | `login:info` |
   | Email optional | Enabled |
   | PKCE | Enabled |

3. Copy the callback shown in the Supabase provider settings into the list of Yandex Redirect URIs. In **Supabase Auth → URL Configuration**, allow `https://prod-xeinty.github.io/xeinty-bot/marketplace/profile/` as an additional redirect URL.
4. Deploy the `marketplace-yandex-userinfo` Edge Function if it is not already deployed. Disable the Supabase JWT check for this function: it validates Yandex access tokens at Yandex and accepts identities only for the configured Client ID. Once the provider and both redirects are configured, set `MARKETPLACE_YANDEX_CLIENT_ID` in **Edge Functions → Secrets** to the Yandex Client ID. The button becomes available without rebuilding Pages. Do not put the Client Secret in the site or in the Edge Function.

Yandex sign-in requests the display name and a per-app Yandex identifier. It does not use or link email addresses. Users still select their marketplace role in their profile after signing in. Email and password remain a separate sign-in method.

[Supabase custom providers](https://supabase.com/docs/guides/auth/custom-oauth-providers) · [Yandex OAuth app setup](https://yandex.ru/dev/id/doc/ru/register-client)

The artist / producer choice is self-declared account metadata for the interface. It must not be used as server-side authorization for publishing, purchases or payment operations.


### Вход через Telegram

1. В мини-приложении [@BotFather](https://t.me/BotFather) выберите бота XEINTY и откройте **Login Widget**. Если виден старый вариант, выберите **Switch to OpenID Connect Login**.
2. Добавьте Redirect URI `https://uszbngzvyvsgbqpibigd.supabase.co/auth/v1/callback`. Возьмите **Client ID** и **Client Secret** из Login Widget.
3. В Supabase откройте **Authentication → Sign In / Providers → New Provider** и выберите **Auto-discovery (OIDC)**.

   | Поле | Значение |
   | --- | --- |
   | Provider Identifier | `telegram` после префикса `custom:` |
   | Display Name | `Telegram` |
   | Issuer URL | `https://oauth.telegram.org` |
   | Scopes | `openid, profile` |
   | Email optional | Включить |
   | Client ID / Client Secret | Из Login Widget в BotFather |

4. Проверьте, что в **Authentication → URL Configuration → Redirect URLs** добавлен `https://prod-xeinty.github.io/xeinty-bot/marketplace/profile/`.
5. В GitHub откройте **Settings → Secrets and variables → Actions → Variables**, добавьте `MARKETPLACE_TELEGRAM_LOGIN_ENABLED` со значением `true` и запустите деплой Pages из `main`. Client Secret хранится в Supabase. Для локальной сборки переменная называется `NEXT_PUBLIC_MARKETPLACE_TELEGRAM_ENABLED=true`.

Новые пользователи после входа через Telegram выбирают роль в профиле. Вход не запрашивает телефон, почту и доступ к сообщениям.

[Telegram Login](https://core.telegram.org/bots/telegram-login) · [Пример настройки в Supabase](https://supabase.com/docs/guides/self-hosting/self-hosted-custom-oauth-providers#example-telegram)

### Вход и регистрация по ссылке из письма

В шаблоне **Magic Link** Supabase должна быть ссылка `{{ .ConfirmationURL }}`. Для отправки писем пользователям нужен настроенный SMTP. Ссылка возвращает пользователя в профиль. В режиме входа новый аккаунт автоматически не создаётся.

[Документация Supabase](https://supabase.com/docs/guides/auth/auth-email-passwordless)
