import type { Beat } from './types';

export function getBeatWaveformBars(beat: Beat, barCount = 32): number[] {
  const seed = beat.title.charCodeAt(0) + beat.bpm * 7;
  return Array.from({ length: barCount }, (_, i) => {
    const wave =
      Math.sin((i / barCount) * Math.PI * 3.2 + seed * 0.13) * 0.45 + 0.55;
    const detail = ((beat.bpm * (i + 5) * 13 + seed) % 42) / 100;
    return Math.round(Math.min(98, Math.max(20, (wave * 0.65 + detail) * 100)));
  });
}

export function makeProceduralCoverDataUri(beat: Beat): string {
  const [c1, c2, c3] = beat.palette;
  let bars = '';
  for (let i = 0; i < 24; i++) {
    const h = 18 + ((beat.bpm * (i + 3) * 19 + beat.title.charCodeAt(0)) % 68);
    bars += `<rect x="${22 + i * 15}" y="${178 - h}" width="6" height="${h}" rx="3" fill="${c1}" opacity="${(0.18 + (i % 4) * 0.14).toFixed(2)}"/>`;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">
    <defs>
      <radialGradient id="g" cx="28%" cy="24%" r="82%">
        <stop offset="0%" stop-color="${c1}" stop-opacity="0.32"/>
        <stop offset="52%" stop-color="${c2}" stop-opacity="0.94"/>
        <stop offset="100%" stop-color="${c3}"/>
      </radialGradient>
    </defs>
    <rect width="400" height="300" fill="url(#g)"/>
    <circle cx="310" cy="82" r="94" fill="none" stroke="#ffffff" stroke-opacity="0.14" stroke-width="1"/>
    <circle cx="310" cy="82" r="56" fill="none" stroke="${c1}" stroke-opacity="0.3" stroke-width="1.2"/>
    <line x1="22" y1="212" x2="378" y2="212" stroke="#ffffff" stroke-opacity="0.14" stroke-width="1"/>
    ${bars}
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
