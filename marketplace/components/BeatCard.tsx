'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Check, Heart, Pause, Play } from 'lucide-react';
import { BEAT_COVER_MAP } from './beatCovers';
import { getBeatWaveformBars, makeProceduralCoverDataUri } from '@/lib/coverArt';
import { handleGlassTiltLeave, handleGlassTiltMove } from '@/lib/glassMotion';
import { formatPriceRub } from '@/lib/marketplace';
import type { Beat, Producer } from '@/lib/types';

interface BeatCardProps {
  beat: Beat;
  href?: string;
  producer: Producer;
  isCurrent: boolean;
  isPlaying: boolean;
  progressRatio: number;
  onPlayToggle: (beat: Beat) => void;
  onSeek: (beat: Beat, ratio: number) => void;
  onToggleLike: (beatId: string) => void;
  onOpenProducer: (producerId: string) => void;
  onBuy: (beatId: string) => void;
}

export default function BeatCard({
  beat,
  href,
  producer,
  isCurrent,
  isPlaying,
  progressRatio,
  onPlayToggle,
  onSeek,
  onToggleLike,
  onOpenProducer,
  onBuy,
}: BeatCardProps) {
  const staticCover = beat.coverKey ? BEAT_COVER_MAP[beat.coverKey] : undefined;
  const waveBars = getBeatWaveformBars(beat, 30);
  const activeCount = isCurrent ? Math.floor(progressRatio * waveBars.length) : -1;

  return (
    <article
      data-testid={`beat-card-${beat.id}`}
      onPointerMove={(e) => handleGlassTiltMove(e, 3.2)}
      onPointerLeave={handleGlassTiltLeave}
      className={`glass-panel glass-card-fx group flex flex-col rounded-2xl ${
        isCurrent && isPlaying
          ? '!border-white/55 shadow-[0_20px_54px_rgba(255,255,255,0.12)]'
          : ''
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-zinc-950">
        {staticCover ? (
          <Image
            src={staticCover}
            alt={`Обложка бита ${beat.title}`}
            fill
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            referrerPolicy="no-referrer"
            className="object-cover grayscale contrast-[1.1] brightness-[0.9] transition-all duration-500 group-hover:scale-105 group-hover:brightness-100"
          />
        ) : (
          <img
            src={makeProceduralCoverDataUri(beat)}
            alt={`Обложка бита ${beat.title}`}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover grayscale transition-transform duration-500 group-hover:scale-105"
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#08080a]/90 via-[#08080a]/25 to-transparent" />

        <div className="absolute inset-0 flex items-center justify-center">
          <button
            type="button"
            onClick={() => onPlayToggle(beat)}
            aria-label={
              isCurrent && isPlaying
                ? `Пауза: ${beat.title}`
                : `Слушать: ${beat.title}`
            }
            className={`grid h-14 w-14 place-items-center rounded-full shadow-[0_12px_30px_rgba(0,0,0,0.65)] transition-transform duration-200 hover:scale-105 ${
              isCurrent && isPlaying
                ? 'bg-white text-[#09090b] ring-4 ring-white/25'
                : 'bg-white/92 text-[#09090b] hover:bg-white'
            }`}
          >
            {isCurrent && isPlaying ? (
              <Pause className="h-5 w-5 fill-current" />
            ) : (
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            )}
          </button>
        </div>

        <div className="pointer-events-none absolute right-4 bottom-3 left-4 flex items-center justify-between font-mono text-[11px] tracking-[0.12em] text-white/82 uppercase">
          <span>
            {beat.genre} · {beat.bpm} BPM · {beat.key}
          </span>
          {beat.hot && <span className="text-white">Featured</span>}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3.5 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[17px] font-bold tracking-[-0.01em] text-white">
              {href ? <Link href={href} className="hover:underline underline-offset-4">{beat.title}</Link> : beat.title}
            </h3>
            <button
              type="button"
              onClick={() => onOpenProducer(producer.id)}
              className="mt-1 inline-flex items-center gap-1.5 text-[13px] text-zinc-400 transition-colors hover:text-white hover:underline underline-offset-4"
            >
              <span>{producer.name}</span>
              {producer.verified && (
                <span
                  title="Верифицированный продюсер"
                  className="inline-grid h-3.5 w-3.5 place-items-center rounded-full bg-white text-[#09090b]"
                >
                  <Check className="h-2.5 w-2.5" strokeWidth={3} />
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => onToggleLike(beat.id)}
            aria-pressed={beat.liked}
            aria-label={`Лайкнуть ${beat.title} (${beat.likes})`}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-2 font-mono text-xs tabular-nums transition-colors ${
              beat.liked ? 'text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 ${beat.liked ? 'fill-current' : ''}`}
            />
            <span>{beat.likes}</span>
          </button>
        </div>

        <button
          type="button"
          aria-label={`Перемотать трек ${beat.title}`}
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = (e.clientX - rect.left) / Math.max(rect.width, 1);
            onSeek(beat, ratio);
          }}
          className="flex h-7 w-full items-center gap-[2.5px] py-0.5 text-left"
        >
          {waveBars.map((heightPct, i) => (
            <span
              key={i}
              style={{ height: `${heightPct}%` }}
              className={`flex-1 rounded-full transition-colors duration-150 ${
                i <= activeCount
                  ? 'bg-white'
                  : 'bg-white/20 group-hover:bg-white/32'
              }`}
            />
          ))}
        </button>

        <p className="truncate font-mono text-[11.5px] text-zinc-500">
          {beat.tags.slice(0, 3).map((tag, idx) => (
            <span key={tag}>
              {idx > 0 && ' · '}#{tag}
            </span>
          ))}
        </p>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-white/10 pt-3.5">
          <div>
            <span className="block text-[10.5px] tracking-[0.08em] text-zinc-500 uppercase">
              Лицензия от
            </span>
            <strong className="font-mono text-[16px] font-semibold text-white tabular-nums">
              {formatPriceRub(beat.price)}
            </strong>
          </div>

          <button
            type="button"
            onClick={() => onBuy(beat.id)}
            aria-label={`Купить лицензию на ${beat.title}`}
            className="inline-flex h-10 items-center rounded-xl bg-white px-5 text-xs font-bold tracking-[0.08em] text-[#09090b] uppercase whitespace-nowrap shrink-0 transition-transform duration-200 hover:-translate-y-0.5 hover:bg-zinc-100"
          >
            Купить
          </button>
        </div>
      </div>
    </article>
  );
}
