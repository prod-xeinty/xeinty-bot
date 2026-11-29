import { useState, type FormEvent } from 'react'
import { Dropdown } from './choice-menu'
import { fillTemplate, type beatCaptionValues } from './telegram-settings'

const storageKey = 'xeinty-youtube-presets'
const emptyPreset = { id: '', name: '', title: '', description: '', keywords: '' }
export type YoutubePreset = typeof emptyPreset

export function readYoutubePresets(): YoutubePreset[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    if (!Array.isArray(saved)) return []
    return saved.filter((item): item is YoutubePreset => item != null &&
      Object.keys(emptyPreset).every((key) => typeof item[key] === 'string'))
  } catch { return [] }
}

export function saveYoutubePresets(presets: YoutubePreset[]) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(presets))
    return true
  } catch { return false }
}

const fields = [
  { key: 'title', label: 'Заголовок', example: '{{название}} | Dark Trap Type Beat', limit: 300 },
  { key: 'description', label: 'Описание', example: 'Темп: {{bpm}} BPM · Тональность: {{тональность}}', limit: 5000 },
  { key: 'keywords', label: 'Ключевые слова через запятую', example: 'dark trap, type beat, {{название}}', limit: 1000 },
] as const

export function YoutubePresetEditor({ presets, onChange }: {
  presets: YoutubePreset[]
  onChange: (presets: YoutubePreset[]) => boolean
}) {
  const [draft, setDraft] = useState<YoutubePreset>()

  function save(event: FormEvent) {
    event.preventDefault()
    if (!draft || !draft.name.trim() || !draft.title.trim()) return
    const preset = { ...draft, id: draft.id || crypto.randomUUID(), name: draft.name.trim(), title: draft.title.trim() }
    const next = draft.id ? presets.map((item) => item.id === draft.id ? preset : item) : [...presets, preset]
    if (onChange(next)) setDraft(undefined)
  }

  return <section className="form-panel batch-panel" aria-label="Пресеты YouTube">
    <h2>Пресеты YouTube</h2>
    <button type="button" className="outline-button" onClick={() => setDraft({ ...emptyPreset })}>Создать пресет</button>
    {presets.length > 0 && <ul className="telegram-channel-list">{presets.map((item) => <li key={item.id}>
      <div><strong>{item.name}</strong></div>
      <button type="button" className="outline-button" onClick={() => setDraft(item)}>Изменить</button>
    </li>)}</ul>}
    {draft && <form className="caption-template field" onSubmit={save}>
      <label className="field"><span>Название пресета</span><input required maxLength={80} value={draft.name}
        onChange={(event) => setDraft({ ...draft, name: event.currentTarget.value })} /></label>
      <p className="form-hint">Можно подставить данные бита: {'{{название}}, {{bpm}}, {{тональность}}, {{теги}}'}.</p>
      {fields.map(({ key, label, example, limit }) => {
        const props = { placeholder: example, maxLength: limit, value: draft[key],
          onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft({ ...draft, [key]: event.currentTarget.value }) }
        return <label className="field" key={key}><span>{label}</span>
          {key === 'description' ? <textarea {...props} /> : <input {...props} required={key === 'title'} />}
        </label>
      })}
      <div className="video-save-actions">
        <button type="submit" className="outline-button">Сохранить пресет</button>
        <button type="button" className="outline-button" onClick={() => setDraft(undefined)}>Отмена</button>
        {draft.id && <button type="button" className="outline-button" onClick={() => {
          if (onChange(presets.filter(({ id }) => id !== draft.id))) setDraft(undefined)
        }}>Удалить пресет</button>}
      </div>
    </form>}
  </section>
}

type YoutubeFields = { youtubeTitle: string; youtubeDescription: string; youtubeKeywords: string }

export function YoutubePresetPicker({ presets, values, onApply }: {
  presets: YoutubePreset[]
  values: ReturnType<typeof beatCaptionValues>
  onApply: (fields: YoutubeFields) => void
}) {
  const [id, setId] = useState('')
  const [error, setError] = useState('')
  const preset = presets.find((item) => item.id === id)
  if (!presets.length) return null

  function apply() {
    if (!preset) return
    const title = fillTemplate(preset.title, values)
    const description = fillTemplate(preset.description, values)
    const keywords = fillTemplate(preset.keywords, values)
    const missing = new Set([...title.missing, ...description.missing, ...keywords.missing])
    if (missing.size) {
      setError('Заполни данные бита: ' + [...missing].join(', ') + '.')
      return
    }
    const youtubeTitle = title.filled.trim()
    const youtubeDescription = description.filled.trim()
    const tags = keywords.filled.split(',').map((tag) => tag.trim()).filter(Boolean)
    const youtubeKeywords = tags.join(', ')
    if (!youtubeTitle || youtubeTitle.length > 100 || /[<>\r\n]/.test(youtubeTitle) ||
        new TextEncoder().encode(youtubeDescription).length > 5000 || /[<>]/.test(youtubeDescription)) {
      setError('Проверь заголовок (до 100 символов) и описание (до 5000 байт). Удали знаки < и >.')
      return
    }
    if (tags.join(',').length + tags.filter((tag) => tag.includes(' ')).length * 2 > 500 || youtubeKeywords.length > 500) {
      setError('Сократи ключевые слова YouTube до 500 символов.')
      return
    }
    setError('')
    onApply({ youtubeTitle, youtubeDescription, youtubeKeywords })
  }

  return <div className="caption-tools">
    <Dropdown label="Пресет YouTube" value={preset?.id ?? ''} onChange={(value) => { setId(value); setError('') }}
      options={presets.map(({ id: value, name: label }) => ({ value, label }))} />
    {preset && <><button type="button" className="outline-button" onClick={apply}>Применить пресет</button>
      <p className="form-hint">Пресет заменит заголовок, описание и ключевые слова. После этого их можно изменить.</p></>}
    {error && <p className="video-error" role="alert">{error}</p>}
  </div>
}
