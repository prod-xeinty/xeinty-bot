import { PROMO_CODE_VALID, PROMO_DISCOUNT_RATE } from './data';
import type {
  Beat,
  BeatFilterState,
  BeatGenre,
  CartItem,
  Producer,
  SynthStyle,
  UploadBeatInput,
  ValidationResult,
} from './types';

export function formatPriceRub(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formatted} ₽`;
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function calculateLicensePrice(basePrice: number, multiplier: number): number {
  return Math.round((basePrice * multiplier) / 100) * 100;
}

export function isPromoCodeValid(code: string): boolean {
  const normalized = code.trim().toUpperCase();
  return normalized === PROMO_CODE_VALID || normalized === 'NOCTURNE20';
}

export function calculateCartTotals(
  items: CartItem[],
  promoApplied: boolean,
): { subtotal: number; discount: number; total: number } {
  const subtotal = items.reduce((sum, item) => sum + item.price, 0);
  const discount = promoApplied ? Math.round(subtotal * PROMO_DISCOUNT_RATE) : 0;
  const total = Math.max(0, subtotal - discount);
  return { subtotal, discount, total };
}

export function filterAndSortBeats(
  beats: Beat[],
  producers: Producer[],
  filter: BeatFilterState,
): Beat[] {
  const producerMap = new Map(producers.map((p) => [p.id, p]));
  const query = filter.search.trim().toLowerCase();

  const filtered = beats.filter((beat) => {
    const matchesGenre = filter.genre === 'Все' || beat.genre === filter.genre;
    if (!matchesGenre) return false;
    if (!query) return true;

    const producer = producerMap.get(beat.producerId);
    const producerName = producer ? producer.name.toLowerCase() : '';
    return (
      beat.title.toLowerCase().includes(query) ||
      beat.genre.toLowerCase().includes(query) ||
      beat.key.toLowerCase().includes(query) ||
      String(beat.bpm).includes(query) ||
      producerName.includes(query) ||
      beat.tags.some((tag) => tag.toLowerCase().includes(query))
    );
  });

  const sorted = [...filtered];
  switch (filter.sort) {
    case 'popular':
      sorted.sort((a, b) => b.likes - a.likes);
      break;
    case 'newest':
      sorted.sort((a, b) => b.createdAt - a.createdAt);
      break;
    case 'priceAsc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'bpmDesc':
      sorted.sort((a, b) => b.bpm - a.bpm);
      break;
  }
  return sorted;
}

export function validateUploadBeatInput(input: UploadBeatInput): ValidationResult {
  const errors: ValidationResult['errors'] = {};

  if (!input.title.trim() || input.title.trim().length < 2) {
    errors.title = 'Укажите название бита (минимум 2 символа)';
  }
  if (!input.producer.trim() || input.producer.trim().length < 2) {
    errors.producer = 'Укажите никнейм продюсера';
  }
  if (!Number.isFinite(input.bpm) || input.bpm < 60 || input.bpm > 210) {
    errors.bpm = 'BPM должен быть от 60 до 210';
  }
  if (!input.key.trim()) {
    errors.key = 'Укажите тональность (например, F#m)';
  }
  if (!Number.isFinite(input.price) || input.price < 500) {
    errors.price = 'Минимальная цена — 500 ₽';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

const GENRE_STYLE_MAP: Record<BeatGenre, SynthStyle> = {
  Trap: 'trap',
  Drill: 'drill',
  'Dark R&B': 'rnb',
  Synthwave: 'synthwave',
  'Boom Bap': 'boombap',
  Afro: 'afro',
};

const UPLOAD_PALETTES: Array<[string, string, string]> = [
  ['#e4e4e7', '#27272a', '#09090b'],
  ['#d4d4d8', '#1f1f24', '#08080a'],
  ['#a1a1aa', '#18181b', '#070709'],
  ['#f4f4f5', '#2c2c34', '#09090c'],
];

export function createBeatFromUpload(
  input: UploadBeatInput,
  existingProducers: Producer[],
  existingBeatCount: number,
  nowTimestamp = Date.now(),
): { beat: Beat; newProducer: Producer | null } {
  const normalizedProdName = input.producer.trim().toUpperCase();
  const existing = existingProducers.find(
    (p) => p.name.toLowerCase() === normalizedProdName.toLowerCase(),
  );

  let producerId: string;
  let newProducer: Producer | null = null;

  if (existing) {
    producerId = existing.id;
  } else {
    producerId = `p_${nowTimestamp}`;
    newProducer = {
      id: producerId,
      name: normalizedProdName,
      verified: false,
      city: 'Независимый продюсер',
      accentFrom: '#d4d4d8',
      accentTo: '#1f1f24',
      bio: 'Новый резидент маркетплейса XEINTY.',
      daw: ['FL Studio', 'Ableton Live'],
      followers: 1,
      plays: 'NEW',
      sales: 0,
      followed: false,
    };
  }

  const tags = input.tagsRaw
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const beat: Beat = {
    id: `b_${nowTimestamp}`,
    title: input.title.trim().toUpperCase(),
    producerId,
    genre: input.genre,
    bpm: Math.round(input.bpm),
    key: input.key.trim(),
    price: Math.round(input.price),
    likes: 1,
    liked: false,
    hot: true,
    createdAt: nowTimestamp,
    tags: tags.length > 0 ? tags : ['new', input.genre.toLowerCase()],
    palette: UPLOAD_PALETTES[existingBeatCount % UPLOAD_PALETTES.length],
    audioUrl: input.audioUrl,
    synth: {
      root: 45 + (Math.round(input.bpm) % 7),
      scale: [0, 2, 3, 7, 8, 10],
      style: GENRE_STYLE_MAP[input.genre] ?? 'trap',
    },
  };

  return { beat, newProducer };
}
