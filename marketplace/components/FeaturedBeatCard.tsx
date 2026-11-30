'use client';

import Image from 'next/image';
import { Pause, Play } from 'lucide-react';
import { BEAT_COVER_MAP } from './beatCovers';
import { getBeatWaveformBars, makeProceduralCoverDataUri } from '@/lib/coverArt';
import { handleGlassTiltLeave, handleGlassTiltMove } from '@/lib/glassMotion';
import { formatPriceRub } from '@/lib/marketplace';
import type { Beat, Producer } from '@/lib/types';

interface FeaturedBeatCardProps {
  beat: Beat;
  producer: Producer;
  isCurrent: boolean;
  isPlaying: boolean;
  progressRatio: number;
  onPlayToggle: (beat: Beat) => void;
  onSeek: (beat: Beat, ratio: number) => void;
  onOpenProducer: (producerId: string) => void;
  onBuy: (beatId: string) => void;
}

export default function FeaturedBeatCard({
  beat,
  producer,
  isCurrent,
  isPlaying,
  progressRatio,
  onPlayToggle,
  onSeek,
  onOpenProducer,
  onBuy,
}: FeaturedBeatCardProps) {
  const staticCover = beat.coverKey ? BEAT_COVER_MAP[beat.coverKey] : undefined;
  const waveBars = getBeatWaveformBars(beat, 44);
  const activeCount = isCurrent ? Math.floor(progressRatio * waveBars.length) : -1;

  return (
    <div
      data-testid="featured-beat-card"
      onPointerMove={(e) => handleGlassTiltMove(e, 1.4)}
      onPointerLeave={handleGlassTiltLeave}
      className="glass-frosted-light glass-card-fx-light mb-8 rounded-[26px] p-5 text-[#0b0b0d] md:p-7"
    >
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        <div className="relative aspect-square w-full shrink-0 overflow-hidden rounded-2xl border border-black/10 bg-zinc-900 shadow-[0_14px_34px_rgba(0,0,0,0.22)] sm:h-44 sm:w-44 md:h-48 md:w-48">
          {staticCover ? (
            <Image
              src={staticCover}
              alt={`Обложка бита ${beat.title}`}
              fill
              sizes="192px"
              referrerPolicy="no-referrer"
              className="object-cover grayscale contrast-[1.12]"
            />
          ) : (
            <img
              src={makeProceduralCoverDataUri(beat)}
              alt={`Обложка бита ${beat.title}`}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover grayscale"
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium tracking-[0.06em] text-zinc-500">
            Featured beat
          </p>
          <h3 className="mt-1 font-display text-4xl font-semibold tracking-[-0.01em] text-[#0b0b0d] uppercase md:text-[46px] md:leading-none">
            {beat.title}
          </h3>
          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-zinc-600">
            <button
              type="button"
              onClick={() => onOpenProducer(producer.id)}
              className="font-medium text-zinc-800 transition-colors hover:text-black hover:underline underline-offset-4"
            >
              prod. {producer.name.toLowerCase()}
            </button>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[13px] tabular-nums">
              {beat.bpm} BPM
            </span>
            <span aria-hidden="true">·</span>
            <span>{beat.key}</span>
          </div>

          <button
            type="button"
            aria-label={`Перемотать featured-бит ${beat.title}`}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = (e.clientX - rect.left) / Math.max(rect.width, 1);
              onSeek(beat, ratio);
            }}
            className="mt-5 flex h-12 w-full max-w-md items-center gap-[3px] py-1 text-left"
          >
            {waveBars.map((heightPct, i) => (
              <span
                key={i}
                style={{ height: `${heightPct}%` }}
                className={`flex-1 rounded-full transition-colors duration-150 ${
                  i <= activeCount ? 'bg-[#0b0b0d]' : 'bg-zinc-900/35 hover:bg-zinc-900/60'
                }`}
              />
            ))}
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-black/10 pt-5">
        <p className="font-mono text-xs text-zinc-500">
          {beat.tags.map((t, idx) => (
            <span key={t}>
              {idx > 0 && ' · '}#{t}
            </span>
          ))}
        </p>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onPlayToggle(beat)}
            aria-label={
              isCurrent && isPlaying
                ? `Пауза featured-бита ${beat.title}`
                : `Preview featured-бита ${beat.title}`
            }
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-black/12 bg-white/80 px-5 text-sm font-semibold text-[#0b0b0d] shadow-[inset_0_1px_0_rgba(255,255,255,1),0_4px_12px_rgba(0,0,0,0.06)] transition-all duration-200 hover:bg-white"
          >
            {isCurrent && isPlaying ? (
              <>
                <Pause className="h-4 w-4 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>Preview</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onBuy(beat.id)}
            aria-label={`Купить лицензию на featured-бит ${beat.title}`}
            className="inline-flex h-11 items-center rounded-xl bg-[#111114] px-6 font-mono text-sm font-semibold text-white shadow-[0_10px_24px_rgba(0,0,0,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-black tabular-nums"
          >
            Лицензия · {formatPriceRub(beat.price)}
          </button>
        </div>
      </div>
    </div>
  );
}
