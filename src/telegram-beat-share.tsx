import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Send } from 'lucide-react'
import { loadTelegramAudioUrl } from './cloud-beats'

type ShareBeat = { id: string; title: string; audioName?: string; cloud?: boolean; telegramSourceUrl?: string | null }
type Selection = { selecting: boolean; selectedIds: ReadonlySet<string>; locked: boolean; toggle: (id: string) => void }

const totalLimit = 60 * 1024 * 1024

function isAborted(error: unknown) {
  return error instanceof DOMException && error.name === 'AbortError'
}

function canShare(files: File[]) {
  return typeof navigator.share === 'function' && Boolean(navigator.canShare?.({ files }))
}

async function getAudio(initData: string, beat: ShareBeat, signal: AbortSignal, bytesLeft: number) {
  const request = AbortSignal.any([signal, AbortSignal.timeout(60_000)])
  const url = await loadTelegramAudioUrl(initData, beat.id, request)
  const response = await fetch(url, { signal: request, cache: 'no-store' })
  const mime = response.headers.get('content-type')?.split(';')[0]
  if (!response.ok || (mime !== 'audio/mpeg' && mime !== 'audio/wav')) {
    await response.body?.cancel()
    if (response.status === 413) throw new Error('Файл превышает лимит чтения из Telegram.')
    throw new Error('Исходное аудио недоступно или его формат не поддерживается.')
  }
  if (Number(response.headers.get('content-length')) > bytesLeft) {
    await response.body?.cancel()
    throw new Error('Общий размер превышает 60 МБ. Выбери меньше битов.')
  }
  const audio = await response.blob()
  if (!audio.size) throw new Error('Из Telegram пришёл пустой файл.')
  if (audio.size > bytesLeft) throw new Error('Общий размер превышает 60 МБ. Выбери меньше битов.')
  const extension = mime === 'audio/wav' ? '.wav' : '.mp3'
  const sourceName = (beat.audioName || beat.title).split(/[\\/]/).at(-1)?.trim() || 'Бит'
  const name = sourceName.replace(/\.(?:mp3|wav)$/i, '') + extension
  return new File([audio], name, { type: mime })
}

function download(file: File) {
  const url = URL.createObjectURL(file)
  const link = document.createElement('a')
  link.href = url
  link.download = file.name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export function TelegramBeatShare({ initData, beats, children }: {
  initData?: string
  beats: ShareBeat[]
  children: (selection: Selection) => ReactNode
}) {
  const [selecting, setSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState(() => new Set<string>())
  const [progress, setProgress] = useState('')
  const [prepared, setPrepared] = useState<File[]>([])
  const [error, setError] = useState('')
  const [separateFiles, setSeparateFiles] = useState(false)
  const [sharing, setSharing] = useState(false)
  const request = useRef<AbortController | null>(null)
  const eligible = beats.filter(({ cloud, telegramSourceUrl }) => cloud && telegramSourceUrl)
  const selected = eligible.filter(({ id }) => selectedIds.has(id))

  useEffect(() => () => request.current?.abort(), [])

  function close() {
    request.current?.abort()
    request.current = null
    setSelecting(false)
    setSelectedIds(new Set())
    setProgress('')
    setPrepared([])
    setSeparateFiles(false)
    setError('')
  }

  function toggle(id: string) {
    if (request.current || prepared.length || sharing) return
    setError('')
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function prepare() {
    if (!initData || !selected.length || request.current) return
    const controller = new AbortController()
    request.current = controller
    setError('')
    setSeparateFiles(false)
    const files: File[] = []
    let bytesLeft = totalLimit
    let title = ''
    try {
      for (const beat of selected) {
        title = beat.title
        setProgress('Получаем из Telegram · ' + (files.length + 1) + ' из ' + selected.length)
        const file = await getAudio(initData, beat, controller.signal, bytesLeft)
        files.push(file)
        bytesLeft -= file.size
      }
      if (!controller.signal.aborted) setPrepared(files)
    } catch (failure) {
      if (!controller.signal.aborted) {
        const message = failure instanceof DOMException && failure.name === 'TimeoutError'
          ? 'Telegram не ответил вовремя. Попробуй ещё раз.'
          : failure instanceof TypeError ? 'Не удалось подключиться. Попробуй ещё раз.'
          : failure instanceof Error ? failure.message : 'Не удалось получить аудио.'
        setError(title + ': ' + message)
      }
    } finally {
      if (request.current === controller) {
        request.current = null
        setProgress('')
      }
    }
  }

  async function share(files: File[]) {
    if (!canShare(files) || sharing) return
    setError('')
    setSharing(true)
    try {
      await navigator.share({ files })
    } catch (failure) {
      if (!isAborted(failure)) {
        setSeparateFiles(true)
        setError('Не удалось открыть отправку. Попробуй поделиться файлами по одному или скачай их.')
      }
    } finally { setSharing(false) }
  }

  const showingSelection = Boolean(initData && selecting)
  const shareTogether = prepared.length > 0 && !separateFiles && canShare(prepared)

  return <>
    <div className="list-header"><h2>Аудиобиблиотека</h2>
      {initData && eligible.length > 0 && !showingSelection &&
        <button type="button" className="outline-button" onClick={() => setSelecting(true)}><Send size={16} /> Отправить биты</button>}
    </div>
    {showingSelection && <div className="library-controls">
      <div className="library-results"><span role="status">{progress || 'Выбрано: ' + selected.length}</span>
        <button type="button" className="outline-button" onClick={close} disabled={sharing}>{prepared.length ? 'Закрыть' : 'Отмена'}</button>
      </div>
      {!prepared.length && <button type="button" className="primary-button" disabled={!selected.length || Boolean(progress)} onClick={prepare}>
        Подготовить файлы
      </button>}
      {shareTogether && <><button type="button" className="primary-button" disabled={sharing} onClick={() => void share(prepared)}>
        Поделиться файлами
      </button><button type="button" className="outline-button" disabled={sharing} onClick={() => setSeparateFiles(true)}>Отдельные файлы</button></>}
      {prepared.length > 0 && !shareTogether && <div>
        <p className="form-hint">Можно отправить файлы по одному или скачать их и прикрепить в Telegram.</p>
        <ul className="telegram-channel-list">{prepared.map((file, index) => <li key={index}>
          <div><strong>{file.name}</strong></div>
          {canShare([file]) && <button type="button" className="outline-button" disabled={sharing} onClick={() => void share([file])}>Поделиться</button>}
          <button type="button" className="outline-button" onClick={() => download(file)}>Скачать</button>
        </li>)}</ul>
      </div>}
      {error && <p className="video-error" role="alert">{error}</p>}
    </div>}
    {children({ selecting: showingSelection, selectedIds, locked: Boolean(progress || prepared.length || sharing), toggle })}
  </>
}
