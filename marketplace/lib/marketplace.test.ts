import test from 'node:test';
import assert from 'node:assert/strict';
import { INITIAL_BEATS, INITIAL_PRODUCERS } from './data';
import {
  calculateCartTotals,
  calculateLicensePrice,
  createBeatFromUpload,
  filterAndSortBeats,
  formatPriceRub,
  formatTimecode,
  isPromoCodeValid,
  validateUploadBeatInput,
} from './marketplace';

test('calculateLicensePrice rounds cleanly to hundreds', () => {
  assert.equal(calculateLicensePrice(3200, 1), 3200);
  assert.equal(calculateLicensePrice(3200, 1.8), 5800);
  assert.equal(calculateLicensePrice(2900, 3.2), 9300);
  assert.equal(calculateLicensePrice(3500, 10), 35000);
});

test('calculateCartTotals computes subtotal and NOCTURNE20 discount accurately', () => {
  const items = [
    {
      uid: '1',
      beatId: 'b1',
      title: 'OBSIDIAN PULSE',
      producerName: 'KURO.WAV',
      tierId: 'wav' as const,
      tierName: 'WAV Lease',
      price: 5800,
    },
    {
      uid: '2',
      beatId: 'b3',
      title: 'THAMES GHOST',
      producerName: 'DANTE808',
      tierId: 'mp3' as const,
      tierName: 'MP3 Lease',
      price: 3500,
    },
  ];

  const raw = calculateCartTotals(items, false);
  assert.equal(raw.subtotal, 9300);
  assert.equal(raw.discount, 0);
  assert.equal(raw.total, 9300);

  const discounted = calculateCartTotals(items, true);
  assert.equal(discounted.subtotal, 9300);
  assert.equal(discounted.discount, 1860);
  assert.equal(discounted.total, 7440);
  assert.equal(isPromoCodeValid(' xeinty20 '), true);
  assert.equal(isPromoCodeValid(' nocturne20 '), true);
  assert.equal(isPromoCodeValid('INVALID'), false);
});

test('filterAndSortBeats filters by genre, producer name, tag, and sorts properly', () => {
  const drillOnly = filterAndSortBeats(INITIAL_BEATS, INITIAL_PRODUCERS, {
    genre: 'Drill',
    search: '',
    sort: 'popular',
  });
  assert.equal(drillOnly.length, 2);
  assert.equal(drillOnly[0].id, 'b3');

  const searchProducer = filterAndSortBeats(INITIAL_BEATS, INITIAL_PRODUCERS, {
    genre: 'Все',
    search: 'xeinty',
    sort: 'priceAsc',
  });
  assert.equal(searchProducer.length, 2);
  assert.equal(searchProducer[0].price <= searchProducer[1].price, true);

  const byBpm = filterAndSortBeats(INITIAL_BEATS, INITIAL_PRODUCERS, {
    genre: 'Все',
    search: '',
    sort: 'bpmDesc',
  });
  assert.equal(byBpm[0].bpm, 144);
});

test('validateUploadBeatInput rejects empty or out-of-range fields', () => {
  const invalid = validateUploadBeatInput({
    title: ' ',
    producer: '',
    genre: 'Trap',
    bpm: 40,
    key: '',
    price: 100,
    tagsRaw: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.producer);
  assert.ok(invalid.errors.bpm);
  assert.ok(invalid.errors.key);
  assert.ok(invalid.errors.price);

  const valid = validateUploadBeatInput({
    title: 'Midnight Sub',
    producer: 'KURO.WAV',
    genre: 'Trap',
    bpm: 145,
    key: 'Cm',
    price: 3000,
    tagsRaw: 'dark, 808',
  });
  assert.equal(valid.valid, true);
});

test('createBeatFromUpload links existing producer or creates new producer', () => {
  const existingResult = createBeatFromUpload(
    {
      title: 'Night Drift',
      producer: 'kuro.wav',
      genre: 'Trap',
      bpm: 142,
      key: 'Am',
      price: 3100,
      tagsRaw: 'dark, 808',
    },
    INITIAL_PRODUCERS,
    INITIAL_BEATS.length,
    1700000000000,
  );
  assert.equal(existingResult.newProducer, null);
  assert.equal(existingResult.beat.producerId, 'kuro');
  assert.equal(existingResult.beat.title, 'NIGHT DRIFT');

  const newResult = createBeatFromUpload(
    {
      title: 'Frostbite',
      producer: 'Nova Kid',
      genre: 'Drill',
      bpm: 144,
      key: 'Dm',
      price: 2800,
      tagsRaw: '',
    },
    INITIAL_PRODUCERS,
    INITIAL_BEATS.length,
    1700000001000,
  );
  assert.ok(newResult.newProducer);
  assert.equal(newResult.newProducer.name, 'NOVA KID');
  assert.equal(newResult.beat.producerId, newResult.newProducer.id);
});

test('formatPriceRub and formatTimecode produce readable strings', () => {
  assert.equal(formatPriceRub(3200), '3 200 ₽');
  assert.equal(formatPriceRub(35000), '35 000 ₽');
  assert.equal(formatTimecode(0), '0:00');
  assert.equal(formatTimecode(75), '1:15');
});
