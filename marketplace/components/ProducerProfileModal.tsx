'use client';

import Image from 'next/image';
import xeintyLogo from '@/public/assets/aistudio/xeinty-logo_11baf69f.png';
import { Check, Pause, Play, X } from 'lucide-react';
import { formatPriceRub } from '@/lib/marketplace';
import type { Beat, Producer } from '@/lib/types';

interface ProducerProfileModalProps {
  producer: Producer | null;
  beats: Beat[];
  currentBeatId: string | null;
  isPlaying: boolean;
  onClose: () => void;
  onToggleFollow: (producerId: string) => void;
  onPlayBeat: (beat: Beat) => void;
  onBuyBeat: (beatId: string) => void;
}

export default function ProducerProfileModal({
  producer,
  beats,
  currentBeatId,
  isPlaying,
  onClose,
  onToggleFollow,
  onPlayBeat,
  onBuyBeat,
}: ProducerProfileModalProps) {
  if (!producer) return null;

  const isXeinty = producer.id === 'xeinty';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="producer-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-80 flex items-center justify-center bg-black/80 p-5"
    >
      <div className="glass-modal max-h-[90vh] w-full max-w-[680px] overflow-y-auto rounded-2xl p-7">
        <div className="mb-5 flex items-center justify-between gap-4 border-b border-white/10 pb-4">
          <h3
            id="producer-modal-title"
            className="font-display text-3xl font-normal tracking-[0.03em] text-white uppercase"
          >
            {producer.name}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть профиль продюсера"
            className="glass-control grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white transition-colors hover:border-white/40 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/12 bg-white/[0.04] p-5">
          <div className="flex items-center gap-4">
            {isXeinty ? (
              <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full border border-white/25 bg-black/75 p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
                <Image
                  src={xeintyLogo}
                  alt="XEINTY"
                  width={48}
                  height={48}
                  referrerPolicy="no-referrer"
                  className="h-11 w-11 object-contain"
                />
              </div>
            ) : (
              <div
                aria-hidden="true"
                style={{
                  background: `linear-gradient(135deg, ${producer.accentFrom}, ${producer.accentTo})`,
                }}
                className="grid h-16 w-16 shrink-0 place-items-center rounded-full border border-white/25 font-display text-2xl text-white"
              >
                {producer.name.slice(0, 2)}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 text-lg font-bold text-white">
                <span>{producer.name}</span>
                {producer.verified && (
                  <span className="inline-grid h-4 w-4 place-items-center rounded-full bg-white text-[#09090b]">
                    <Check className="h-2.5 w-2.5" strokeWidth={3} />
                  </span>
                )}
              </div>
              <p className="mt-0.5 font-mono text-xs text-zinc-400 tabular-nums">
                {producer.city} · {producer.sales} продаж · {producer.plays}{' '}
                стримов · {producer.followers} фолловеров
              </p>
              <p className="mt-2 font-mono text-[11.5px] text-zinc-300">
                Сетап: {producer.daw.join(' · ')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleFollow(producer.id)}
            aria-pressed={producer.followed}
            className={`inline-flex h-10 items-center rounded-xl px-5 text-xs font-semibold tracking-[0.1em] uppercase whitespace-nowrap shrink-0 transition-colors ${
              producer.followed
                ? 'border border-white/45 bg-white/12 text-white'
                : 'bg-white text-[#09090b] hover:bg-zinc-200'
            }`}
          >
            {producer.followed ? 'Вы подписаны' : 'Подписаться'}
          </button>
        </div>

        <p className="mb-6 text-sm leading-[1.6] text-zinc-300">
          {producer.bio}
        </p>

        <p className="mb-3 font-mono text-[11.5px] tracking-[0.16em] text-zinc-400 uppercase">
          Биты продюсера ({beats.length})
        </p>

        <div className="flex flex-col gap-2.5">
          {beats.map((b) => {
            const playingThis = currentBeatId === b.id && isPlaying;
            return (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onPlayBeat(b)}
                    aria-label={
                      playingThis ? `Пауза ${b.title}` : `Слушать ${b.title}`
                    }
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition-all ${
                      playingThis
                        ? 'bg-white text-[#09090b] shadow-[0_0_20px_rgba(255,255,255,0.35)]'
                        : 'bg-white/90 text-[#09090b] hover:bg-white'
                    }`}
                  >
                    {playingThis ? (
                      <Pause className="h-4 w-4 fill-current" />
                    ) : (
                      <Play className="ml-0.5 h-4 w-4 fill-current" />
                    )}
                  </button>
                  <div>
                    <div className="text-sm font-bold text-white">
                      {b.title}
                    </div>
                    <div className="font-mono text-xs text-zinc-400">
                      {b.genre} · {b.bpm} BPM · {b.key}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm text-white tabular-nums">
                    {formatPriceRub(b.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBuyBeat(b.id);
                    }}
                    className="inline-flex h-9 items-center rounded-xl bg-white px-4 text-xs font-bold tracking-[0.08em] text-[#09090b] uppercase hover:bg-zinc-200"
                  >
                    Купить
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
