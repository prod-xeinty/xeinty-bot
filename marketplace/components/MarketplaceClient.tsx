'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import AccountPanel from './AccountPanel';
import { getAccountRole, useMarketplaceAccount } from '@/lib/account';
import { motion, useReducedMotion } from 'motion/react';
import SonicValleyCanvas from './SonicValleyCanvas';
import Header from './Header';
import HeroSection from './HeroSection';
import FeaturedBeatCard from './FeaturedBeatCard';
import BeatCard from './BeatCard';
import ProducerCard from './ProducerCard';
import BottomPlayer from './BottomPlayer';
import LicenseModal from './LicenseModal';
import ProducerProfileModal from './ProducerProfileModal';
import UploadBeatModal from './UploadBeatModal';
import CartModal from './CartModal';
import { audioEngine } from '@/lib/audioEngine';
import { INITIAL_BEATS, INITIAL_PRODUCERS, LICENSE_TIERS } from '@/lib/data';
import { handleGlassTiltLeave, handleGlassTiltMove } from '@/lib/glassMotion';
import {
  calculateCartTotals,
  calculateLicensePrice,
  createBeatFromUpload,
  filterAndSortBeats,
} from '@/lib/marketplace';
import type {
  Beat,
  BeatSortOption,
  CartItem,
  LicenseTierId,
  OrderReceipt,
  Producer,
  UploadBeatInput,
} from '@/lib/types';

export default function MarketplaceClient() {
  const pathname = usePathname();
  const router = useRouter();
  const [section = '', routeId] = pathname.split('/').filter(Boolean);
  const { session } = useMarketplaceAccount();
  const reduceMotion = useReducedMotion();
  const canSell = !!session && getAccountRole(session.user.user_metadata.account_role) === 'producer';
  const homeReveal = !section && !reduceMotion
    ? {
        initial: { opacity: 0, y: 17 },
        whileInView: { opacity: 1, y: 0 },
        viewport: { once: true, amount: 0.12 },
        transition: { duration: 0.48 },
      }
    : {};
  const isHome = section === '';
  const accountMode = section === 'login' || section === 'register' || section === 'profile' ? section : null;
  const beatId = section === 'beats' ? routeId : undefined;
  const producerId = section === 'producers' ? routeId : undefined;


  const [producers, setProducers] = useState<Producer[]>(INITIAL_PRODUCERS);
  const [beats, setBeats] = useState<Beat[]>(INITIAL_BEATS);
  const detailBeat = beats.find((beat) => beat.id === beatId);
  const detailBeatProducer = detailBeat && producers.find((producer) => producer.id === detailBeat.producerId);
  const detailProducer = producers.find((producer) => producer.id === producerId);
  const detailProducerBeats = detailProducer ? beats.filter((beat) => beat.producerId === detailProducer.id) : [];
  const beatHref = (id: string) => INITIAL_BEATS.some((beat) => beat.id === id) ? '/beats/' + id + '/' : undefined;

  const [genreFilter, setGenreFilter] = useState<string>('Все');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortOption, setSortOption] = useState<BeatSortOption>('popular');

  const [scrolled, setScrolled] = useState(false);
  const [hoverDisperse, setHoverDisperse] = useState(false);

  const [currentBeatId, setCurrentBeatId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState({ cur: 0, dur: 32, ratio: 0 });
  const [volume, setVolume] = useState(0.8);

  const [licenseBeatId, setLicenseBeatId] = useState<string | null>(null);
  const [profileProducerId, setProfileProducerId] = useState<string | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [promoApplied, setPromoApplied] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<OrderReceipt | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLicenseBeatId(null);
        setProfileProducerId(null);
        setUploadOpen(false);
        setCartOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!currentBeatId) return;
    const syncProgress = () => {
      setProgress(audioEngine.getProgress());
    };
    syncProgress();
    if (!isPlaying) return;
    const intervalId = window.setInterval(syncProgress, 120);
    return () => window.clearInterval(intervalId);
  }, [currentBeatId, isPlaying]);

  const producerMap = useMemo(
    () => new Map(producers.map((p) => [p.id, p])),
    [producers],
  );

  const availableGenres = useMemo(
    () => ['Все', ...Array.from(new Set(beats.map((b) => b.genre)))],
    [beats],
  );

  const filteredBeats = useMemo(
    () =>
      filterAndSortBeats(beats, producers, {
        genre: genreFilter,
        search: searchQuery,
        sort: sortOption,
      }),
    [beats, producers, genreFilter, searchQuery, sortOption],
  );

  const featuredBeat = useMemo(
    () => beats.find((b) => b.id === 'b0') ?? beats[0] ?? null,
    [beats],
  );

  const featuredProducer = useMemo(
    () =>
      featuredBeat
        ? producerMap.get(featuredBeat.producerId) ?? producers[0]
        : null,
    [featuredBeat, producerMap, producers],
  );

  const currentBeat = useMemo(
    () => beats.find((b) => b.id === currentBeatId) ?? null,
    [beats, currentBeatId],
  );

  const currentProducer = useMemo(
    () =>
      currentBeat
        ? producerMap.get(currentBeat.producerId) ?? producers[0]
        : null,
    [currentBeat, producerMap, producers],
  );

  const handleHoverCtaChange = useCallback((hovered: boolean) => {
    setHoverDisperse(hovered);
  }, []);

  const handlePlayToggle = useCallback((beat: Beat) => {
    const playingNow = audioEngine.playBeat(beat);
    setCurrentBeatId(beat.id);
    setIsPlaying(playingNow);
    setProgress(audioEngine.getProgress());
  }, []);

  const handleSeek = useCallback((beat: Beat, ratio: number) => {
    if (audioEngine.currentBeat?.id !== beat.id) {
      audioEngine.playBeat(beat);
      setCurrentBeatId(beat.id);
      setIsPlaying(true);
    }
    audioEngine.seek(ratio);
    setProgress(audioEngine.getProgress());
  }, []);

  const handlePlayerToggle = useCallback(() => {
    if (!currentBeat) return;
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
    } else {
      audioEngine.resume();
      setIsPlaying(true);
    }
  }, [currentBeat, isPlaying]);

  const handlePlayerStep = useCallback(
    (delta: number) => {
      const list = filteredBeats.length > 0 ? filteredBeats : beats;
      if (list.length === 0) return;
      const idx = list.findIndex((b) => b.id === currentBeatId);
      const nextIdx =
        idx < 0 ? 0 : (idx + delta + list.length) % list.length;
      handlePlayToggle(list[nextIdx]);
    },
    [filteredBeats, beats, currentBeatId, handlePlayToggle],
  );

  const handleVolumeChange = useCallback((v: number) => {
    setVolume(v);
    audioEngine.setVolume(v);
  }, []);

  const handleToggleLike = useCallback((beatId: string) => {
    setBeats((prev) =>
      prev.map((b) =>
        b.id === beatId
          ? { ...b, liked: !b.liked, likes: b.likes + (b.liked ? -1 : 1) }
          : b,
      ),
    );
  }, []);

  const handleToggleFollow = useCallback(
    (producerId: string) => {
      const target = producers.find((p) => p.id === producerId);
      if (!target) return;
      const nextFollowed = !target.followed;
      setProducers((prev) =>
        prev.map((p) =>
          p.id === producerId
            ? {
                ...p,
                followed: nextFollowed,
                followers: p.followers + (nextFollowed ? 1 : -1),
              }
            : p,
        ),
      );
      showToast(
        nextFollowed
          ? `Вы подписались на ${target.name}`
          : `Подписка на ${target.name} отменена`,
      );
    },
    [producers, showToast],
  );

  function handleConfirmLicense(beat: Beat, tierId: LicenseTierId) {
    if (!session) {
      setLicenseBeatId(null);
      router.push('/login/');
      return;
    }
    const tier =
      LICENSE_TIERS.find((t) => t.id === tierId) ?? LICENSE_TIERS[1];
    const price = calculateLicensePrice(beat.price, tier.mult);
    const producerName = producerMap.get(beat.producerId)?.name ?? 'XEINTY';
    const newItem: CartItem = {
      uid: `${beat.id}-${tier.id}-${Date.now()}`,
      beatId: beat.id,
      title: beat.title,
      producerName,
      tierId: tier.id,
      tierName: tier.name,
      price,
    };
    setCart((prev) => [...prev, newItem]);
    setLastReceipt(null);
    setLicenseBeatId(null);
    showToast(`«${beat.title}» (${tier.name}) добавлен в корзину`);
  }

  function handlePublishBeat(input: UploadBeatInput) {
    if (!canSell) return;
    const { beat, newProducer } = createBeatFromUpload(
      input,
      producers,
      beats.length,
    );
    if (newProducer) {
      setProducers((prev) => [newProducer, ...prev]);
    }
    setBeats((prev) => [beat, ...prev]);
    setGenreFilter('Все');
    setSearchQuery('');
    setSortOption('newest');
    setUploadOpen(false);
    handlePlayToggle(beat);
    showToast(`Бит «${beat.title}» опубликован в витрине`);
    router.push('/beats/');
  }

  function handleCheckout() {
    if (!session || cart.length === 0) return;
    const { total, discount } = calculateCartTotals(cart, promoApplied);
    const receipt: OrderReceipt = {
      orderNumber: `#XN-${String(Math.floor(1000 + Math.random() * 9000))}`,
      itemCount: cart.length,
      total,
      discount,
      items: cart,
      createdAt: new Date().toISOString(),
    };
    setLastReceipt(receipt);
    setCart([]);
    setPromoApplied(false);
    showToast(`Заказ ${receipt.orderNumber} успешно оформлен`);
  }

  const licenseBeat = beats.find((b) => b.id === licenseBeatId) ?? null;
  const licenseProducer = licenseBeat
    ? producerMap.get(licenseBeat.producerId) ?? producers[0]
    : null;

  const profileProducer =
    producers.find((p) => p.id === profileProducerId) ?? null;
  const profileBeats = useMemo(
    () =>
      profileProducer
        ? beats.filter((b) => b.producerId === profileProducer.id)
        : [],
    [beats, profileProducer],
  );

  function openProducer(id: string) {
    if (INITIAL_PRODUCERS.some((producer) => producer.id === id)) router.push('/producers/' + id + '/');
    else setProfileProducerId(id);
  }

  const visibleBeats = isHome ? beats.filter((beat) => beat.id !== featuredBeat?.id).slice(0, 3) : filteredBeats;

  const showFeaturedSpotlight =
    Boolean(featuredBeat && featuredProducer) &&
    (isHome || (genreFilter === 'Все' && searchQuery.trim().length === 0));

  return (
    <div
      data-playing={isPlaying ? 'true' : 'false'}
      className="relative min-h-screen text-[#f4f4f6]"
    >
      {(isHome || accountMode) && <SonicValleyCanvas hoverDisperse={isHome && hoverDisperse} />}

      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-1 transition-opacity duration-500 ${
          scrolled
            ? 'bg-gradient-to-b from-[#050506]/82 via-[#050506]/90 to-[#050506]/96'
            : 'bg-[radial-gradient(circle_at_50%_42%,rgba(5,5,6,0.1)_0%,rgba(5,5,6,0.76)_100%)]'
        }`}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="glass-modal fixed top-20 right-5 z-90 rounded-xl px-4 py-3 text-sm text-white"
        >
          {toastMessage}
        </div>
      )}

      <Header
        scrolled={scrolled || !isHome}
        signedIn={Boolean(session)}
        canSell={canSell}
        cartCount={cart.length}
        onOpenCart={() => setCartOpen(true)}
        onOpenUpload={() => { if (canSell) setUploadOpen(true); }}
      />

      <main className="relative z-10 pb-32">
        {isHome && <HeroSection
          beatCount={beats.length}
          producerCount={producers.length}
          onHoverCtaChange={handleHoverCtaChange}
        />}

        {(isHome || (section === 'beats' && !beatId)) && (
        <motion.section {...homeReveal}
          id="catalog"
          className="mx-auto max-w-[1360px] scroll-mt-20 px-5 pt-32 md:pt-28 pb-10 md:px-8"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="mb-2 font-mono text-xs tracking-[0.16em] text-zinc-400 uppercase">
                01. Витрина
              </p>
              <h2 className="font-display text-4xl font-normal tracking-[0.01em] text-white uppercase md:text-[54px] md:leading-[0.98]">
                {isHome ? 'Биты из каталога' : 'Биты'}
              </h2>
            </div>
            <p className="max-w-md text-[15px] leading-[1.55] text-zinc-400">
              Послушай превью и выбери лицензию напрямую у продюсера.
            </p>
          </div>

          {showFeaturedSpotlight && featuredBeat && featuredProducer && (
            <FeaturedBeatCard
              beat={featuredBeat}
              producer={featuredProducer}
              isCurrent={currentBeatId === featuredBeat.id}
              isPlaying={currentBeatId === featuredBeat.id && isPlaying}
              progressRatio={currentBeatId === featuredBeat.id ? progress.ratio : 0}
              onPlayToggle={handlePlayToggle}
              onSeek={handleSeek}
              onOpenProducer={openProducer}
              onBuy={(id) => setLicenseBeatId(id)}
            />
          )}

          {!isHome && <div className="glass-panel mb-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4">
            <div className="relative min-w-[240px] max-w-sm flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <label htmlFor="beat-search" className="sr-only">
                Поиск битов
              </label>
              <input
                id="beat-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по названию, тегу, продюсеру..."
                className="h-10 w-full rounded-xl border border-white/14 bg-black/55 pr-3.5 pl-10 text-sm text-white placeholder:text-zinc-500 focus:border-white"
              />
            </div>

            <div
              role="group"
              aria-label="Фильтр по жанру"
              className="flex flex-wrap items-center gap-1.5"
            >
              {availableGenres.map((genre) => {
                const active = genreFilter === genre;
                return (
                  <button
                    key={genre}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setGenreFilter(genre)}
                    className={`h-9 rounded-xl px-3.5 text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
                      active
                        ? 'bg-white font-semibold text-[#09090b] shadow-[0_4px_14px_rgba(255,255,255,0.2)]'
                        : 'border border-white/12 bg-white/[0.04] text-zinc-300 hover:border-white/30 hover:bg-white/[0.09] hover:text-white'
                    }`}
                  >
                    {genre}
                  </button>
                );
              })}
            </div>

            <div>
              <label htmlFor="beat-sort" className="sr-only">
                Сортировка битов
              </label>
              <select
                id="beat-sort"
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as BeatSortOption)}
                className="h-10 rounded-xl border border-white/16 bg-black/55 px-3.5 text-xs font-medium text-white focus:border-white"
              >
                <option value="popular" className="bg-[#0e0e11]">
                  По популярности
                </option>
                <option value="newest" className="bg-[#0e0e11]">
                  Сначала новые
                </option>
                <option value="priceAsc" className="bg-[#0e0e11]">
                  Сначала дешевле
                </option>
                <option value="bpmDesc" className="bg-[#0e0e11]">
                  По BPM (убыв.)
                </option>
              </select>
            </div>
          </div>}

          {visibleBeats.length === 0 ? (
            <div className="glass-panel rounded-2xl border-dashed px-6 py-14 text-center">
              <p className="text-sm text-zinc-400">
                По вашему запросу биты не найдены.
              </p>
              <button
                type="button"
                onClick={() => {
                  setGenreFilter('Все');
                  setSearchQuery('');
                }}
                className="glass-control mt-4 inline-flex h-10 items-center rounded-xl px-5 text-xs font-semibold tracking-[0.1em] text-white uppercase hover:border-white/40 hover:bg-white/10"
              >
                Сбросить фильтры
              </button>
            </div>
          ) : (
            <div
              data-testid="beat-grid"
              className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
            >
              {visibleBeats.map((beat) => {
                const producer =
                  producerMap.get(beat.producerId) ?? producers[0];
                const isCurrent = currentBeatId === beat.id;
                return (
                  <BeatCard
                    key={beat.id}
                    href={beatHref(beat.id)}
                    beat={beat}
                    producer={producer}
                    isCurrent={isCurrent}
                    isPlaying={isCurrent && isPlaying}
                    progressRatio={isCurrent ? progress.ratio : 0}
                    onPlayToggle={handlePlayToggle}
                    onSeek={handleSeek}
                    onToggleLike={handleToggleLike}
                    onOpenProducer={openProducer}
                    onBuy={(id) => setLicenseBeatId(id)}
                  />
                );
              })}
            </div>
          )}
          {isHome && <Link href="/beats/" className="glass-control mt-5 inline-flex min-h-10 items-center rounded-xl px-4 text-sm text-white hover:bg-white/10">Все биты →</Link>}
        </motion.section>
        )}

        {(isHome || (section === 'producers' && !producerId)) && (
        <motion.section {...homeReveal}
          id="producers"
          className="mx-auto max-w-[1360px] scroll-mt-20 px-5 pt-32 md:pt-28 pb-10 md:px-8"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="mb-2 font-mono text-xs tracking-[0.16em] text-zinc-400 uppercase">
                02. Резиденты
              </p>
              <h2 className="font-display text-4xl font-normal tracking-[0.01em] text-white uppercase md:text-[54px] md:leading-[0.98]">
                Продюсеры
              </h2>
            </div>
            <p className="max-w-md text-[15px] leading-[1.55] text-zinc-400">
              Открой профиль любого битмейкера, чтобы послушать его каталог,
              посмотреть студийный сетап и подписаться на релизы.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {(isHome ? producers.slice(0, 4) : producers).map((producer) => (
              <ProducerCard
                key={producer.id}
                producer={producer}
                beatCount={beats.filter((b) => b.producerId === producer.id).length}
                onOpen={openProducer}
              />
            ))}
          </div>
          {isHome && <Link href="/producers/" className="glass-control mt-5 inline-flex min-h-10 items-center rounded-xl px-4 text-sm text-white hover:bg-white/10">Все продюсеры →</Link>}
        </motion.section>
        )}

        {(isHome || section === 'licenses') && (
        <motion.section {...homeReveal}
          id="licenses"
          className="mx-auto max-w-[1360px] scroll-mt-20 px-5 pt-32 md:pt-28 pb-12 md:px-8"
        >
          <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="mb-2 font-mono text-xs tracking-[0.16em] text-zinc-400 uppercase">
                03. Права и форматы
              </p>
              <h2 className="font-display text-4xl font-normal tracking-[0.01em] text-white uppercase md:text-[54px] md:leading-[0.98]">
                Прозрачные лицензии
              </h2>
            </div>
            <p className="max-w-md text-[15px] leading-[1.55] text-zinc-400">
              Автоматический PDF-договор сразу после оплаты. Без скрытых роялти
              на лизинге.
            </p>
          </div>

          <div className={isHome ? "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3" : "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"}>
            {(isHome ? LICENSE_TIERS.slice(0, 3) : LICENSE_TIERS).map((tier) => (
              <div
                key={tier.id}
                onPointerMove={(e) => handleGlassTiltMove(e, 3.4)}
                onPointerLeave={handleGlassTiltLeave}
                className={`flex flex-col gap-4 rounded-2xl p-6 ${
                  tier.featured
                    ? 'glass-frosted-light glass-card-fx-light text-[#0b0b0d]'
                    : 'glass-panel glass-card-fx text-white'
                }`}
              >
                <div>
                  <h3
                    className={`font-display text-2xl font-normal tracking-[0.02em] uppercase ${
                      tier.featured ? 'text-[#0b0b0d]' : 'text-white'
                    }`}
                  >
                    {tier.name}
                  </h3>
                  <p
                    className={`mt-1 font-mono text-xs ${
                      tier.featured ? 'text-zinc-600' : 'text-zinc-400'
                    }`}
                  >
                    Множитель цены: {tier.mult}×
                  </p>
                </div>
                <ul
                  className={`flex flex-col gap-2 text-[13.5px] ${
                    tier.featured ? 'text-zinc-800' : 'text-zinc-300'
                  }`}
                >
                  {tier.features.map((feat) => (
                    <li key={feat} className="leading-[1.45]">
                      <span
                        aria-hidden="true"
                        className={`mr-1.5 ${
                          tier.featured ? 'text-black' : 'text-zinc-400'
                        }`}
                      >
                        —
                      </span>
                      {feat}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {isHome && <Link href="/licenses/" className="glass-control mt-5 inline-flex min-h-10 items-center rounded-xl px-4 text-sm text-white hover:bg-white/10">Все лицензии →</Link>}
        </motion.section>
        )}

        {section === 'beats' && beatId && detailBeat && detailBeatProducer && (
          <section className="mx-auto max-w-4xl px-5 pt-32 pb-10 md:pt-28">
            <Link href="/beats/" className="mb-5 inline-block text-sm text-zinc-300 hover:text-white">← Все биты</Link>
            <h1 className="mb-4 font-display text-4xl text-white uppercase">{detailBeat.title}</h1>
            <FeaturedBeatCard
              beat={detailBeat}
              producer={detailBeatProducer}
              isCurrent={currentBeatId === detailBeat.id}
              isPlaying={currentBeatId === detailBeat.id && isPlaying}
              progressRatio={currentBeatId === detailBeat.id ? progress.ratio : 0}
              onPlayToggle={handlePlayToggle}
              onSeek={handleSeek}
              onOpenProducer={openProducer}
              onBuy={setLicenseBeatId}
            />
          </section>
        )}

        {section === 'producers' && producerId && detailProducer && (
          <section className="mx-auto max-w-[1360px] px-5 pt-32 pb-10 md:px-8 md:pt-28">
            <Link href="/producers/" className="mb-5 inline-block text-sm text-zinc-300 hover:text-white">← Все продюсеры</Link>
            <div className="glass-panel mb-6 rounded-2xl p-6">
              <h1 className="font-display text-4xl text-white uppercase">{detailProducer.name}</h1>
              <p className="mt-1 text-sm text-zinc-400">{detailProducer.city}</p>
              <p className="mt-3 max-w-2xl text-zinc-200">{detailProducer.bio}</p>
              {detailProducer.daw.length > 0 && <p className="mt-3 text-sm text-zinc-300">{detailProducer.daw.join(' · ')}</p>}
              <button type="button" aria-pressed={detailProducer.followed} onClick={() => handleToggleFollow(detailProducer.id)} className="glass-control mt-4 min-h-10 rounded-xl px-4 text-sm text-white">
                {detailProducer.followed ? 'Вы подписаны' : 'Подписаться'}
              </button>
            </div>
            <h2 className="mb-4 font-display text-2xl text-white uppercase">Биты продюсера</h2>
            {detailProducerBeats.length === 0 ? <p className="text-zinc-300">Битов пока нет.</p> : (
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {detailProducerBeats.map((beat) => (
                  <BeatCard key={beat.id} beat={beat} producer={detailProducer} href={beatHref(beat.id)}
                    isCurrent={currentBeatId === beat.id}
                    isPlaying={currentBeatId === beat.id && isPlaying}
                    progressRatio={currentBeatId === beat.id ? progress.ratio : 0}
                    onPlayToggle={handlePlayToggle} onSeek={handleSeek} onToggleLike={handleToggleLike}
                    onOpenProducer={openProducer} onBuy={setLicenseBeatId}
                  />
                ))}
              </div>
            )}
          </section>
        )}


        {accountMode && <AccountPanel key={accountMode} mode={accountMode} />}

        <footer className="mx-auto mt-10 flex max-w-[1360px] flex-wrap items-center justify-between gap-4 border-t border-white/10 px-5 pt-8 text-xs text-zinc-400 md:px-8">
          <div className="flex items-center gap-6">
            <Link href="/beats/" className="transition-colors hover:text-white">
              Витрина
            </Link>
            <Link href="/producers/" className="transition-colors hover:text-white">
              Продюсеры
            </Link>
            <Link href="/licenses/" className="transition-colors hover:text-white">
              Лицензии
            </Link>
          </div>
          <span className="font-mono">© 2026 Beat Marketplace</span>
        </footer>
      </main>

      <BottomPlayer
        beat={currentBeat}
        producer={currentProducer}
        isPlaying={isPlaying}
        currentSec={progress.cur}
        durationSec={progress.dur}
        volume={volume}
        onTogglePlay={handlePlayerToggle}
        onPrev={() => handlePlayerStep(-1)}
        onNext={() => handlePlayerStep(1)}
        onSeek={(ratio) => {
          if (currentBeat) handleSeek(currentBeat, ratio);
        }}
        onVolumeChange={handleVolumeChange}
        onOpenProducer={openProducer}
        onBuy={(id) => setLicenseBeatId(id)}
      />

      <LicenseModal
        beat={licenseBeat}
        producer={licenseProducer}
        onClose={() => setLicenseBeatId(null)}
        onConfirm={handleConfirmLicense}
      />

      <ProducerProfileModal
        producer={profileProducer}
        beats={profileBeats}
        currentBeatId={currentBeatId}
        isPlaying={isPlaying}
        onClose={() => setProfileProducerId(null)}
        onToggleFollow={handleToggleFollow}
        onPlayBeat={handlePlayToggle}
        onBuyBeat={(id) => setLicenseBeatId(id)}
      />

      <UploadBeatModal
        open={uploadOpen && canSell}
        producers={producers}
        onClose={() => setUploadOpen(false)}
        onPublish={handlePublishBeat}
      />

      <CartModal
        open={cartOpen && Boolean(session)}
        items={cart}
        promoApplied={promoApplied}
        lastReceipt={lastReceipt}
        onClose={() => setCartOpen(false)}
        onRemoveItem={(uid) =>
          setCart((prev) => prev.filter((item) => item.uid !== uid))
        }
        onApplyPromo={() => {
          setPromoApplied(true);
          showToast('Промокод XEINTY20 активирован (−20%)');
        }}
        onCheckout={handleCheckout}
        onClearReceipt={() => setLastReceipt(null)}
      />
    </div>
  );
}
