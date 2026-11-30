'use client';

import Image from 'next/image';
import xeintyLogo from '@/public/assets/aistudio/xeinty-logo_11baf69f.png';
import { ArrowDown, Volume2, VolumeX } from 'lucide-react';
import { motion } from 'motion/react';

interface HeroSectionProps {
  beatCount: number;
  producerCount: number;
  ambientOn: boolean;
  isPlayerOpen: boolean;
  onToggleAmbient: () => void;
  onHoverCtaChange: (hovered: boolean) => void;
}

export default function HeroSection({
  beatCount,
  producerCount,
  ambientOn,
  isPlayerOpen,
  onToggleAmbient,
  onHoverCtaChange,
}: HeroSectionProps) {
  return (
    <section
      id="hero"
      className="relative flex min-h-screen flex-col items-center justify-center px-6 pt-24 pb-28"
    >
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="flex max-w-5xl -translate-y-2 flex-col items-center text-center"
      >
        <div className="mb-5 flex flex-col items-center gap-3">
          <Image
            src={xeintyLogo}
            alt="Логотип"
            width={68}
            height={68}
            priority
            referrerPolicy="no-referrer"
            className="h-14 w-14 md:h-[68px] md:w-[68px] object-contain drop-shadow-[0_0_24px_rgba(255,255,255,0.22)]"
          />
          <p className="font-mono text-xs tracking-[0.22em] text-white/65 uppercase">
            Beat Marketplace
          </p>
        </div>

        <h1 className="font-display text-[clamp(58px,11vw,148px)] leading-[0.92] font-normal tracking-[-0.012em] text-white uppercase [text-wrap:balance] drop-shadow-[0_18px_52px_rgba(0,0,0,0.85)]">
          Звук, а не шум.
        </h1>

        <p className="mt-8 max-w-2xl text-[17px] leading-[1.48] text-zinc-200/85 [text-wrap:balance] md:text-[20px]">
          Монохромный маркетплейс авторских битов.
          <br />
          Находи звук и забирай лицензию напрямую от продюсера.
        </p>

        <div className="mt-9">
          <a
            href="#catalog"
            aria-label="Перейти к каталогу битов"
            onPointerEnter={() => onHoverCtaChange(true)}
            onPointerLeave={() => onHoverCtaChange(false)}
            onFocus={() => onHoverCtaChange(true)}
            onBlur={() => onHoverCtaChange(false)}
            className="glass-control grid h-14 w-14 md:h-[60px] md:w-[60px] place-items-center rounded-full text-white transition-all duration-300 hover:scale-105 hover:bg-white hover:text-[#09090b]"
          >
            <ArrowDown className="h-[22px] w-[22px]" strokeWidth={1.6} />
          </a>
        </div>

        <div className="mt-11 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 font-mono text-xs tracking-[0.12em] text-zinc-400 uppercase tabular-nums">
          <span>
            <strong className="mr-1.5 text-sm font-semibold text-white">
              {beatCount}
            </strong>
            битов в каталоге
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-white/25">
            ·
          </span>
          <span>
            <strong className="mr-1.5 text-sm font-semibold text-white">
              {producerCount}
            </strong>
            продюсера
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-white/25">
            ·
          </span>
          <span>
            <strong className="mr-1.5 text-sm font-semibold text-white">
              WAV / Stems
            </strong>
            мгновенная лицензия
          </span>
        </div>
      </motion.div>

      <div
        className={`absolute right-5 left-5 flex items-center justify-center gap-4 text-[11.5px] font-medium tracking-[0.16em] text-white/80 uppercase md:right-11 md:bottom-10 md:left-auto md:justify-end ${
          isPlayerOpen ? 'bottom-24' : 'bottom-8'
        }`}
      >
        <span>Скролль к витрине</span>
        <span aria-hidden="true" className="block h-6 w-px bg-white/30" />
        <button
          type="button"
          onClick={onToggleAmbient}
          aria-pressed={ambientOn}
          aria-label={
            ambientOn
              ? 'Выключить ночной эмбиент-синт'
              : 'Включить ночной эмбиент-синт'
          }
          title={
            ambientOn
              ? 'Выключить ночной эмбиент-синт'
              : 'Включить ночной эмбиент-синт'
          }
          className="glass-control grid h-9 w-9 place-items-center rounded-full text-white transition-colors duration-200 hover:border-white/50 hover:bg-white/15"
        >
          {ambientOn ? (
            <Volume2 className="h-4 w-4 text-white" strokeWidth={1.8} />
          ) : (
            <VolumeX className="h-4 w-4 text-white/75" strokeWidth={1.6} />
          )}
        </button>
      </div>
    </section>
  );
}
