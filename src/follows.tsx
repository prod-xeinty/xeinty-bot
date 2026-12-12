import { useEffect, useState } from 'react'
import { discoveryAction } from './cloud-beats'
import { telegramProfileUrl } from './profile-url'
import './follows.css'

type Author = { slug: string; name: string }
type Status = Author & { own: boolean; count: number; following: boolean }

export function FollowButton({
  session,
  slug,
  onChange,
}: {
  session?: string
  slug: string
  onChange?: () => void
}) {
  const [status, setStatus] = useState<Status>()
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!session) return
    const c = new AbortController()
    setStatus(undefined)
    setError('')
    setConfirm(false)
    discoveryAction<Status>(session, { op: 'subscription', operation: 'status', slug }, c.signal)
      .then((s) => {
        if (!c.signal.aborted) setStatus(s)
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e.message)
      })
    return () => c.abort()
  }, [session, slug])
  async function change() {
    if (!status || !session || busy) return
    if (status.following && !confirm) {
      setConfirm(true)
      return
    }
    setBusy(true)
    setError('')
    try {
      const updated = await discoveryAction<Status>(session, {
        op: 'subscription',
        operation: status.following ? 'unfollow' : 'follow',
        slug,
      })
      setStatus(updated)
      setConfirm(false)
      onChange?.()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  if (!session)
    return (
      <a className="producer-button" href={telegramProfileUrl(slug)}>
        Подписаться в Telegram
      </a>
    )
  return (
    <div className="follow-control">
      {status && (
        <>
          <small>
            {status.name} · Подписчики {status.count}
          </small>
          {!status.own && (
            <button className="follow-pill" aria-pressed={status.following} disabled={busy} onClick={change}>
              {confirm ? 'Отписаться' : status.following ? '✓ Подписан' : 'Подписаться'}
            </button>
          )}
          {confirm && (
            <button disabled={busy} onClick={() => setConfirm(false)}>
              Отмена
            </button>
          )}
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  )
}

export function Authors({
  session,
  open,
  revision,
}: {
  session: string
  open: (slug: string) => void
  revision: number
}) {
  const [authors, setAuthors] = useState<Author[]>([])
  const [all, setAll] = useState(false)
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    const c = new AbortController()
    setError('')
    discoveryAction<{ authors: Author[] }>(session, { op: 'subscription', operation: 'list' }, c.signal)
      .then((r) => {
        if (!c.signal.aborted) setAuthors(r.authors)
      })
      .catch((e) => {
        if (!c.signal.aborted) setError(e.message)
      })
    return () => c.abort()
  }, [session, revision])
  if (error) return <small role="alert">{error}</small>
  if (!authors.length) return null
  const visible = authors.filter((a) =>
    (a.name + ' @' + a.slug).toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <section className="authors">
      <div>
        <h2>Мои авторы</h2>
        <button
          onClick={() => {
            setAll(!all)
            setQuery('')
          }}
        >
          {all ? 'Свернуть' : 'Все (' + authors.length + ') ↗'}
        </button>
      </div>
      {all && (
        <label className="field">
          <input
            aria-label="Найти автора"
            placeholder="Имя или @ник"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      )}
      <div className={all ? 'author-list' : 'author-strip'}>
        {!visible.length && <small>Автор не найден</small>}
        {visible.map((a) => (
          <button key={a.slug} onClick={() => open(a.slug)}>
            <span className="author-avatar">{Array.from(a.name)[0]?.toUpperCase()}</span>
            <span>{a.name}</span>
            {all && <small>@{a.slug} ↗</small>}
          </button>
        ))}
      </div>
      <h2>Новые работы</h2>
    </section>
  )
}
