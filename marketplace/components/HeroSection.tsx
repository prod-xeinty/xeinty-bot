'use client';

import Image from 'next/image';
import xeintyLogo from '@/public/assets/aistudio/xeinty-logo_11baf69f.png';
import { ArrowDown } from 'lucide-react';
import { motion } from 'motion/react';

interface HeroSectionProps {
  beatCount: number;
  producerCount: number;
  onHoverCtaChange: (hovered: boolean) => void;
}

export default function HeroSection({
  beatCount,
  producerCount,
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
        <div className="mb-5 flex flex-col items-center">
          <Image
            src={xeintyLogo}
            alt="Логотип"
            width={68}
            height={68}
            priority
            referrerPolicy="no-referrer"
            className="h-14 w-14 md:h-[68px] md:w-[68px] object-contain drop-shadow-[0_0_24px_rgba(255,255,255,0.22)]"
          />
        </div>

        <h1 className="font-display text-[clamp(58px,11vw,148px)] leading-[0.92] font-normal tracking-[-0.012em] text-white uppercase [text-wrap:balance] drop-shadow-[0_18px_52px_rgba(0,0,0,0.85)]">
          Звук, а не шум.
        </h1>

        <p className="mt-8 max-w-2xl text-[17px] leading-[1.48] text-zinc-200/85 [text-wrap:balance] md:text-[20px]">
          Маркетплейс авторских битов.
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
    </section>
  );
}
