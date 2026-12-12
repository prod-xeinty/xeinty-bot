import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowUpRight, Plus, RefreshCw, SlidersHorizontal } from 'lucide-react'
import { discoveryAction, publicAudioUrl, publicCoverUrl } from './cloud-beats'
import { PlayPauseIcon, type Track, type useAudioPlayer } from './audio-player'
import { Dropdown } from './choice-menu'
import { canonicalKeyOptions } from './music-key'
import { publicProfileUrl } from './profile-url'

type Kind = 'beat' | 'loop'
type Brief = {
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
  play: (track: Track) => void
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

export function Discovery({ session, username, play, player, profile, library }: Props) {
  const [mode, setMode] = useState<Mode>('feed')
  const [back, setBack] = useState<Mode>('feed')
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
    const controller = new AbortController()
    const { signal } = controller
    setLoading(true)
    setError('')
    const timer = setTimeout(
      async () => {
        try {
          const result = await discoveryAction<{ rows: (Brief | Song)[]; more: boolean }>(
            session,
            { op: 'read', mode, request: brief?.id, ...filter, offset: page * 20 },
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
  }, [mode, session, brief, page, filter, revision])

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
  function renderSong(song: Song) {
    const id = 'discovery:' + song.id
    const active = player.trackId === id
    const playing = active && player.playing
    return (
      <article className="ds-card" key={song.id}>
        <div className="ds-track">
          <button
            className="ds-play"
            aria-label={(playing ? 'Пауза — ' : 'Слушать — ') + song.title}
            onClick={() => play({ id, title: song.title, audioUrl: publicAudioUrl(song.slug, song.id) })}
          >
            {song.artwork && <img alt="" src={publicCoverUrl(song.slug, song.id)} />}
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
    <section className="discovery">
      <div className="page-heading">
        <h1>{catalog ? 'Каталог' : 'Запросы'}</h1>
        {session && mode !== 'create' && (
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
          {sub ? (
            <button className="back-link" onClick={() => go(back)}>
              <ArrowLeft size={17} /> Назад
            </button>
          ) : (
            <div className="ds-switch">
              <button aria-pressed={browsing} onClick={() => go('feed')}>
                Запросы
              </button>
              <button aria-pressed={catalog} onClick={() => go('catalog')}>
                Каталог
              </button>
            </div>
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
              {!sub && (
                <button className="primary-button" onClick={() => go(catalog ? 'manage' : 'create')}>
                  <Plus size={17} />
                  {catalog ? 'Мои работы в каталоге' : 'Создать запрос'}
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
                    </button>
                  )}
                </div>
              )}
              {expanded && (
                <div className="ds-card">
                  <Dropdown
                    label="Тип записи"
                    options={[{ value: '', label: 'Все' }, ...kinds]}
                    value={filter.kind}
                    onChange={(kind) => change({ kind })}
                  />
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
                    ) : mode === 'catalog' ? (
                      'В каталоге пока нет работ. Добавь первую из своего профиля.'
                    ) : mode === 'sent' ? (
                      'Ты ещё не отправлял работы. Выбери запрос в ленте.'
                    ) : mode === 'replies' ? (
                      'Пока нет доступных откликов.'
                    ) : (
                      'Здесь пока нет запросов. Расскажи, какую музыку ищешь.'
                    )}
                  </div>
                )}
                {rows.map((r) =>
                  'total' in r ? (
                    <article className="ds-card" key={r.id}>
                      <div className="ds-meta">
                        <b>{r.kind === 'beat' ? 'Бит' : 'Луп'}</b>
                        <span>@{r.username}</span>
                        <time>{new Date(r.created_at).toLocaleDateString('ru')}</time>
                      </div>
                      <h2>{r.title}</h2>
                      {r.details && <p>{r.details}</p>}
                      {r.refs && <References text={r.refs} />}
                      {r.budget && <strong>{r.budget}</strong>}
                      <small>
                        {r.closed ? 'Закрыт' : 'Открыт'} · Откликов {r.total}
                      </small>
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
                    renderSong(r)
                  ),
                )}
                <div className="ds-actions">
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
