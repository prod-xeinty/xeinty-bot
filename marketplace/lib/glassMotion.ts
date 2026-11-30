import type React from 'react';

export function handleGlassTiltMove(
  e: React.PointerEvent<HTMLElement>,
  maxDeg = 3.5,
): void {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  const nx = (e.clientX - rect.left) / rect.width - 0.5;
  const ny = (e.clientY - rect.top) / rect.height - 0.5;
  const rx = (-ny * maxDeg * 2).toFixed(2);
  const ry = (nx * maxDeg * 2).toFixed(2);
  el.style.setProperty('--rx', `${rx}deg`);
  el.style.setProperty('--ry', `${ry}deg`);
}

export function handleGlassTiltLeave(
  e: React.PointerEvent<HTMLElement>,
): void {
  const el = e.currentTarget;
  el.style.setProperty('--rx', '0deg');
  el.style.setProperty('--ry', '0deg');
}
