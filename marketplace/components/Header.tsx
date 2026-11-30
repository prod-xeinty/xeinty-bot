'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import xeintyLogo from '@/public/assets/aistudio/xeinty-logo_11baf69f.png';
import { Plus, ShoppingBag, UserRound } from 'lucide-react';

interface HeaderProps {
  scrolled: boolean;
  signedIn: boolean;
  canSell: boolean;
  cartCount: number;
  onOpenCart: () => void;
  onOpenUpload: () => void;
}

export default function Header({
  scrolled,
  signedIn,
  canSell,
  cartCount,
  onOpenCart,
  onOpenUpload,
}: HeaderProps) {
  const pathname = usePathname();
  const sections = [{ path: '/beats/', label: 'Биты' }, { path: '/producers/', label: 'Продюсеры' }, { path: '/licenses/', label: 'Лицензии' }];
  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'glass-bar py-3 px-5 md:px-11'
          : 'border-b border-white/[0.08] bg-[#050506]/45 py-4 px-5 md:py-5 md:px-11'
      }`}
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-2 md:flex-nowrap md:gap-8">
        <Link href="/"
          aria-label="На главную"
          className="inline-flex shrink-0 items-center transition-transform duration-200 hover:scale-105"
        >
          <Image
            src={xeintyLogo}
            alt="Логотип"
            width={38}
            height={38}
            referrerPolicy="no-referrer"
            className="h-9 w-9 object-contain brightness-110 contrast-110"
          />
        </Link>

        <nav
          aria-label="Основная навигация"
          className="order-last flex w-full basis-full items-center gap-5 overflow-x-auto text-[12px] font-medium uppercase tracking-[0.1em] text-white/70 md:order-none md:w-auto md:basis-auto md:gap-8"
        >
          {sections.map(({ path, label }) => {
            const active = pathname === path.slice(0, -1) || pathname.startsWith(path);
            return <Link key={path} href={path} aria-current={active ? 'page' : undefined} className={active ? 'shrink-0 text-white underline underline-offset-4' : 'shrink-0 hover:text-white'}>{label}</Link>;
          })}
        </nav>


        <div className="flex shrink-0 items-center gap-2">
          <Link href={signedIn ? '/profile/' : '/login/'} aria-label={signedIn ? 'Мой профиль' : 'Войти'} className="glass-control inline-flex size-10 items-center justify-center rounded-xl text-white hover:bg-white/10"><UserRound className="size-[18px]" aria-hidden="true" /></Link>
          {signedIn && (
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Корзина (${cartCount})`}
            className="glass-control relative inline-flex h-10 w-10 items-center justify-center rounded-xl text-white transition-all duration-200 hover:border-white/40 hover:bg-white/12"
          >
            <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.6} />
            {cartCount > 0 && (
              <span
                data-testid="cart-badge"
                className="absolute -top-1.5 -right-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-white px-1 font-mono text-[10px] font-bold text-[#09090b] tabular-nums shadow-sm"
              >
                {cartCount}
              </span>
            )}
          </button>
          )}

          {canSell && (
          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 md:px-5 text-xs font-semibold tracking-[0.1em] text-[#09090b] uppercase whitespace-nowrap shrink-0 shadow-[0_8px_24px_rgba(255,255,255,0.14)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-100"
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            <span>Продать бит</span>
          </button>
          )}
        </div>
      </div>
    </header>
  );
}
