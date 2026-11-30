'use client';

import Image from 'next/image';
import xeintyLogo from '@/public/assets/aistudio/xeinty-logo_11baf69f.png';
import { Plus, ShoppingBag } from 'lucide-react';

interface HeaderProps {
  scrolled: boolean;
  isPlaying: boolean;
  cartCount: number;
  onOpenCart: () => void;
  onOpenUpload: () => void;
}

export default function Header({
  scrolled,
  isPlaying,
  cartCount,
  onOpenCart,
  onOpenUpload,
}: HeaderProps) {
  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 ${
        scrolled
          ? 'glass-bar py-3 px-5 md:px-11'
          : 'border-b border-white/[0.08] bg-[#050506]/45 py-4 px-5 md:py-5 md:px-11'
      }`}
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8">
        <a
          href="#hero"
          aria-label="На главную"
          className={`inline-flex items-center gap-3 whitespace-nowrap shrink-0 transition-transform duration-200 hover:scale-105 ${
            isPlaying ? 'eq-playing' : ''
          }`}
        >
          <Image
            src={xeintyLogo}
            alt="Логотип"
            width={38}
            height={38}
            referrerPolicy="no-referrer"
            className="h-9 w-9 object-contain brightness-110 contrast-110"
          />
          <span
            aria-hidden="true"
            className="hidden h-[15px] items-end gap-[2px] sm:inline-flex"
          >
            <span className="eq-bar-1 block h-[6px] w-[2px] origin-bottom rounded-full bg-white/55" />
            <span className="eq-bar-2 block h-[14px] w-[2px] origin-bottom rounded-full bg-white" />
            <span className="eq-bar-3 block h-[9px] w-[2px] origin-bottom rounded-full bg-white/65" />
            <span className="eq-bar-4 block h-[12px] w-[2px] origin-bottom rounded-full bg-white/80" />
          </span>
        </a>

        <nav
          aria-label="Основная навигация"
          className="hidden md:flex items-center gap-10 text-[13px] font-medium tracking-[0.16em] text-white/70 uppercase"
        >
          <a
            href="#catalog"
            className="whitespace-nowrap shrink-0 transition-colors duration-200 hover:text-white hover:underline underline-offset-4"
          >
            Биты
          </a>
          <a
            href="#producers"
            className="whitespace-nowrap shrink-0 transition-colors duration-200 hover:text-white hover:underline underline-offset-4"
          >
            Продюсеры
          </a>
          <a
            href="#licenses"
            className="whitespace-nowrap shrink-0 transition-colors duration-200 hover:text-white hover:underline underline-offset-4"
          >
            Лицензии
          </a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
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

          <button
            type="button"
            onClick={onOpenUpload}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-4 md:px-5 text-xs font-semibold tracking-[0.1em] text-[#09090b] uppercase whitespace-nowrap shrink-0 shadow-[0_8px_24px_rgba(255,255,255,0.14)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-100"
          >
            <Plus className="h-4 w-4" strokeWidth={2.2} />
            <span>Продать бит</span>
          </button>
        </div>
      </div>
    </header>
  );
}
