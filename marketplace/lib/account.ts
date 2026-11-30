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
