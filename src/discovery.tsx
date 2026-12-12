import { Authors, FollowButton } from './follows'
import { Fragment, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Heart,
  Eye,
  MessageCircle,
  MessagesSquare,
  Search,
  Plus,
  RefreshCw,
  SlidersHorizontal,
} from 'lucide-react'
import { discoveryAction, publicAudioUrl, publicCoverUrl } from './cloud-beats'
import { useCatalogFavorites } from './catalog-favorites'
import { PlayPauseIcon, type Track, type useAudioPlayer } from './audio-player'
import { Dropdown } from './choice-menu'
import { canonicalKeyOptions } from './music-key'
import { publicProfileUrl } from './profile-url'

type Kind = 'beat' | 'loop'
type Activity = { id: string; views: number; likes: number; liked: boolean }
type Brief = Activity & {
  id: string
  kind: Kind
  username: string
  title: string
  details: string
  refs: string
  budget: string
  created_at: string
  total: number
  mine: boolean
  sent: boolean
  closed: boolean
}
type Song = {
  id: string
  slug: string
  name: string
  title: string
  bpm: string
  key: string
  tags: string
  publishedAt?: string
  artwork: boolean
  kind?: Kind
  refs?: string
  listed?: boolean
  sender?: string
  own?: boolean
}
type Mode = 'feed' | 'mine' | 'sent' | 'catalog' | 'manage' | 'pick' | 'replies' | 'create'
type Props = {
  session?: string
  username?: string
  player: ReturnType<typeof useAudioPlayer>
  profile: () => void
  library: () => void
}
const kinds = [
  { value: 'beat', label: 'Бит' },
  { value: 'loop', label: 'Луп' },
]
const blank = { query: '', kind: '', min: '', max: '', key: '' }
const tabs = { feed: 'Лента', mine: 'Мои запросы', sent: 'Отклики' } as const

function References({ text }: { text: string }) {
  return (
    <div className="ds-refs">
      {text.split(/\s*(https:\/\/[^\s]+)\s*/i).map((part, i) => {
        if (!part.trim()) return null
        if (i % 2) {
          try {
            const url = new URL(part)
            return (
              <a key={i} href={url.href} target="_blank" rel="noopener noreferrer nofollow">
                {url.hostname} <ArrowUpRight size={14} />
              </a>
            )
          } catch {
            /* Treat malformed links as plain text. */
          }
        }
        return <span key={i}>{part}</span>
      })}
    </div>
  )
}

export function Discovery({ session, username, player, profile, library }: Props) {
  const { favorites, isFavorite, toggleFavorite, persisted } = useCatalogFavorites()
  const [following, setFollowing] = useState(false)
  const [author, setAuthor] = useState('')
  function openAuthor(slug: string) {
    setAuthor(slug)
    setPage(0)
    setFilter(blank)
    setExpanded(false)
    setRows([])
    window.scrollTo({ top: 0 })
  }
  const [savedOnly, setSavedOnly] = useState(false)
  const [mode, setMode] = useState<Mode>('catalog')
  const [back, setBack] = useState<Mode>('catalog')
  const [brief, setBrief] = useState<Brief>()
  const [editor, setEditor] = useState<Song>()
  const [kind, setKind] = useState('beat')
  const [filter, setFilter] = useState(blank)
  const [expanded, setExpanded] = useState(false)
  const [page, setPage] = useState(0)
  const [revision, reload] = useState(0)
  const [rows, setRows] = useState<(Brief | Song)[]>([])
  const [more, setMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const catalog = mode === 'catalog' || mode === 'manage'
  const browsing = mode === 'feed' || mode === 'mine' || mode === 'sent'
  const sub = !browsing && mode !== 'catalog'
  function go(next: Mode, selected?: Brief) {
    if (busy) return
    if (browsing || mode === 'catalog') setBack(mode)
    setBrief(selected)
    setMode(next)
    setFollowing(false)
    setAuthor('')
    setSavedOnly(false)
    setEditor(undefined)
    setPage(0)
    setExpanded(false)
    setFilter(blank)
    setKind('beat')
    setError('')
    setNotice('')
    setRows([])
    setMore(false)
    reload((n) => n + 1)
  }
  function change(patch: Partial<typeof blank>) {
    setPage(0)
    setFilter({ ...filter, ...patch })
    setNotice('')
    setEditor(undefined)
  }
  useEffect(() => {
    if (!session || mode === 'create') return
    if (mode === 'catalog' && savedOnly && !author) {
      const terms = filter.query.toLowerCase().trim().split(/\s+/)
      const matches: Song[] = favorites
        .slice()
        .reverse()
        .map((f) => ({
          ...f,
          name: f.name || '@' + f.slug,
          bpm: f.bpm || '—',
          key: f.key || '—',
          tags: f.tags || '',
          artwork: !!f.artwork,
        }))
        .filter((song) => {
          const text = [song.title, song.name, song.slug, song.tags, song.refs].join(' ').toLowerCase()
          const tempo = Number(song.bpm)
          return (
            (!filter.key || song.key === filter.key) &&
            (!filter.min || tempo >= Number(filter.min)) &&
            (!filter.max || tempo <= Number(filter.max)) &&
            terms.every((term) => text.includes(term))
          )
        })
      setRows(matches)
      setMore(false)
      setLoading(false)
      setError('')
      return
    }
    const controller = new AbortController()
    const { signal } = controller
    setLoading(true)
    setError('')
    const timer = setTimeout(
      async () => {
        try {
          const result = await discoveryAction<{ rows: (Brief | Song)[]; more: boolean }>(
            session,
            {
              op: 'read',
              mode,
              author,
              following: following && !author,
              request: brief?.id,
              ...filter,
              offset: page * 20,
            },
            signal,
          )
          if (!signal.aborted) {
            setRows(result.rows)
            setMore(result.more)
          }
        } catch (e) {
          if (!signal.aborted) {
            setError((e as Error).message)
            setRows([])
            setMore(false)
          }
        } finally {
          if (!signal.aborted) setLoading(false)
        }
      },
      filter.query ? 300 : 0,
    )
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [mode, session, brief, page, filter, revision, following, author, savedOnly, savedOnly ? favorites : null])

  const [impressions, setImpressions] = useState<Record<string, number>>({})
  const panel = useRef<HTMLElement>(null)
  const [liking, setLiking] = useState('')
  useEffect(() => {
    if (!session || loading || !browsing || !panel.current || !window.IntersectionObserver) return
    const controller = new AbortController()
    const pending = new Set<string>()
    let timer: number | undefined
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.request!
          if (entry.intersectionRatio >= 0.15) pending.add(id)
          else pending.delete(id)
        }
        if (timer || !pending.size) return
        timer = window.setTimeout(async () => {
          timer = undefined
          if (!pending.size || document.hidden) return
          const ids = [...pending]
          pending.clear()
          try {
            const result = await discoveryAction<{ stats: Activity[] }>(
              session,
              { op: 'activity', event: 'view', ids },
              controller.signal,
            )
            if (!controller.signal.aborted)
              setImpressions((prev) => ({
                ...prev,
                ...Object.fromEntries(result.stats.map((row) => [row.id, row.views])),
              }))
          } catch {
            /* Counts refresh when the feed reloads. */
          }
        }, 650)
      },
      { threshold: 0.15 },
    )
    panel.current.querySelectorAll('[data-request]').forEach((node) => observer.observe(node))
    return () => {
      controller.abort()
      observer.disconnect()
      window.clearTimeout(timer)
    }
  }, [session, loading, browsing, mode, page, revision])

  async function reactTo(r: Brief) {
    if (!session || liking) return
    setLiking(r.id)
    try {
      const { stats } = await discoveryAction<{ stats: Activity[] }>(session, {
        op: 'activity',
        event: r.liked ? 'unlike' : 'like',
        ids: [r.id],
      })
      if (!stats.length) throw new Error('Обнови ленту. Запрос больше недоступен.')
      setRows((current) => current.map((item) => (item.id === r.id ? { ...item, ...stats[0] } : item)))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLiking('')
    }
  }

  async function save(fields: Record<string, unknown>, message: string, next?: Mode) {
    if (!session || busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await discoveryAction(session, fields)
      if (next) go(next)
      else {
        setEditor(undefined)
        setPage(0)
        reload((n) => n + 1)
      }
      setNotice(message)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const disclose = username
    ? 'В запросе будет виден твой контакт @' + username + '.'
    : 'Задай имя пользователя в Telegram и открой приложение заново.'
  const refs = (
    <label className="field">
      <span>Референсы</span>
      <textarea
        name="refs"
        maxLength={500}
        defaultValue={editor?.refs}
        placeholder="Исполнитель, трек или ссылка https://…"
      />
    </label>
  )
  const category = <Dropdown label="Тип записи" options={kinds} value={kind} onChange={setKind} />
  function playSong(song: Song) {
    const playlist: Track[] = rows
      .filter((item): item is Song => 'slug' in item)
      .map((item) => ({
        id: 'discovery:' + item.id,
        title: item.title,
        audioUrl: publicAudioUrl(item.slug, item.id),
      }))
    const track = playlist.find((item) => item.id === 'discovery:' + song.id)
    if (track) player.toggle(track, playlist)
  }
  function renderSong(song: Song) {
    const id = 'discovery:' + song.id
    const active = player.trackId === id
    const playing = active && player.playing
    if (mode === 'catalog')
      return (
        <article className={'ds-song' + (active ? ' is-current' : '')} key={song.id}>
          <button
            className="ds-play"
            data-tint={parseInt(song.id.slice(-2), 16) % 5}
            aria-label={(playing ? 'Пауза — ' : 'Слушать — ') + song.title}
            onClick={() => playSong(song)}
          >
            {song.artwork && (
              <img
                alt=""
                src={publicCoverUrl(song.slug, song.id)}
                onError={(e) => {
                  e.currentTarget.hidden = true
                }}
              />
            )}
            <PlayPauseIcon playing={playing} loading={active && player.loading} />
          </button>
          <div className="ds-song-name">
            <h3 title={song.title}>{song.title}</h3>
            <button type="button" className="author-name" onClick={() => openAuthor(song.slug)}>
              {song.name}
            </button>
          </div>
          <div className="ds-tempo">
            {song.bpm && song.bpm !== '—' ? song.bpm + ' BPM' : '—'}
            <span>{song.key}</span>
          </div>
          <div className="ds-genres">
            <span>{song.kind === 'beat' ? 'Бит' : 'Луп'}</span>
            {song.tags && song.tags !== 'без тегов' && <span title={song.tags}>{song.tags}</span>}
          </div>
          <button
            type="button"
            className="ds-link"
            aria-label={'В избранное — ' + song.title}
            aria-pressed={isFavorite(song.slug, song.id)}
            onClick={() => toggleFavorite(song)}
          >
            <Heart size={17} fill={isFavorite(song.slug, song.id) ? 'currentColor' : 'none'} />
          </button>
          {song.refs && (
            <div className="ds-song-ref">
              <References text={song.refs} />
            </div>
          )}
        </article>
      )
    return (
      <article className="ds-card" key={song.id}>
        <div className="ds-track">
          <button
            className="ds-play"
            aria-label={(playing ? 'Пауза — ' : 'Слушать — ') + song.title}
            onClick={() => playSong(song)}
          >
            {song.artwork && (
              <img
                alt=""
                src={publicCoverUrl(song.slug, song.id)}
                onError={(e) => {
                  e.currentTarget.hidden = true
                }}
              />
            )}
            <PlayPauseIcon playing={playing} loading={active && player.loading} />
          </button>
          <div>
            <h3>{song.title}</h3>
            <a href={publicProfileUrl(song.slug)} target="_blank" rel="noreferrer">
              {song.name} ↗
            </a>
          </div>
          {song.kind && <small>{song.kind === 'beat' ? 'Бит' : 'Луп'}</small>}
        </div>
        <small>
          {[song.bpm && song.bpm !== '—' && song.bpm + ' BPM', song.key !== '—' && song.key, song.tags]
            .filter(Boolean)
            .join(' · ')}
        </small>
        {song.refs && <References text={song.refs} />}
        {song.sender && !song.own && (
          <a className="outline-button" href={'https://t.me/' + song.sender} target="_blank" rel="noreferrer">
            Написать @{song.sender} <ArrowUpRight size={16} />
          </a>
        )}
        {song.own && (
          <button
            className="outline-button"
            onClick={() => save({ op: 'withdraw', request: brief?.id, track: song.id }, 'Отклик отозван', 'sent')}
          >
            Отозвать отклик
          </button>
        )}
        {mode === 'pick' && (
          <button
            disabled={!username}
            className="primary-button"
            onClick={() => save({ op: 'send', request: brief?.id, track: song.id }, 'Отклик отправлен', 'sent')}
          >
            Отправить @{brief?.username}
          </button>
        )}
        {mode === 'manage' &&
          (editor?.id === song.id ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void save(
                  { op: 'list', track: song.id, kind, refs: new FormData(e.currentTarget).get('refs') },
                  'Каталог обновлён',
                )
              }}
            >
              {category}
              {refs}
              <small>
                Запись будет видна в поиске, пока открыты профиль и аудио. Чтобы снять её с публикации
                окончательно, выбери «Убрать из поиска».
              </small>
              <div className="ds-actions">
                <button className="primary-button">Сохранить</button>
                <button type="button" className="outline-button" onClick={() => setEditor(undefined)}>
                  Отмена
                </button>
              </div>
            </form>
          ) : (
            <div className="ds-actions">
              <button
                className="outline-button"
                onClick={() => {
                  setEditor(song)
                  setKind(song.kind ?? 'beat')
                }}
              >
                {song.listed ? 'Изменить' : 'Добавить в каталог'}
              </button>
              {song.listed && (
                <button
                  className="outline-button"
                  onClick={() => save({ op: 'unlist', track: song.id }, 'Запись убрана из поиска')}
                >
                  Убрать из поиска
                </button>
              )}
            </div>
          ))}
      </article>
    )
  }

  return (
    <section ref={panel} className="discovery" data-mode={mode}>
      <div className="page-heading">
        <h1>{author ? 'Автор' : mode === 'manage' ? 'Мои работы' : catalog ? 'Каталог' : 'Запросы'}</h1>
        {session && !sub && !author && (
          <button className="ds-feed-button" onClick={() => go(catalog ? 'feed' : 'catalog')}>
            {catalog ? (
              <>
                <MessagesSquare size={17} />
                Запросы
              </>
            ) : (
              <>
                <ArrowLeft size={17} />К каталогу
              </>
            )}
          </button>
        )}
        {session && mode !== 'create' && mode !== 'catalog' && (
          <button
            className="ds-refresh"
            aria-label="Обновить список"
            disabled={busy || loading}
            onClick={() => reload((n) => n + 1)}
          >
            <RefreshCw size={17} />
          </button>
        )}
      </div>
      {!session ? (
        <p className="ds-card">Открой XEINTY через Telegram, чтобы увидеть запросы и каталог.</p>
      ) : (
        <fieldset disabled={busy}>
          {author && (
            <>
              <button className="back-link" onClick={() => openAuthor('')}>
                <ArrowLeft size={17} />
                Назад
              </button>
              <div className="author-heading">
                <span className="author-avatar">{author[0].toUpperCase()}</span>
                <a target="_blank" rel="noreferrer" href={publicProfileUrl(author)}>
                  @{author} ↗
                </a>
              </div>
              <FollowButton key={author} slug={author} session={session} onChange={() => reload((n) => n + 1)} />
            </>
          )}
          {sub && (
            <button className="back-link" onClick={() => go(back)}>
              <ArrowLeft size={17} />
              Назад
            </button>
          )}
          {mode === 'create' ? (
            <form
              className="ds-card"
              onSubmit={(e) => {
                e.preventDefault()
                void save(
                  { ...Object.fromEntries(new FormData(e.currentTarget)), op: 'create', kind },
                  'Запрос опубликован',
                  'mine',
                )
              }}
            >
              <h2>Новый запрос</h2>
              {category}
              <label className="field">
                <span>Что ищешь?</span>
                <input name="title" required maxLength={90} placeholder="Мрачный трэп для EP" />
              </label>
              {refs}
              <label className="field">
                <span>Описание</span>
                <textarea name="details" maxLength={600} placeholder="Темп, настроение, инструменты, сроки" />
              </label>
              <label className="field">
                <span>Бюджет или условия</span>
                <input name="budget" maxLength={60} placeholder="До 10 000 ₽ или 50/50" />
              </label>
              <small>{disclose}</small>
              <button className="primary-button" disabled={!username}>
                Опубликовать запрос
              </button>
            </form>
          ) : (
            <>
              {browsing && (
                <button className="primary-button ds-compose" onClick={() => go('create')}>
                  <Plus size={17} />
                  Создать запрос
                </button>
              )}
              {browsing && (
                <div className="ds-tabs">
                  {(Object.keys(tabs) as (keyof typeof tabs)[]).map((t) => (
                    <button key={t} aria-pressed={mode === t} onClick={() => go(t)}>
                      {tabs[t]}
                    </button>
                  ))}
                </div>
              )}
              {brief && (
                <div className="ds-card">
                  <small>
                    {mode === 'pick' ? 'Выбери работу' : 'Отклики'} · @{brief.username}
                  </small>
                  <h2>{brief.title}</h2>
                  {mode === 'pick' && (
                    <small>{username ? 'Автор увидит твой контакт @' + username + '.' : disclose}</small>
                  )}
                </div>
              )}
              {(mode === 'manage' || mode === 'pick') && (
                <small>Здесь только записи с открытым аудио из опубликованного профиля.</small>
              )}
              {mode !== 'replies' && (
                <div className="ds-search">
                  <Search size={18} />
                  <label className="field">
                    <input
                      type="search"
                      aria-label="Поиск"
                      value={filter.query}
                      maxLength={500}
                      onChange={(e) => change({ query: e.target.value })}
                      placeholder={catalog ? 'Артист, трек, тег или ссылка' : 'Название или референс'}
                    />
                  </label>
                  {!sub && (
                    <button
                      className="ds-refresh"
                      aria-label="Фильтры"
                      aria-expanded={expanded}
                      onClick={() => setExpanded(!expanded)}
                    >
                      <SlidersHorizontal size={18} />
                      <span>Фильтры</span>
                    </button>
                  )}
                </div>
              )}
              {mode === 'catalog' && !author && (
                <div className="ds-categories">
                  {[
                    { value: '', label: 'Все' },
                    { value: 'beat', label: 'Биты' },
                    { value: 'loop', label: 'Лупы' },
                  ].map((o) => (
                    <button
                      key={o.value}
                      aria-pressed={!following && !savedOnly && filter.kind === o.value}
                      onClick={() => {
                        setFollowing(false)
                        setSavedOnly(false)
                        change({ kind: o.value })
                      }}
                    >
                      {o.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={following}
                    onClick={() => {
                      setSavedOnly(false)
                      setFollowing(!following)
                      change(blank)
                    }}
                  >
                    Подписки
                  </button>
                  <button
                    type="button"
                    aria-label="Избранное"
                    aria-pressed={savedOnly}
                    onClick={() => {
                      setFollowing(false)
                      setSavedOnly(!savedOnly)
                      change({ kind: '' })
                    }}
                  >
                    <Heart size={16} fill={savedOnly ? 'currentColor' : 'none'} />
                  </button>
                  <button aria-label="Мои работы" className="ds-manage" onClick={() => go('manage')}>
                    <Plus size={16} />
                    <span>Мои работы</span>
                  </button>
                </div>
              )}
              {mode === 'catalog' && !expanded && (filter.key || filter.min || filter.max) && (
                <button className="back-link" onClick={() => change({ min: '', max: '', key: '' })}>
                  {[
                    filter.min || filter.max ? (filter.min || 1) + '–' + (filter.max || 300) + ' BPM' : '',
                    filter.key,
                  ]
                    .filter(Boolean)
                    .join(' · ')}{' '}
                  ×
                </button>
              )}
              {expanded && (
                <div className="ds-card">
                  {!catalog && (
                    <Dropdown
                      label="Тип записи"
                      options={[{ value: '', label: 'Все' }, ...kinds]}
                      value={filter.kind}
                      onChange={(kind) => change({ kind })}
                    />
                  )}
                  {catalog && (
                    <>
                      <div className="ds-range">
                        {(['min', 'max'] as const).map((k) => (
                          <label key={k} className="field">
                            <span>BPM {k === 'min' ? 'от' : 'до'}</span>
                            <input
                              type="number"
                              min={1}
                              max={300}
                              value={filter[k]}
                              onChange={(e) => change({ [k]: e.target.value })}
                            />
                          </label>
                        ))}
                      </div>
                      <Dropdown
                        label="Тональность"
                        value={filter.key}
                        options={[
                          { value: '', label: 'Любая' },
                          ...canonicalKeyOptions.map((value) => ({ value, label: value })),
                        ]}
                        onChange={(key) => change({ key })}
                      />
                    </>
                  )}
                  <button className="outline-button" onClick={() => change(blank)}>
                    Сбросить фильтры
                  </button>
                </div>
              )}
            </>
          )}
          {!persisted && <small role="status">Избранное доступно только до закрытия страницы.</small>}
          {following && !author && <Authors session={session} open={openAuthor} revision={revision} />}
          {savedOnly && !author && <small>Избранное на этом устройстве · {favorites.length}</small>}
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          {mode !== 'create' &&
            (loading ? (
              <small role="status">Загрузка…</small>
            ) : (
              <>
                {!rows.length && !error && (
                  <div className="ds-card">
                    {Object.values(filter).some(Boolean) ? (
                      'Совпадений нет. Измени поиск или фильтры.'
                    ) : mode === 'pick' || mode === 'manage' ? (
                      <>
                        Нет доступных работ. Открой профиль и разреши прослушивание в карточке записи.
                        <div className="ds-actions">
                          <button className="outline-button" onClick={profile}>
                            Профиль
                          </button>
                          <button className="outline-button" onClick={library}>
                            Библиотека
                          </button>
                        </div>
                      </>
                    ) : author ? (
                      'В каталоге пока нет работ этого автора.'
                    ) : following ? (
                      <>
                        <h2>Пока нет новых работ</h2>
                        <p>Открой автора по имени под треком и нажми «Подписаться».</p>
                        <button className="primary-button" onClick={() => go('catalog')}>
                          Открыть каталог
                        </button>
                      </>
                    ) : savedOnly ? (
                      'Нажми на сердечко рядом с треком, чтобы добавить его в избранное.'
                    ) : mode === 'catalog' ? (
                      <>
                        <h2>Открой каталог своей музыкой</h2>
                        <p>
                          Выбери бит или луп из открытого профиля и укажи референсы. По ним тебя смогут найти
                          артисты.
                        </p>
                        <button className="primary-button" onClick={() => go('manage')}>
                          Добавить работу
                        </button>
                      </>
                    ) : mode === 'sent' ? (
                      'Ты ещё не отправлял работы. Выбери запрос в ленте.'
                    ) : mode === 'replies' ? (
                      'Пока нет доступных откликов.'
                    ) : (
                      'Здесь пока нет запросов. Расскажи, какую музыку ищешь.'
                    )}
                  </div>
                )}
                {rows.map((r, i) =>
                  'total' in r ? (
                    <article className="ds-post" key={r.id} data-request={!r.mine && !r.closed ? r.id : undefined}>
                      <div className="ds-avatar">{r.username[0].toUpperCase()}</div>
                      <div className="ds-meta">
                        <b>{r.kind === 'beat' ? 'Бит' : 'Луп'}</b>
                        <a href={'https://t.me/' + r.username} target="_blank" rel="noreferrer">
                          @{r.username}
                        </a>
                        <time>{new Date(r.created_at).toLocaleDateString('ru')}</time>
                      </div>
                      <h2>{r.title}</h2>
                      {r.details && <p>{r.details}</p>}
                      {r.refs && <References text={r.refs} />}
                      {r.budget && <strong>{r.budget}</strong>}
                      <div className="ds-stats">
                        <span title="Уникальные просмотры">
                          <Eye size={16} />
                          <span className="ds-view-count">{Math.max(r.views ?? 0, impressions[r.id] ?? 0)}</span>
                        </span>
                        <button
                          aria-pressed={!!r.liked}
                          aria-label="Нравится"
                          title="Лайки"
                          disabled={r.mine || r.closed || !!liking}
                          onClick={() => reactTo(r)}
                        >
                          <Heart size={16} fill={r.liked ? 'currentColor' : 'none'} />
                          {r.likes ?? 0}
                        </button>
                        <span title="Отклики">
                          <MessageCircle size={16} />
                          {r.total}
                        </span>
                        <span>{r.closed ? 'Закрыт' : 'Открыт'}</span>
                      </div>
                      <div className="ds-actions">
                        {!r.mine && !r.closed && (
                          <button className="primary-button" onClick={() => go('pick', r)}>
                            {r.sent ? 'Отправить ещё' : r.kind === 'beat' ? 'Отправить бит' : 'Отправить луп'}
                          </button>
                        )}
                        {(r.mine || r.sent) && (
                          <button className="outline-button" onClick={() => go('replies', r)}>
                            {r.mine ? 'Посмотреть отклики' : 'Мои работы'}
                          </button>
                        )}
                        {r.mine && !r.closed && (
                          <button
                            className="outline-button"
                            onClick={() => save({ op: 'close', request: r.id }, 'Запрос закрыт', 'mine')}
                          >
                            Закрыть запрос
                          </button>
                        )}
                      </div>
                    </article>
                  ) : (
                    <Fragment key={r.id}>
                      {following &&
                        !author &&
                        r.publishedAt &&
                        new Date((rows[i - 1] as Song | undefined)?.publishedAt ?? '').toDateString() !==
                          new Date(r.publishedAt).toDateString() && (
                          <small className="follow-date">
                            {new Date(r.publishedAt).toLocaleDateString('ru', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}
                          </small>
                        )}
                      {renderSong(r)}
                    </Fragment>
                  ),
                )}
                <div className="ds-actions">
                  {mode === 'catalog' && (!savedOnly || author) && (
                    <button className="back-link" disabled={busy || loading} onClick={() => reload((n) => n + 1)}>
                      <RefreshCw size={15} /> Обновить список
                    </button>
                  )}
                  {page > 0 && (
                    <button className="outline-button" onClick={() => setPage(page - 1)}>
                      Назад
                    </button>
                  )}
                  {more && (
                    <button className="outline-button" onClick={() => setPage(page + 1)}>
                      Дальше
                    </button>
                  )}
                </div>
              </>
            ))}
        </fieldset>
      )}
    </section>
  )
}
