import type { StaticImageData } from 'next/image';
import obsidianImg from '@/src/assets/images/beat_obsidian_pulse_1795994445482.jpg';
import velvetImg from '@/src/assets/images/beat_velvet_shadow_1795994446568.jpg';
import thamesImg from '@/src/assets/images/beat_thames_ghost_1795994447354.jpg';
import neonImg from '@/src/assets/images/beat_neon_highway_1795994447785.jpg';
import dustImg from '@/src/assets/images/beat_dust_concrete_1795994448384.jpg';
import solarImg from '@/src/assets/images/beat_solar_drift_1795994449513.jpg';

export const BEAT_COVER_MAP: Record<string, StaticImageData> = {
  obsidian: obsidianImg,
  velvet: velvetImg,
  thames: thamesImg,
  neon: neonImg,
  dust: dustImg,
  solar: solarImg,
};
