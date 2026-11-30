'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import { Pause, Play, SkipBack, SkipForward, Volume2 } from 'lucide-react';
import { BEAT_COVER_MAP } from './beatCovers';
import { audioEngine } from '@/lib/audioEngine';
import { makeProceduralCoverDataUri } from '@/lib/coverArt';
import { formatTimecode } from '@/lib/marketplace';
import type { Beat, Producer } from '@/lib/types';

interface BottomPlayerProps {
  beat: Beat | null;
  producer: Producer | null;
  isPlaying: boolean;
  currentSec: number;
  durationSec: number;
  volume: number;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (ratio: number) => void;
  onVolumeChange: (v: number) => void;
  onOpenProducer: (producerId: string) => void;
  onBuy: (beatId: string) => void;
}

export default function BottomPlayer({
  beat,
  producer,
  isPlaying,
  currentSec,
  durationSec,
  volume,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onOpenProducer,
  onBuy,
}: BottomPlayerProps) {
  const visRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!beat) return;
    let raf = 0;
    const draw = () => {
      const canvas = visRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const bars = 14;
          const bw = 4;
          const gap = 3.5;
          for (let i = 0; i < bars; i++) {
            const raw = audioEngine.freqData[i * 2] ?? 0;
            const h = Math.max(4, (raw / 255) * canvas.height);
            ctx.fillStyle =
              i < 5 ? 'rgba(255, 255, 255, 0.96)' : 'rgba(212, 212, 216, 0.55)';
            ctx.fillRect(i * (bw + gap), canvas.height - h, bw, h);
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [beat]);

  if (!beat || !producer) return null;

  const ratio = durationSec > 0 ? Math.min(1, currentSec / durationSec) : 0;
  const staticCover = beat.coverKey ? BEAT_COVER_MAP[beat.coverKey] : undefined;

  return (
    <aside
      aria-label="Аудиоплеер"
      data-testid="bottom-player"
      className="glass-modal fixed right-3 bottom-3 left-3 z-50 mx-auto max-w-[1320px] rounded-2xl px-4 py-3 md:right-5 md:bottom-4 md:left-5 md:px-5"
    >
      <div className="grid grid-cols-[1fr_auto] items-center gap-4 md:grid-cols-[260px_1fr_240px]">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-zinc-900">
            {staticCover ? (
              <Image
                src={staticCover}
                alt={beat.title}
                fill
                sizes="44px"
                referrerPolicy="no-referrer"
                className="object-cover grayscale contrast-[1.08]"
              />
            ) : (
              <img
                src={makeProceduralCoverDataUri(beat)}
                alt={beat.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover grayscale"
              />
            )}
          </div>
          <div className="min-w-0">
            <p className="flex items-baseline gap-2 truncate text-sm font-bold text-white">
              <span className="truncate">{beat.title}</span>
              <span className="hidden shrink-0 font-mono text-[11px] font-normal text-zinc-400 sm:inline">
                {beat.bpm} BPM · {beat.key}
              </span>
            </p>
            <button
              type="button"
              onClick={() => onOpenProducer(producer.id)}
              className="truncate text-xs text-zinc-400 transition-colors hover:text-white hover:underline"
            >
              {producer.name}
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onPrev}
              aria-label="Предыдущий бит"
              className="grid h-8 w-8 place-items-center rounded-full text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <SkipBack className="h-4 w-4 fill-current" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Пауза' : 'Воспроизвести'}
              className="grid h-10 w-10 place-items-center rounded-full bg-white text-[#09090b] shadow-[0_6px_18px_rgba(255,255,255,0.22)] transition-transform hover:scale-105"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="ml-0.5 h-4 w-4 fill-current" />
              )}
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label="Следующий бит"
              className="grid h-8 w-8 place-items-center rounded-full text-zinc-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>
          </div>

          <div className="hidden w-full max-w-[480px] items-center gap-2.5 md:flex">
            <span className="min-w-[34px] font-mono text-[11px] text-zinc-400 tabular-nums">
              {formatTimecode(currentSec)}
            </span>
            <button
              type="button"
              aria-label="Позиция воспроизведения"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                onSeek((e.clientX - rect.left) / Math.max(rect.width, 1));
              }}
              className="relative h-1.5 flex-1 overflow-hidden rounded-full bg-white/16"
            >
              <span
                style={{ width: `${(ratio * 100).toFixed(1)}%` }}
                className="absolute inset-y-0 left-0 rounded-full bg-white"
              />
            </button>
            <span className="min-w-[34px] font-mono text-[11px] text-zinc-400 tabular-nums">
              {formatTimecode(durationSec)}
            </span>
          </div>
        </div>

        <div className="hidden items-center justify-end gap-3 md:flex">
          <canvas
            ref={visRef}
            width={108}
            height={44}
            aria-hidden="true"
            className="h-6 w-[54px]"
          />
          <div className="flex items-center gap-1.5">
            <Volume2 className="h-4 w-4 text-zinc-400" strokeWidth={1.6} />
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={volume}
              onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
              aria-label="Громкость плеера"
              className="w-16 cursor-pointer accent-white"
            />
          </div>
          <button
            type="button"
            onClick={() => onBuy(beat.id)}
            className="inline-flex h-9 items-center rounded-xl bg-white px-4 text-xs font-bold tracking-[0.08em] text-[#09090b] uppercase whitespace-nowrap shrink-0 transition-colors hover:bg-zinc-200"
          >
            Купить
          </button>
        </div>
      </div>
    </aside>
  );
}
