'use client';

import { useState } from 'react';
import { Upload, X } from 'lucide-react';
import { BEAT_GENRES } from '@/lib/data';
import { validateUploadBeatInput } from '@/lib/marketplace';
import type {
  BeatGenre,
  Producer,
  UploadBeatInput,
  ValidationResult,
} from '@/lib/types';

interface UploadBeatModalProps {
  open: boolean;
  producers: Producer[];
  onClose: () => void;
  onPublish: (input: UploadBeatInput) => void;
}

export default function UploadBeatModal({
  open,
  producers,
  onClose,
  onPublish,
}: UploadBeatModalProps) {
  const [title, setTitle] = useState('');
  const [producer, setProducer] = useState('');
  const [genre, setGenre] = useState<BeatGenre>('Trap');
  const [bpm, setBpm] = useState('140');
  const [musicalKey, setMusicalKey] = useState('F# minor');
  const [price, setPrice] = useState('2900');
  const [tagsRaw, setTagsRaw] = useState('dark, monochrome, 808');
  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | undefined>(undefined);
  const [errors, setErrors] = useState<ValidationResult['errors']>({});

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: UploadBeatInput = {
      title,
      producer,
      genre,
      bpm: Number(bpm),
      key: musicalKey,
      price: Number(price),
      tagsRaw,
      audioUrl,
    };

    const result = validateUploadBeatInput(payload);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    setErrors({});
    onPublish(payload);
    setTitle('');
    setProducer('');
    setGenre('Trap');
    setBpm('140');
    setMusicalKey('F# minor');
    setPrice('2900');
    setTagsRaw('dark, monochrome, 808');
    setAudioFileName(null);
    setAudioUrl(undefined);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="upload-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-80 flex items-center justify-center bg-black/80 p-5"
    >
      <div className="glass-modal max-h-[90vh] w-full max-w-[660px] overflow-y-auto rounded-2xl p-7">
        <div className="mb-5 flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <p className="font-mono text-[11px] tracking-[0.16em] text-zinc-400 uppercase">
              Кабинет продюсера
            </p>
            <h3
              id="upload-modal-title"
              className="mt-1 font-display text-3xl font-normal tracking-[0.02em] text-white uppercase"
            >
              Загрузить новый бит
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно загрузки бита"
            className="glass-control grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white transition-colors hover:border-white/40 hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="upload-title"
              className="text-xs tracking-[0.08em] text-zinc-400 uppercase"
            >
              Название бита
            </label>
            <input
              id="upload-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: STATIC PULSE"
              className="h-11 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-white"
            />
            {errors.title && (
              <span className="border-l-2 border-white/70 pl-2 text-xs text-zinc-200">
                {errors.title}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="upload-producer"
              className="text-xs tracking-[0.08em] text-zinc-400 uppercase"
            >
              Продюсер (никнейм)
            </label>
            <input
              id="upload-producer"
              list="producer-suggestions"
              value={producer}
              onChange={(e) => setProducer(e.target.value)}
              placeholder="XEINTY"
              className="h-11 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:border-white"
            />
            <datalist id="producer-suggestions">
              {producers.map((p) => (
                <option key={p.id} value={p.name} />
              ))}
            </datalist>
            {errors.producer && (
              <span className="border-l-2 border-white/70 pl-2 text-xs text-zinc-200">
                {errors.producer}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="upload-genre"
              className="text-xs tracking-[0.08em] text-zinc-400 uppercase"
            >
              Жанр
            </label>
            <select
              id="upload-genre"
              value={genre}
              onChange={(e) => setGenre(e.target.value as BeatGenre)}
              className="h-11 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 text-sm text-white focus:border-white"
            >
              {BEAT_GENRES.map((g) => (
                <option key={g} value={g} className="bg-[#0e0e11]">
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="upload-bpm"
              className="text-xs tracking-[0.08em] text-zinc-400 uppercase"
            >
              BPM
            </label>
            <input
              id="upload-bpm"
              type="number"
              min={60}
              max={210}
              value={bpm}
              onChange={(e) => setBpm(e.target.value)}
              className="h-11 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 font-mono text-sm text-white focus:border-white"
            />
            {errors.bpm && (
              <span className="border-l-2 border-white/70 pl-2 text-xs text-zinc-200">
                {errors.bpm}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="upload-key"
              className="text-xs tracking-[0.08em] text-zinc-400 uppercase"
            >
              Тональность (Key)
            </label>
            <input
              id="upload-key"
              value={musicalKey}
              onChange={(e) => setMusicalKey(e.target.value)}
              placeholder="F# minor, Cm, Am..."
              className="h-11 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 font-mono text-sm text-white focus:border-white"
            />
            {errors.key && (
              <span className="border-l-2 border-white/70 pl-2 text-xs text-zinc-200">
                {errors.key}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="upload-price"
              className="text-xs tracking-[0.08em] text-zinc-400 uppercase"
            >
              Базовая цена MP3 (₽)
            </label>
            <input
              id="upload-price"
              type="number"
              min={500}
              step={100}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="h-11 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 font-mono text-sm text-white focus:border-white"
            />
            {errors.price && (
              <span className="border-l-2 border-white/70 pl-2 text-xs text-zinc-200">
                {errors.price}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <label
              htmlFor="upload-tags"
              className="text-xs tracking-[0.08em] text-zinc-400 uppercase"
            >
              Теги настроения (через запятую)
            </label>
            <input
              id="upload-tags"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              placeholder="dark, chrome, 808"
              className="h-11 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 text-sm text-white focus:border-white"
            />
          </div>

          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <span className="text-xs tracking-[0.08em] text-zinc-400 uppercase">
              Аудиофайл (опционально)
            </span>
            <label className="flex cursor-pointer items-center justify-center gap-2.5 rounded-xl border border-dashed border-white/25 bg-white/[0.03] px-4 py-4 text-center text-xs text-zinc-300 transition-colors hover:border-white/60 hover:bg-white/[0.06] hover:text-white">
              <Upload className="h-4 w-4 shrink-0 text-white" />
              <input
                type="file"
                accept="audio/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setAudioFileName(file.name);
                    setAudioUrl(URL.createObjectURL(file));
                  }
                }}
              />
              <span>
                {audioFileName
                  ? `Прикреплён файл: ${audioFileName}`
                  : 'Нажмите, чтобы прикрепить MP3 / WAV (иначе подключится встроенный синт-превью)'}
              </span>
            </label>
          </div>

          <div className="mt-2 sm:col-span-2">
            <button
              type="submit"
              className="h-12 w-full rounded-xl bg-white px-6 text-xs font-bold tracking-[0.12em] text-[#09090b] uppercase shadow-[0_10px_28px_rgba(255,255,255,0.14)] transition-all hover:-translate-y-0.5 hover:bg-zinc-100"
            >
              Опубликовать на витрину
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
