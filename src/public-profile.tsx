import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUpRight, ChevronDown, Heart, Music2, Play, Search, X } from 'lucide-react'
import { getPublicProfile, publicAudioUrl, publicCoverUrl, requestCatalogBeat } from './cloud-beats'
import { profileSlugPattern, type PublicProfile, type PublicProfileBeat } from '../supabase/functions/beats/profile-format'
import logo from './assets/xeinty-logo.png'
import { ParticleValley } from './particle-valley'
import { canonicalKeyOptions } from './music-key'
import { getTelegramWebApp } from './telegram'
import { profileFromStart, publicProfileUrl, telegramProfileUrl } from './profile-url'
import './public-profile.css'
import './marketplace-theme.css'

type Favorite = { slug: string; id: string; title: string }
const favoritesKey = 'xeinty-catalog-favorites'
function readFavorites(): Favorite[] {
  try {
    const saved = JSON.parse(localStorage.getItem(favoritesKey) ?? '[]')
    return Array.isArray(saved) ? saved : []
  } catch { return [] }
}

function PublicProducer({ slug }: { slug: string }) {
  const app = getTelegramWebApp()
  const validLink = profileSlugPattern.test(slug)
  const [kind, setKind] = useState<'beats' | 'loops' | 'all'>('all')
  const [query, setQuery] = useState('')
  const [minBpm, setMinBpm] = useState('')
  const [maxBpm, setMaxBpm] = useState('')
  const [key, setKey] = useState('')
  const [tags, setTags] = useState('')
  const [profileSearch, setProfileSearch] = useState('')
  const [favorites, setFavorites] = useState(readFavorites)
  const [showFavorites, setShowFavorites] = useState(false)
  const [playing, setPlaying] = useState<string>()
  const [inquiry, setInquiry] = useState<PublicProfileBeat>()
  const [license, setLicense] = useState('MP3')
  const [sending, setSending] = useState(false)
  const [inquiryError, setInquiryError] = useState('')
  const [chat, setChat] = useState('')

  const [profile, setProfile] = useState<PublicProfile>()
  const [beats, setBeats] = useState<PublicProfileBeat[]>([])
  const [next, setNext] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const filters = new URLSearchParams({ kind, q: query, tags, key, min: minBpm, max: maxBpm }).toString()

  const pagination = useRef<AbortController | null>(null)
  const inquiryDialog = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (inquiry) inquiryDialog.current?.showModal() }, [inquiry])

  useEffect(() => { app?.ready() }, [app])

  useEffect(() => {
    pagination.current?.abort()
    if (!validLink) return
    const request = new AbortController()
    setLoading(true)
    setError('')
    setNext(null)
    setPlaying(undefined)
    const timer = window.setTimeout(() => {
      void getPublicProfile(slug, 0, request.signal, new URLSearchParams(filters)).then((page) => {
        if (request.signal.aborted) return
        setProfile(page.profile)
        setBeats(page.beats)
        setNext(page.next)
        document.title = page.profile.name + ' · XEINTY'
      }).catch((failure) => {
        if (request.signal.aborted) return
        setBeats([])
        if (failure?.status === 404) setProfile(undefined)
        setError(failure instanceof Error ? failure.message : 'Не удалось открыть профиль.')
      }).finally(() => { if (!request.signal.aborted) setLoading(false) })
    }, 200)
    return () => { window.clearTimeout(timer); request.abort(); pagination.current?.abort() }
  }, [slug, validLink, filters])

  async function more() {
    if (next === null || loading) return
    const request = new AbortController()
    pagination.current = request
    setLoading(true)
    setError('')
    try {
      const page = await getPublicProfile(slug, next, request.signal, new URLSearchParams(filters))
      if (request.signal.aborted) return
      setBeats((current) => [...new Map([...current, ...page.beats].map((beat) => [beat.id, beat])).values()])
      setNext(page.next)
    } catch (failure) {
      if (request.signal.aborted) return
      if (failure && typeof failure === 'object' && 'status' in failure && failure.status === 404) {
        setProfile(undefined)
        setBeats([])
        setNext(null)
      }
      setError(failure instanceof Error ? failure.message : 'Не удалось загрузить биты.')
    } finally { if (!request.signal.aborted) setLoading(false) }
  }

  const displayed = beats
  const queue = displayed.filter(({ playable }) => playable)
  const activeIndex = queue.findIndex(({ id }) => id === playing)
  const favorite = (id: string) => favorites.some((item) => item.slug === slug && item.id === id)

  function toggleFavorite(beat: PublicProfileBeat) {
    const updated = favorite(beat.id) ? favorites.filter((item) => item.slug !== slug || item.id !== beat.id)
      : [...favorites, { slug, id: beat.id, title: beat.title }]
    setFavorites(updated)
    try { localStorage.setItem(favoritesKey, JSON.stringify(updated)) } catch { /* Persisted when storage is available. */ }
  }

  async function submitInquiry() {
    if (!app || !inquiry || sending) return
    setSending(true)
    setInquiryError('')
    try {
      const { chat } = await requestCatalogBeat(app.initData, slug, inquiry.id, license)
      setChat(chat)
      app.openTelegramLink?.(chat)
    } catch (failure) {
      setInquiryError(failure instanceof Error ? failure.message : 'Не удалось отправить запрос.')
    } finally { setSending(false) }
  }

  const toolbar = <>
    <div className="catalog-top catalog-masthead">
      <a className="producer-wordmark" href={import.meta.env.BASE_URL} aria-label="XEINTY — на главную">
        <img src={logo} width={32} height={32} alt="" /> XEINTY
      </a>
      <button type="button" className="producer-button" aria-expanded={showFavorites} onClick={() => setShowFavorites(!showFavorites)}><Heart size={15} aria-hidden="true" /> Избранное{favorites.length > 0 ? ' · ' + favorites.length : ''}</button>
    </div>
    {showFavorites && <section className="catalog-favorites" aria-label="Избранное">
      {favorites.length ? favorites.map((item) => <a key={item.slug + item.id} className="producer-button"
        href={app ? telegramProfileUrl(item.slug) : publicProfileUrl(item.slug)}>{item.title} · @{item.slug}</a>) : <p>Список пока пуст.</p>}
    </section>}
    <details className="catalog-lookup" open={slug ? undefined : true}>
      <summary><Search size={16} aria-hidden="true" /> Найти профиль <ChevronDown size={15} aria-hidden="true" /></summary>
    <form className="catalog-top" onSubmit={(event) => {
      event.preventDefault()
      const target = profileSearch.trim().replace(/^@/, '').toLowerCase()
      if (profileSlugPattern.test(target)) {
        if (app?.openTelegramLink) app.openTelegramLink(telegramProfileUrl(target))
        else window.location.assign(publicProfileUrl(target))
      }
    }}>
      <label>Профиль по @нику <input value={profileSearch} onChange={(event) => setProfileSearch(event.target.value)} placeholder="@xeinty" /></label>
      <button className="producer-button">Открыть</button>
    </form>
    </details>
  </>
  if (!slug) return <main className="producer-page">{toolbar}<h1>Найти профиль</h1></main>
  if (!validLink || (!profile && error)) return <main className="producer-page">{toolbar}
    <h1>Профиль недоступен</h1><p>{validLink ? error : 'Проверь адрес профиля.'}</p>
  </main>
  if (!profile) return <main className="producer-page"><p role="status">Загружаем профиль…</p></main>

  const initials = profile.name.split(/\s+/).slice(0, 2).map((part) => [...part][0]).join('').toUpperCase()
  return <main className="producer-page">{toolbar}
    <header className="producer-header storefront-hero">
      <ParticleValley />
      <div className="storefront-identity">
        <div className="producer-avatar" aria-hidden="true">{initials}</div>
        <div><p className="producer-handle">@{profile.slug}</p><h1>{profile.name}</h1></div>
      </div>
      {profile.bio && <p className="producer-bio">{profile.bio}</p>}
      {profile.contact && <a className="producer-button" href={'https://t.me/' + encodeURIComponent(profile.contact)}
        target="_blank" rel="noreferrer">Написать в Telegram <ArrowUpRight size={16} aria-hidden="true" /></a>}
    </header>
    <section className="producer-catalog" aria-labelledby="beat-list">
      <div className="storefront-section-head"><h2 id="beat-list">Каталог</h2>
      <div className="catalog-actions catalog-tabs" aria-label="Тип записи">
        <button type="button" className="producer-button" aria-pressed={kind === 'all'} onClick={() => setKind('all')}>Все записи</button>
        <button type="button" className="producer-button" aria-pressed={kind === 'beats'} onClick={() => setKind('beats')}>Биты</button>
        <button type="button" className="producer-button" aria-pressed={kind === 'loops'} onClick={() => setKind('loops')}>Лупы</button>
      </div></div>
      <div className="catalog-filters">
        <label>Название <input type="search" placeholder="Поиск по каталогу" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
        <details className="catalog-advanced">
          <summary>Фильтры{tags || key || minBpm || maxBpm ? ' · активны' : ''}<ChevronDown size={16} aria-hidden="true" /></summary>
          <div className="catalog-advanced-fields">
        <label>Теги или стиль <input value={tags} onChange={(event) => setTags(event.target.value)} /></label>
        <label>BPM от <input type="number" min="1" max="300" value={minBpm} onChange={(event) => setMinBpm(event.target.value)} /></label>
        <label>BPM до <input type="number" min="1" max="300" value={maxBpm} onChange={(event) => setMaxBpm(event.target.value)} /></label>
        <label>Тональность <select value={key} onChange={(event) => setKey(event.target.value)}>
          <option value="">Любая</option>{canonicalKeyOptions.map((key) => <option key={key}>{key}</option>)}
        </select></label>
          </div>
        </details>
      </div>
      {loading && next === null ? <p role="status">Ищем записи…</p> : displayed.length ? <ul className="storefront-grid">{displayed.map((beat) => {
        const detail = [beat.bpm && beat.bpm !== '—' ? beat.bpm + ' BPM' : '', beat.key !== '—' ? beat.key : ''].filter(Boolean).join(' · ')
        return <li className="storefront-card" key={beat.id}>
          <div className="storefront-art">
            <img className="storefront-mark" src={logo} alt="" />
            {beat.artwork && <img className="storefront-cover" src={publicCoverUrl(slug, beat.id)} alt="" loading="lazy"
              onError={(event) => { event.currentTarget.hidden = true }} />}
            <small>{beat.loop ? 'Луп' : 'Бит'}{detail ? ' · ' + detail : ''}</small>
            {beat.playable && <button className="storefront-play" type="button" aria-label={'Слушать ' + beat.title}
              onClick={() => setPlaying(beat.id)}><Play size={19} aria-hidden="true" fill="currentColor" /></button>}
          </div>
          <div className="storefront-card-body"><h3>{beat.title}</h3>
            {beat.tags && beat.tags !== 'без тегов' && <small>{beat.tags}</small>}
            <div className="catalog-actions">
              {!beat.loop && <button className="producer-button storefront-heart" type="button" aria-pressed={favorite(beat.id)}
                aria-label={favorite(beat.id) ? 'Убрать из избранного' : 'В избранное'}
                onClick={() => toggleFavorite(beat)}><Heart size={18} aria-hidden="true" fill={favorite(beat.id) ? 'currentColor' : 'none'} /></button>}
              {beat.loop && beat.playable && <a className="producer-button" href={publicAudioUrl(slug, beat.id, true)}>Забрать луп</a>}
              {beat.loop && profile.acceptsBeats && <a className="producer-button" href={'https://t.me/xeintybot?start=loop_' + beat.id}>Прислать бит</a>}
              {!beat.loop && profile.contact && <button className="producer-button" type="button" onClick={() => {
                setInquiry(beat); setLicense('MP3'); setInquiryError(''); setChat('')
              }}>Купить / Написать</button>}
            </div>
          </div>
        </li>
      })}</ul> : !error && <div className="storefront-empty">
        <Music2 size={26} aria-hidden="true" />
        <h3>{query || tags || key || minBpm || maxBpm || kind !== 'all' ? 'Под фильтры ничего не подошло' : 'Каталог пока пуст'}</h3>
        {query || tags || key || minBpm || maxBpm || kind !== 'all' ? <button className="producer-button" type="button" onClick={() => {
          setQuery(''); setTags(''); setKey(''); setMinBpm(''); setMaxBpm(''); setKind('all')
        }}>Сбросить фильтры</button> : <p>Здесь появятся биты и лупы, которые автор откроет для прослушивания или покупки.</p>}
      </div>}
      {inquiry && <dialog ref={inquiryDialog} className="producer-header storefront-inquiry" aria-labelledby="inquiry-title"
        onCancel={(event) => { if (sending) event.preventDefault(); else setInquiry(undefined) }}>
        <button className="producer-button storefront-close" type="button" aria-label="Закрыть" disabled={sending} onClick={() => setInquiry(undefined)}><X size={17} /></button>
        <h2 id="inquiry-title">{inquiry.title}</h2>
        <label>Лицензия <select value={license} disabled={sending} onChange={(event) => { setLicense(event.target.value); setChat('') }}>
          {['MP3', 'WAV', 'Exclusive'].map((value) => <option key={value}>{value}</option>)}
        </select></label>
        <div className="catalog-actions">
          {chat ? <a className="producer-button" href={chat}>Открыть чат</a>
            : app ? <button className="producer-button" type="button" disabled={sending} onClick={() => void submitInquiry()}>Отправить запрос</button>
            : <a className="producer-button" href={telegramProfileUrl(slug)}>Открыть в Telegram</a>}

        </div>
        {inquiryError && <p role="alert">{inquiryError}</p>}
      </dialog>}
      {next !== null && <button className="producer-button" type="button" disabled={loading} onClick={more}>
        {loading ? 'Загружаем…' : 'Показать ещё'}
      </button>}
      {error && <p role="alert">{error}</p>}
    </section>
    {activeIndex >= 0 && <section className="catalog-player" aria-label="Плеер каталога">
      <strong>{queue[activeIndex].title}</strong>
      <audio key={playing} controls autoPlay src={publicAudioUrl(slug, queue[activeIndex].id)}
        onEnded={() => { if (queue[activeIndex + 1]) setPlaying(queue[activeIndex + 1].id) }} />
      <div className="catalog-actions">
        <button className="producer-button" type="button" disabled={activeIndex === 0} onClick={() => setPlaying(queue[activeIndex - 1].id)}>Назад</button>
        <button className="producer-button" type="button" disabled={!queue[activeIndex + 1]} onClick={() => setPlaying(queue[activeIndex + 1].id)}>Дальше</button>
        <button className="producer-button" type="button" onClick={() => setPlaying(undefined)}>Закрыть</button>
      </div>
    </section>}
  </main>
}

export function mountCatalog(slug: string) {
  document.documentElement.dataset.catalog = ''
  const render = () => createRoot(document.getElementById('root')!).render(<PublicProducer
    slug={profileFromStart(getTelegramWebApp()?.initDataUnsafe.start_param) ?? slug} />)
  if (getTelegramWebApp() || !window.location.hash.includes('tgWebAppData=')) { render(); return }
  const script = document.createElement('script')
  script.src = 'https://telegram.org/js/telegram-web-app.js'
  script.onload = render
  script.onerror = render
  document.head.append(script)
}
