'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { LICENSE_TIERS } from '@/lib/data';
import { calculateLicensePrice, formatPriceRub } from '@/lib/marketplace';
import type { Beat, LicenseTierId, Producer } from '@/lib/types';

interface LicenseModalProps {
  beat: Beat | null;
  producer: Producer | null;
  onClose: () => void;
  onConfirm: (beat: Beat, tierId: LicenseTierId) => void;
}

export default function LicenseModal({
  beat,
  producer,
  onClose,
  onConfirm,
}: LicenseModalProps) {
  const [selectedTierId, setSelectedTierId] = useState<LicenseTierId>('wav');

  if (!beat || !producer) return null;

  const activeTier =
    LICENSE_TIERS.find((t) => t.id === selectedTierId) ?? LICENSE_TIERS[1];
  const selectedPrice = calculateLicensePrice(beat.price, activeTier.mult);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="license-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-80 flex items-center justify-center bg-black/80 p-5"
    >
      <div className="glass-modal max-h-[90vh] w-full max-w-[660px] overflow-y-auto rounded-2xl p-7">
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="font-mono text-[11px] tracking-[0.16em] text-zinc-400 uppercase">
              Выбор лицензии
            </p>
            <h3
              id="license-modal-title"
              className="mt-1 font-display text-3xl font-normal tracking-[0.02em] text-white uppercase"
            >
              {beat.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно выбора лицензии"
            className="glass-control grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white transition-colors hover:border-white/40 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="font-mono text-xs text-zinc-400">
          {producer.name} · {beat.genre} · {beat.bpm} BPM · {beat.key}
        </p>

        <div className="my-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {LICENSE_TIERS.map((tier) => {
            const price = calculateLicensePrice(beat.price, tier.mult);
            const selected = selectedTierId === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedTierId(tier.id)}
                className={`rounded-xl border p-4 text-left transition-all ${
                  selected
                    ? 'border-white/75 bg-white/[0.12] shadow-[inset_0_1px_0_rgba(255,255,255,0.3)]'
                    : 'border-white/12 bg-white/[0.03] hover:border-white/30 hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[15px] font-bold text-white">
                    {tier.name}
                  </span>
                  {tier.featured && (
                    <span className="font-mono text-[10px] tracking-[0.12em] text-zinc-300 uppercase">
                      Хит
                    </span>
                  )}
                </div>
                <div className="mt-1.5 font-mono text-[15px] font-semibold text-white tabular-nums">
                  {formatPriceRub(price)}
                </div>
                <p className="mt-1.5 text-xs leading-[1.45] text-zinc-400">
                  {tier.shortDesc}
                </p>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onConfirm(beat, selectedTierId)}
          className="h-12 w-full rounded-xl bg-white px-6 text-xs font-bold tracking-[0.12em] text-[#09090b] uppercase shadow-[0_10px_28px_rgba(255,255,255,0.14)] transition-all hover:-translate-y-0.5 hover:bg-zinc-100"
        >
          Добавить в корзину — {formatPriceRub(selectedPrice)}
        </button>
      </div>
    </div>
  );
}
