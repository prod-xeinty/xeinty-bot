'use client';

import { useState } from 'react';
import { CheckCircle2, Trash2, X } from 'lucide-react';
import {
  calculateCartTotals,
  formatPriceRub,
  isPromoCodeValid,
} from '@/lib/marketplace';
import type { CartItem, OrderReceipt } from '@/lib/types';

interface CartModalProps {
  open: boolean;
  items: CartItem[];
  promoApplied: boolean;
  lastReceipt: OrderReceipt | null;
  onClose: () => void;
  onRemoveItem: (uid: string) => void;
  onApplyPromo: () => void;
  onCheckout: () => void;
  onClearReceipt: () => void;
}

export default function CartModal({
  open,
  items,
  promoApplied,
  lastReceipt,
  onClose,
  onRemoveItem,
  onApplyPromo,
  onCheckout,
  onClearReceipt,
}: CartModalProps) {
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);

  if (!open) return null;

  const { subtotal, discount, total } = calculateCartTotals(items, promoApplied);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPromoCodeValid(promoInput)) {
      setPromoError(null);
      onApplyPromo();
    } else {
      setPromoError('Неверный промокод. Попробуйте XEINTY20');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-80 flex items-center justify-center bg-black/80 p-5"
    >
      <div className="glass-modal max-h-[90vh] w-full max-w-[620px] overflow-y-auto rounded-2xl p-7">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <h3
            id="cart-modal-title"
            className="font-display text-3xl font-normal tracking-[0.03em] text-white uppercase"
          >
            Корзина лицензий
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть корзину"
            className="glass-control grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white transition-colors hover:border-white/40 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {lastReceipt ? (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto h-11 w-11 text-white" />
            <h4 className="mt-3 font-display text-2xl text-white uppercase">
              Заказ {lastReceipt.orderNumber} оформлен
            </h4>
            <p className="mt-2 text-sm text-zinc-400">
              Лицензий оформлено: {lastReceipt.itemCount}. Архив WAV / Stems и
              PDF-договор готовы к скачиванию.
            </p>
            <div className="mt-5 rounded-xl border border-white/12 bg-white/[0.04] p-4 text-left">
              {lastReceipt.items.map((item) => (
                <div
                  key={item.uid}
                  className="flex items-center justify-between py-1.5 text-sm"
                >
                  <span className="text-white">
                    {item.title}{' '}
                    <span className="text-zinc-400">({item.tierName})</span>
                  </span>
                  <span className="font-mono text-white tabular-nums">
                    {formatPriceRub(item.price)}
                  </span>
                </div>
              ))}
              <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2.5 font-mono text-sm font-semibold text-white tabular-nums">
                <span>Оплачено</span>
                <span>{formatPriceRub(lastReceipt.total)}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onClearReceipt();
                onClose();
              }}
              className="mt-6 h-11 w-full rounded-xl bg-white px-6 text-xs font-bold tracking-[0.12em] text-[#09090b] uppercase hover:bg-zinc-200"
            >
              Вернуться к каталогу
            </button>
          </div>
        ) : items.length === 0 ? (
          <p className="py-10 text-center text-sm text-zinc-400">
            Корзина пуста. Выберите бит и лицензию в витрине.
          </p>
        ) : (
          <>
            <div className="mb-5 flex flex-col gap-2.5">
              {items.map((item) => (
                <div
                  key={item.uid}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3.5"
                >
                  <div>
                    <div className="text-sm font-bold text-white">
                      {item.title}
                    </div>
                    <div className="font-mono text-xs text-zinc-400">
                      {item.producerName} · {item.tierName}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <strong className="font-mono text-sm text-white tabular-nums">
                      {formatPriceRub(item.price)}
                    </strong>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.uid)}
                      aria-label={`Удалить ${item.title} из корзины`}
                      className="grid h-8 w-8 place-items-center rounded-lg text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-white/12 pt-4">
              <form onSubmit={handleApplyPromo} className="flex gap-2">
                <label htmlFor="promo-code-input" className="sr-only">
                  Промокод
                </label>
                <input
                  id="promo-code-input"
                  value={promoApplied ? 'XEINTY20' : promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  disabled={promoApplied}
                  placeholder="Промокод (XEINTY20)"
                  className="h-10 flex-1 rounded-xl border border-white/16 bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-zinc-500 disabled:opacity-70"
                />
                <button
                  type="submit"
                  disabled={promoApplied}
                  className="glass-control h-10 rounded-xl px-4 text-xs font-semibold tracking-[0.08em] text-white uppercase transition-colors hover:border-white/40 hover:bg-white/10 disabled:opacity-50"
                >
                  {promoApplied ? 'Применён' : 'Применить'}
                </button>
              </form>
              {promoError && (
                <p className="mt-1.5 border-l-2 border-white/70 pl-2 text-xs text-zinc-200">
                  {promoError}
                </p>
              )}

              <div className="mt-4 flex flex-col gap-2 font-mono text-sm tabular-nums">
                <div className="flex justify-between text-zinc-400">
                  <span>Сумма</span>
                  <span>{formatPriceRub(subtotal)}</span>
                </div>
                {promoApplied && (
                  <div className="flex justify-between text-white">
                    <span>Скидка XEINTY20 (−20%)</span>
                    <span>−{formatPriceRub(discount)}</span>
                  </div>
                )}
                <div className="mt-1 flex justify-between border-t border-white/10 pt-3 text-base font-bold text-white">
                  <span>Итого</span>
                  <span>{formatPriceRub(total)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={onCheckout}
                className="mt-5 h-12 w-full rounded-xl bg-white px-6 text-xs font-bold tracking-[0.12em] text-[#09090b] uppercase shadow-[0_10px_28px_rgba(255,255,255,0.14)] transition-all hover:-translate-y-0.5 hover:bg-zinc-100"
              >
                Оплатить и получить файлы
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
