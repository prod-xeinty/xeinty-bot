import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Music2 } from 'lucide-react'
import { getPublicProfile } from './cloud-beats'
import { profileSlugPattern, type PublicProfile, type PublicProfileBeat } from '../supabase/functions/beats/profile-format'
import './public-profile.css'

const slug = new URLSearchParams(window.location.search).get('u')?.toLowerCase() ?? ''
const validLink = profileSlugPattern.test(slug)

function PublicProducer() {
  const [profile, setProfile] = useState<PublicProfile>()
  const [beats, setBeats] = useState<PublicProfileBeat[]>([])
  const [next, setNext] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!validLink) return
    const request = new AbortController()
    void getPublicProfile(slug, 0, request.signal).then((page) => {
      if (request.signal.aborted) return
      setProfile(page.profile)
      setBeats(page.beats)
      setNext(page.next)
      document.title = page.profile.name + ' · XEINTY'
    }).catch((failure) => {
      if (!request.signal.aborted) setError(failure instanceof Error ? failure.message : 'Не удалось открыть профиль.')
    })
    return () => request.abort()
  }, [])

  async function more() {
    if (next === null || loading) return
    setLoading(true)
    setError('')
    try {
      const page = await getPublicProfile(slug, next)
      setBeats((current) => [...new Map([...current, ...page.beats].map((beat) => [beat.id, beat])).values()])
      setNext(page.next)
    } catch (failure) {
      if (failure && typeof failure === 'object' && 'status' in failure && failure.status === 404) {
        setProfile(undefined)
        setBeats([])
        setNext(null)
      }
      setError(failure instanceof Error ? failure.message : 'Не удалось загрузить биты.')
    } finally { setLoading(false) }
  }

  if (!validLink || (!profile && error)) return <main className="producer-page">
    <p className="producer-wordmark">XEINTY</p>
    <h1>Профиль недоступен</h1><p>{validLink ? error : 'Проверь адрес профиля.'}</p>
  </main>
  if (!profile) return <main className="producer-page"><p role="status">Загружаем профиль…</p></main>

  const initials = profile.name.split(/\s+/).slice(0, 2).map((part) => [...part][0]).join('').toUpperCase()
  return <main className="producer-page">
    <p className="producer-wordmark">XEINTY</p>
    <header className="producer-header">
      <div className="producer-avatar" aria-hidden="true">{initials}</div>
      <p className="producer-handle">@{profile.slug}</p>
      <h1>{profile.name}</h1>
      {profile.bio && <p className="producer-bio">{profile.bio}</p>}
      {profile.contact && <a className="producer-button" href={'https://t.me/' + encodeURIComponent(profile.contact)}
        target="_blank" rel="noreferrer">Написать в Telegram</a>}
    </header>
    <section className="producer-catalog" aria-labelledby="beat-list">
      <h2 id="beat-list">Биты</h2>
      {beats.length ? <ul>{beats.map((beat) => {
        const detail = [beat.bpm && beat.bpm !== '—' ? beat.bpm + ' BPM' : '', beat.key !== '—' ? beat.key : ''].filter(Boolean).join(' · ')
        return <li key={beat.id}><Music2 size={18} aria-hidden="true" />
          <div><strong>{beat.title}</strong>{detail && <small>{detail}</small>}</div>
        </li>
      })}</ul> : <p>В каталоге пока нет битов.</p>}
      {next !== null && <button className="producer-button" type="button" disabled={loading} onClick={more}>
        {loading ? 'Загружаем…' : 'Показать ещё'}
      </button>}
      {error && <p role="alert">{error}</p>}
    </section>
  </main>
}

createRoot(document.getElementById('root')!).render(<PublicProducer />)
