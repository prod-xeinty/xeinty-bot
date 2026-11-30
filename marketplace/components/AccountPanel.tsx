'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AudioLines, LogOut, Mail, Mic2, Send, UserRound } from 'lucide-react';
import { ACCOUNT_ROLES, TELEGRAM_LOGIN_ENABLED, accountClient, getAccountRole, getConfirmationUrl, isYandexEnabled, useMarketplaceAccount, type AccountRole } from '@/lib/account';
import { motion, useReducedMotion } from 'motion/react';

export type AccountMode = 'login' | 'register' | 'profile';

const heading = { login: 'Вход', register: 'Регистрация', profile: 'Мой профиль' };
const primary = 'inline-flex min-h-11 items-center justify-center rounded-xl bg-white px-5 text-sm font-semibold text-[#09090b] hover:bg-zinc-200 disabled:opacity-50';
const button = 'glass-control inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm text-white hover:bg-white/10 disabled:opacity-50';
const field = 'mt-1.5 w-full rounded-xl border border-white/15 bg-black/60 px-3.5 py-2.5 text-base text-white placeholder:text-zinc-500 focus-visible:outline focus-visible:outline-white';

function authMessage(code: string | undefined, mode: AccountMode) {
  if (code === 'invalid_credentials') return 'Проверьте адрес почты и пароль.';
  if (code === 'email_not_confirmed') return 'Подтвердите почту по ссылке из письма и попробуйте войти снова.';
  if (code === 'weak_password') return 'Выберите более надёжный пароль.';
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return 'Слишком много запросов. Попробуйте чуть позже.';
  if (code === 'email_address_not_authorized' || code === 'email_send_failed') return 'Не удалось отправить письмо. Проверьте адрес или попробуйте позже.';
  return mode === 'register' ? 'Не удалось зарегистрироваться. Попробуйте позже.' : mode === 'login' ? 'Не удалось войти. Попробуйте позже.' : 'Не удалось обновить профиль. Попробуйте позже.';
}

function RolePicker({ value }: { value: AccountRole | null }) {
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 text-sm text-zinc-200">Кто вы?</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {ACCOUNT_ROLES.map((option) => {
          const Icon = option.value === 'artist' ? Mic2 : AudioLines;
          return (
            <label key={option.value} className="relative">
              <input name="accountRole" value={option.value} type="radio" defaultChecked={value === option.value} required className="peer sr-only" />
              <span className="flex h-full cursor-pointer flex-col gap-1 rounded-xl border border-white/10 bg-white/[0.035] p-3.5 text-zinc-300 transition-colors hover:border-white/35 peer-checked:border-white/75 peer-checked:bg-white/10 peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-white">
                <Icon className="mb-1 size-5" aria-hidden="true" />
                <span className="text-sm font-semibold">{option.label}</span>
                <span className="text-[12px] leading-snug text-zinc-400">{option.description}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}


export default function AccountPanel({ mode }: { mode: AccountMode }) {
  const router = useRouter();
  const { session, loading } = useMarketplaceAccount();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [useEmailLink, setUseEmailLink] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const user = session?.user;
  const reduceMotion = useReducedMotion();
  const accountRole = getAccountRole(user?.user_metadata.account_role);
  const [yandexAvailable, setYandexAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    if (mode === 'profile' || user) return;
    const controller = new AbortController();
    void isYandexEnabled(controller.signal).then(
      (available) => { if (!controller.signal.aborted) setYandexAvailable(available); },
      () => { if (!controller.signal.aborted) setYandexAvailable(false); },
    );
    return () => controller.abort();
  }, [mode, user]);

  async function signInWithProvider(provider: 'yandex' | 'telegram') {
    const ready = provider === 'yandex' ? yandexAvailable : TELEGRAM_LOGIN_ENABLED;
    if (!accountClient || !ready || busy) return;
    setBusy(true);
    setError('');
    try {
      const { error: failure } = await accountClient.auth.signInWithOAuth({
        provider: provider === 'yandex' ? 'custom:yandex' : 'custom:telegram',
        options: { redirectTo: getConfirmationUrl() },
      });
      if (!failure) return;
      setError(provider === 'yandex' ? 'Не удалось начать вход через Яндекс ID.' : 'Не удалось начать вход через Telegram.');
    } catch {
      setError('Не удалось связаться с сервером. Попробуйте снова.');
    }
    setBusy(false);
  }


  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!accountClient || busy) return;
    const form = new FormData(event.currentTarget);
    const email = String(form.get('email') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const displayName = String(form.get('displayName') ?? '').trim();
    if (mode !== 'login' && !displayName) {
      setError('Введите отображаемое имя.');
      return;
    }

    const selectedRole = getAccountRole(form.get('accountRole')) ?? (mode === 'profile' ? accountRole : null);
    if (mode !== 'login' && !selectedRole) {
      setError('Выберите: артист или продюсер.');
      return;
    }

    setBusy(true);
    setError('');
    setStatus('');
    try {
      if (mode === 'profile') {
        const { error: failure } = await accountClient.auth.updateUser({ data: { display_name: displayName, account_role: selectedRole } });
        if (failure) setError(authMessage(failure.code, mode));
        else setStatus('Профиль сохранён.');
      } else if (useEmailLink) {
        const { error: failure } = await accountClient.auth.signInWithOtp({
          email,
          options: {
            shouldCreateUser: mode === 'register',
            emailRedirectTo: getConfirmationUrl(),
            ...(mode === 'register' ? { data: { display_name: displayName, account_role: selectedRole } } : {}),
          },
        });
        if (failure && !(mode === 'login' && failure.code === 'otp_disabled')) {
          setError(authMessage(failure.code, mode));
        } else {
          setStatus(mode === 'register'
            ? 'Проверьте почту и откройте ссылку, чтобы завершить регистрацию.'
            : 'Если аккаунт с этой почтой существует, на неё придёт ссылка для входа.');
        }
      } else if (mode === 'register') {
        const { data, error: failure } = await accountClient.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName, account_role: selectedRole }, emailRedirectTo: getConfirmationUrl() },
        });
        if (failure) setError(authMessage(failure.code, mode));
        else if (data.session) router.replace('/profile/');
        else setStatus('Если регистрация для этой почты доступна, проверьте входящие и папку «Спам». Перейдите по ссылке из письма, чтобы подтвердить адрес.');
      } else {
        const { error: failure } = await accountClient.auth.signInWithPassword({ email, password });
        if (failure) setError(authMessage(failure.code, mode));
        else router.replace('/profile/');
      }
    } catch {
      setError('Не удалось связаться с сервером. Попробуйте снова.');
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    if (!accountClient || busy) return;
    setBusy(true);
    setError('');
    try {
      const { error: failure } = await accountClient.auth.signOut({ scope: 'local' });
      if (failure) setError('Не удалось выйти. Попробуйте ещё раз.');
      else router.replace('/login/');
    } catch {
      setError('Не удалось связаться с сервером.');
    } finally {
      setBusy(false);
    }
  }

  const displayName = typeof user?.user_metadata.display_name === 'string' ? user.user_metadata.display_name : typeof user?.user_metadata.full_name === 'string' ? user.user_metadata.full_name : '';
  const showForm = Boolean(accountClient) && !loading && (mode === 'profile' ? Boolean(user) : !user);

  return (
    <section aria-labelledby="account-title" className="mx-auto grid max-w-5xl items-center gap-8 px-5 pt-32 pb-10 md:grid-cols-[0.8fr_1fr] md:gap-12 md:pt-36">
      <motion.div className="account-intro rounded-3xl px-1 py-2 md:p-5" initial={reduceMotion ? false : { opacity: 0, x: -14 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.5 }}>
        <p className="font-display text-[clamp(34px,6vw,68px)] leading-none tracking-tight text-white uppercase">
          {mode === 'register' ? 'Найди свой звук.' : mode === 'profile' ? 'Твой аккаунт.' : 'Снова в студии.'}
        </p>
        <p className="mt-3 max-w-64 text-[15px] leading-relaxed text-zinc-300">
          {mode === 'register' ? 'Создай аккаунт, чтобы собирать биты или делиться своим звуком.' : mode === 'profile' ? 'Выбери роль и настрой отображаемое имя.' : 'Войди, чтобы открыть профиль и корзину.'}
        </p>
      </motion.div>
      <motion.div
        className="account-card overflow-hidden rounded-3xl border border-white/15 p-5 sm:p-8"
        initial={reduceMotion ? false : { opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      >
        <div className="account-orbit" aria-hidden="true" />
        <div className="glass-control mb-5 grid size-12 place-items-center rounded-xl">
          <UserRound className="size-5" aria-hidden="true" />
        </div>
        <h1 id="account-title" className="font-display text-4xl text-white uppercase">{heading[mode]}</h1>
        {!accountClient && <p className="mt-4 text-zinc-300">Аккаунты временно недоступны. Каталог открыт для просмотра.</p>}
        {loading && <p role="status" className="mt-4 text-zinc-300">Загружаем профиль…</p>}
        {accountClient && !loading && mode === 'profile' && !user && (
          <div className="mt-5 grid gap-4">
            <p className="text-zinc-300">Войдите, чтобы открыть профиль.</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/login/" className={primary}>Войти</Link>
              <Link href="/register/" className={button}>Создать аккаунт</Link>
            </div>
          </div>
        )}
        {user && mode !== 'profile' && <Link href="/profile/" className={primary + ' mt-6'}>Открыть профиль</Link>}
        {showForm && mode !== 'profile' && (
          <div className="mt-5 grid gap-3">
            <button type="button" onClick={() => signInWithProvider('yandex')} className={button + ' w-full'} disabled={busy || yandexAvailable !== true} aria-describedby={yandexAvailable === false ? 'yandex-auth-status' : undefined}>
              <span className="grid size-[18px] place-items-center rounded-full border border-current text-[12px] font-bold" aria-hidden="true">Я</span>
              Продолжить с Яндекс ID
            </button>
            <button type="button" onClick={() => signInWithProvider('telegram')} className={button + ' w-full'} disabled={busy || !TELEGRAM_LOGIN_ENABLED} aria-describedby={!TELEGRAM_LOGIN_ENABLED ? 'telegram-auth-status' : undefined}>
              <Send className="size-[17px]" aria-hidden="true" />
              Продолжить с Telegram
            </button>
            {!TELEGRAM_LOGIN_ENABLED && <p id="telegram-auth-status" className="text-center text-xs text-zinc-400">Вход через Telegram пока не подключён.</p>}
            <button type="button" aria-pressed={useEmailLink} className={button + ' w-full aria-pressed:border-white/50 aria-pressed:bg-white/10'} disabled={busy} onClick={() => {
              setUseEmailLink((current) => !current);
              setStatus('');
              setError('');
              emailRef.current?.focus();
            }}>
              <Mail className="size-[17px]" aria-hidden="true" />
              {useEmailLink ? 'Использовать пароль' : 'Продолжить по ссылке из письма'}
            </button>
            {yandexAvailable === false && <p id="yandex-auth-status" className="text-center text-xs text-zinc-400">Яндекс ID пока недоступен. Можно войти по почте.</p>}
            <div className="flex items-center gap-3 text-xs text-zinc-400 before:h-px before:flex-1 before:bg-white/10 after:h-px after:flex-1 after:bg-white/10">{useEmailLink ? 'Вход по ссылке' : 'или через почту и пароль'}</div>
          </div>
        )}

        {showForm && (
          <form onSubmit={submit} className="mt-6 grid gap-4">
            {mode !== 'login' && <RolePicker key={user?.id ?? 'new-role'} value={accountRole} />}
            {mode !== 'login' && (
              <label className="text-sm text-zinc-200">Отображаемое имя
                <input key={user?.id ?? 'new'} className={field} name="displayName" autoComplete="nickname" defaultValue={displayName} maxLength={60} required />
              </label>
            )}
            {mode === 'profile' ? (
              user?.email && <div className="text-sm"><p className="text-zinc-400">Электронная почта</p><p className="break-all text-white">{user.email}</p></div>
            ) : (
              <>
                <label className="text-sm text-zinc-200">Электронная почта
                  <input ref={emailRef} className={field} name="email" type="email" autoComplete="email" maxLength={254} required />
                </label>
                {!useEmailLink && <label className="text-sm text-zinc-200">Пароль
                  <input className={field} name="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : undefined} maxLength={128} required />
                </label>}
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <button className={primary} type="submit" disabled={busy}>
                {busy ? 'Подождите…' : mode === 'profile' ? 'Сохранить профиль' : useEmailLink ? 'Отправить ссылку' : mode === 'register' ? 'Создать аккаунт' : 'Войти'}
              </button>
              {mode === 'profile' && <button type="button" onClick={signOut} className={button} disabled={busy}><LogOut className="size-4" aria-hidden="true" />Выйти</button>}
            </div>
          </form>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-red-200">{error}</p>}
        {status && <p role="status" className="mt-4 text-sm text-zinc-200">{status}</p>}
        {!user && mode !== 'profile' && (
          <p className="mt-5 text-sm text-zinc-400">
            {mode === 'register' ? 'Уже есть аккаунт? ' : 'Нет аккаунта? '}
            <Link className="text-white underline underline-offset-4" href={mode === 'register' ? '/login/' : '/register/'}>
              {mode === 'register' ? 'Войти' : 'Зарегистрироваться'}
            </Link>
          </p>
        )}
      </motion.div>
    </section>
  );
}
