'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { LogOut, UserRound } from 'lucide-react';
import { accountClient, getConfirmationUrl, useMarketplaceAccount } from '@/lib/account';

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

export default function AccountPanel({ mode }: { mode: AccountMode }) {
  const router = useRouter();
  const { session, loading } = useMarketplaceAccount();
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const user = session?.user;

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

    setBusy(true);
    setError('');
    setStatus('');
    try {
      if (mode === 'profile') {
        const { error: failure } = await accountClient.auth.updateUser({ data: { display_name: displayName } });
        if (failure) setError(authMessage(failure.code, mode));
        else setStatus('Имя сохранено.');
      } else if (mode === 'register') {
        const { data, error: failure } = await accountClient.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName }, emailRedirectTo: getConfirmationUrl() },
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

  const displayName = typeof user?.user_metadata.display_name === 'string' ? user.user_metadata.display_name : '';
  const showForm = Boolean(accountClient) && !loading && (mode === 'profile' ? Boolean(user) : !user);

  return (
    <section aria-labelledby="account-title" className="mx-auto max-w-lg px-5 pt-28 pb-10 sm:pt-36">
      <div className="glass-panel rounded-3xl p-6 sm:p-8">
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
        {showForm && (
          <form onSubmit={submit} className="mt-6 grid gap-4">
            {mode !== 'login' && (
              <label className="text-sm text-zinc-200">Отображаемое имя
                <input key={user?.id ?? 'new'} className={field} name="displayName" autoComplete="nickname" defaultValue={displayName} maxLength={60} required />
              </label>
            )}
            {mode === 'profile' ? (
              <div className="text-sm"><p className="text-zinc-400">Электронная почта</p><p className="break-all text-white">{user?.email}</p></div>
            ) : (
              <>
                <label className="text-sm text-zinc-200">Электронная почта
                  <input className={field} name="email" type="email" autoComplete="email" maxLength={254} required />
                </label>
                <label className="text-sm text-zinc-200">Пароль
                  <input className={field} name="password" type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 8 : undefined} maxLength={128} required />
                </label>
              </>
            )}
            <div className="flex flex-wrap gap-2">
              <button className={primary} type="submit" disabled={busy}>
                {busy ? 'Подождите…' : mode === 'profile' ? 'Сохранить имя' : mode === 'register' ? 'Создать аккаунт' : 'Войти'}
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
      </div>
    </section>
  );
}
