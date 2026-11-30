'use client';

import Image from 'next/image';
import xeintyLogo from '@/public/assets/aistudio/xeinty-logo_11baf69f.png';
import { Check } from 'lucide-react';
import { handleGlassTiltLeave, handleGlassTiltMove } from '@/lib/glassMotion';
import type { Producer } from '@/lib/types';

interface ProducerCardProps {
  producer: Producer;
  beatCount: number;
  onOpen: (producerId: string) => void;
}

export default function ProducerCard({
  producer,
  beatCount,
  onOpen,
}: ProducerCardProps) {
  const isXeinty = producer.id === 'xeinty';

  return (
    <button
      type="button"
      onClick={() => onOpen(producer.id)}
      onPointerMove={(e) => handleGlassTiltMove(e, 3.6)}
      onPointerLeave={handleGlassTiltLeave}
      className="glass-panel glass-card-fx flex w-full flex-col gap-4 rounded-2xl p-6 text-left"
    >
      <div className="flex items-center gap-3.5">
        {isXeinty ? (
          <div className="glass-control grid h-14 w-14 shrink-0 place-items-center rounded-full p-2">
            <Image
              src={xeintyLogo}
              alt="XEINTY"
              width={36}
              height={36}
              referrerPolicy="no-referrer"
              className="h-9 w-9 object-contain"
            />
          </div>
        ) : (
          <div
            aria-hidden="true"
            style={{
              background: `linear-gradient(135deg, ${producer.accentFrom}, ${producer.accentTo})`,
            }}
            className="grid h-14 w-14 shrink-0 place-items-center rounded-full border border-white/20 font-display text-xl tracking-[0.04em] text-white"
          >
            {producer.name.slice(0, 2)}
          </div>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[17px] font-bold text-white">
            <span className="truncate">{producer.name}</span>
            {producer.verified && (
              <span className="inline-grid h-4 w-4 shrink-0 place-items-center rounded-full bg-white text-[#09090b]">
                <Check className="h-2.5 w-2.5" strokeWidth={3} />
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">{producer.city}</p>
        </div>
      </div>

      <p className="text-[13.5px] leading-[1.55] text-zinc-300/85">
        {producer.bio}
      </p>

      <div className="mt-auto grid grid-cols-3 gap-2 border-t border-white/10 pt-3.5 font-mono tabular-nums">
        <div>
          <strong className="block text-sm font-semibold text-white">
            {beatCount}
          </strong>
          <span className="text-[10.5px] text-zinc-500 uppercase">Битов</span>
        </div>
        <div>
          <strong className="block text-sm font-semibold text-white">
            {producer.plays}
          </strong>
          <span className="text-[10.5px] text-zinc-500 uppercase">Стримов</span>
        </div>
        <div>
          <strong className="block text-sm font-semibold text-white">
            {producer.followers}
          </strong>
          <span className="text-[10.5px] text-zinc-500 uppercase">
            Фолловеров
          </span>
        </div>
      </div>
    </button>
  );
}
