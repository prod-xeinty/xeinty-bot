import { useEffect, useState, type FormEvent } from 'react'
import { ExternalLink } from 'lucide-react'
import { profileSlugPattern, type ProducerProfile } from '../supabase/functions/beats/profile-format'
import { getOwnProfile, saveOwnProfile, setProfileBeat } from './cloud-beats'
import { Dropdown } from './choice-menu'
import { telegramProfileUrl, publicProfileUrl } from './profile-url'

const emptyProfile: ProducerProfile = { name: '', slug: '', bio: '', contact: '', published: false }

export function ProfileSettings({ initData }: { initData: string }) {
  const [draft, setDraft] = useState<ProducerProfile>()
  const [saved, setSaved] = useState<ProducerProfile | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    void getOwnProfile(initData, request.signal).then(({ profile }) => {
      if (request.signal.aborted) return
      setSaved(profile)
      setDraft(profile ?? { ...emptyProfile })
    }).catch((failure) => {
      if (!request.signal.aborted) setError(failure instanceof Error ? failure.message : 'Не удалось открыть профиль.')
    })
    return () => request.abort()
  }, [initData, attempt])

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!draft || busy) return
    if (!draft.name.trim() || !profileSlugPattern.test(draft.slug)) {
      setError('Укажи имя и адрес из 3–30 латинских букв, цифр, дефисов или знаков подчёркивания.')
      return
    }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const { profile } = await saveOwnProfile(initData, draft)
      setSaved(profile)
      setDraft(profile)
      setNotice(profile.published ? 'Профиль доступен по ссылке.' : 'Профиль сохранён и скрыт.')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось сохранить профиль.')
    } finally { setBusy(false) }
  }

  if (!draft) return error ? <div className="form-panel loop-panel">
    <p className="video-error" role="alert">{error}</p>
    <button className="outline-button" type="button" onClick={() => { setError(''); setAttempt((value) => value + 1) }}>Повторить</button>
  </div> : <p className="form-hint" role="status">Загружаем профиль…</p>

  const link = saved?.published ? publicProfileUrl(saved.slug) : null
  return <section className="form-panel loop-panel">
    <form className="loop-panel" onSubmit={save}>
      <label className="field"><span>Имя в профиле</span><input value={draft.name} maxLength={80} required disabled={busy}
        onChange={(e) => setDraft({ ...draft, name: e.currentTarget.value })} /></label>
      <label className="field"><span>Адрес профиля</span><input value={draft.slug} maxLength={30} required disabled={busy} readOnly={Boolean(saved)}
        placeholder="например, xeinty" autoCapitalize="none" autoCorrect="off" spellCheck={false}
        onChange={(e) => setDraft({ ...draft, slug: e.currentTarget.value.trim().toLowerCase() })} />
        {!saved && <small className="form-hint">После сохранения адрес закрепится за твоим профилем.</small>}</label>
      <label className="field"><span>О себе</span><textarea value={draft.bio} maxLength={500} disabled={busy}
        onChange={(e) => setDraft({ ...draft, bio: e.currentTarget.value })} /></label>
      <label className="field"><span>Контакт для связи (необязательно)</span><input value={draft.contact} maxLength={33} disabled={busy}
        placeholder="@username" onChange={(e) => setDraft({ ...draft, contact: e.currentTarget.value })} /></label>
      <label className="batch-cover-toggle"><input type="checkbox" checked={draft.published} disabled={busy}
        onChange={(e) => setDraft({ ...draft, published: e.currentTarget.checked })} />
        <span>Открыть профиль всем, у кого есть ссылка</span></label>
      <button type="submit" className="primary-button" disabled={busy}>{busy ? 'Сохраняем…' : 'Сохранить профиль'}</button>
    </form>
    {error && <p className="video-error" role="alert">{error}</p>}
    {notice && <p className="form-hint" role="status">{notice}</p>}
    {link && <label className="field"><span>Ссылка в Telegram</span><input readOnly value={telegramProfileUrl(saved!.slug)}
      onFocus={(event) => event.currentTarget.select()} /></label>}
    {link && <div className="import-actions">
      <a className="outline-button" href={link} target="_blank" rel="noreferrer"><ExternalLink size={16} aria-hidden="true" /> Открыть профиль</a>
      <button type="button" className="outline-button" onClick={async () => {
        try { await navigator.clipboard.writeText(telegramProfileUrl(saved!.slug)); setNotice('Ссылка скопирована.') }
        catch { setNotice('Выдели и скопируй ссылку из поля.') }
      }}>Скопировать ссылку</button>
    </div>}
    <p className="form-hint">Чтобы добавить запись, открой её карточку и выбери «Доступна в профиле».</p>
  </section>
}

export function ProfileBeatVisibility({ initData, beatId, listed, sold, audioPublic, coverPublic, loop, onChange, openProfile }: {
  initData: string; beatId: string; listed: boolean; sold: boolean; audioPublic: boolean; coverPublic: boolean; loop: boolean; onChange: (listed: boolean, sold: boolean, audioPublic: boolean, coverPublic: boolean) => void; openProfile: () => void
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [needsProfile, setNeedsProfile] = useState(false)

  async function toggle(visibility: string, shareAudio = audioPublic, shareCover = coverPublic) {
    if (busy) return
    setBusy(true)
    setError('')
    setNeedsProfile(false)
    try {
      const result = await setProfileBeat(initData, beatId, visibility === 'public', visibility === 'sold', shareAudio, shareCover)
      onChange(result.listed, result.sold, result.audioPublic, result.coverPublic)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось изменить видимость.')
      setNeedsProfile(Boolean(failure && typeof failure === 'object' && 'status' in failure && failure.status === 409))
    } finally { setBusy(false) }
  }

  return <section className="form-panel loop-panel cover-edit" aria-label="Публичный профиль">
    <div className="section-intro"><h2>Публичный профиль</h2></div>
    <Dropdown label="Видимость записи" value={sold ? 'sold' : listed ? 'public' : 'hidden'} disabled={busy}
      options={[{ value: 'hidden', label: 'Скрытый черновик' }, { value: 'public', label: 'Доступна в профиле' },
        ...(!loop ? [{ value: 'sold', label: 'Продан в эксклюзив' }] : [])]} onChange={(value) => void toggle(value)} />
    {listed && <label className="batch-cover-toggle">
      <input type="checkbox" checked={audioPublic} disabled={busy} onChange={(event) => void toggle('public', event.currentTarget.checked)} />
      Открыть аудио посетителям профиля
    </label>}
    {listed && <label className="batch-cover-toggle">
      <input type="checkbox" checked={coverPublic} disabled={busy} onChange={(event) => void toggle('public', audioPublic, event.currentTarget.checked)} />
      Показывать обложку в витрине
    </label>}
    {listed && <p className="form-hint">Открытый аудиофайл доступен целиком.</p>}
    {error && <p className="video-error" role="alert">{error}</p>}
    {needsProfile && <button type="button" className="outline-button" onClick={openProfile}>Создать профиль</button>}
  </section>
}
