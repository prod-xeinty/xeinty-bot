'use client';

import { createClient, type Session } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const accountClient = url && key
  ? createClient(url, key, {
      auth: { storageKey: 'xeinty-marketplace-session', detectSessionInUrl: true },
    })
  : null;

export function useMarketplaceAccount() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(accountClient));

  useEffect(() => {
    if (!accountClient) return;
    const { data: { subscription } } = accountClient.auth.onAuthStateChange((_, nextSession) => {
      setSession(nextSession);
      setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  return { session, loading };
}

export function getConfirmationUrl() {
  const basePath = process.env.NEXT_PUBLIC_MARKETPLACE_BASE_PATH ?? '';
  return new URL(basePath + '/profile/', window.location.origin).href;
}

export const ACCOUNT_ROLES = [
  { value: 'artist', label: 'Артист', description: 'Ищу биты для своих треков' },
  { value: 'producer', label: 'Продюсер', description: 'Создаю и продаю биты' },
] as const;

export type AccountRole = (typeof ACCOUNT_ROLES)[number]['value'];

export function getAccountRole(value: unknown): AccountRole | null {
  return value === 'artist' || value === 'producer' ? value : null;
}

export async function isGoogleEnabled(signal: AbortSignal): Promise<boolean> {
  if (!url || !key) return false;
  const response = await fetch(new URL('/auth/v1/settings', url), {
    headers: { apikey: key },
    signal,
  });
  if (!response.ok) return false;
  const settings: { external?: { google?: boolean } } = await response.json();
  return settings.external?.google === true;
}
