export type BeatGenre =
  | 'Trap'
  | 'Drill'
  | 'Dark R&B'
  | 'Synthwave'
  | 'Boom Bap'
  | 'Afro';

export type SynthStyle =
  | 'trap'
  | 'drill'
  | 'rnb'
  | 'synthwave'
  | 'boombap'
  | 'afro';

export interface SynthConfig {
  root: number;
  scale: number[];
  style: SynthStyle;
}

export interface Producer {
  id: string;
  name: string;
  verified: boolean;
  city: string;
  accentFrom: string;
  accentTo: string;
  bio: string;
  daw: string[];
  followers: number;
  plays: string;
  sales: number;
  followed: boolean;
}

export interface Beat {
  id: string;
  title: string;
  producerId: string;
  genre: BeatGenre;
  bpm: number;
  key: string;
  price: number;
  likes: number;
  liked: boolean;
  hot: boolean;
  createdAt: number;
  tags: string[];
  palette: [string, string, string];
  coverKey?: string;
  audioUrl?: string;
  synth: SynthConfig;
}

export type LicenseTierId = 'mp3' | 'wav' | 'stems' | 'exclusive';

export interface LicenseTier {
  id: LicenseTierId;
  name: string;
  mult: number;
  shortDesc: string;
  features: string[];
  featured?: boolean;
}

export interface CartItem {
  uid: string;
  beatId: string;
  title: string;
  producerName: string;
  tierId: LicenseTierId;
  tierName: string;
  price: number;
}

export type BeatSortOption = 'popular' | 'newest' | 'priceAsc' | 'bpmDesc';

export interface BeatFilterState {
  genre: string;
  search: string;
  sort: BeatSortOption;
}

export interface UploadBeatInput {
  title: string;
  producer: string;
  genre: BeatGenre;
  bpm: number;
  key: string;
  price: number;
  tagsRaw: string;
  audioUrl?: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: Partial<Record<'title' | 'producer' | 'bpm' | 'key' | 'price', string>>;
}

export interface OrderReceipt {
  orderNumber: string;
  itemCount: number;
  total: number;
  discount: number;
  items: CartItem[];
  createdAt: string;
}
