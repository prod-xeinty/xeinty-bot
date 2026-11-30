import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Download } from 'lucide-react'
import type { ProducerDeal } from './cloud-beats'

export function LicenseExport({ deal, title, date, price, close }: {
  deal: ProducerDeal; title: string; date: string; price: string; close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { dialog.current?.showModal() }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const read = (field: string) => String(form.get(field) ?? '').trim()
    const seller = read('seller')
    const buyer = read('buyer')
    const terms = read('terms')
    const format = read('format')
    if (!seller || !buyer || !terms || !format) { setError('Заполни имена сторон и согласованные условия.'); return }
    setBusy(true)
    setError('')
    try {
      const { downloadLicense } = await import('./license-pdf')
      await downloadLicense({ reference: deal.id, title, date, price, seller, buyer, terms, format })
      close()
    } catch {
      setError('Не удалось скачать PDF. Попробуй повторить.')
    } finally { setBusy(false) }
  }

  const format = deal.sale_type === 'exclusive' ? 'Exclusive' : deal.request_license ?? ''
  return <dialog ref={dialog} className="license-dialog" aria-labelledby="license-heading"
    onCancel={(event) => { if (busy) event.preventDefault(); else close() }}>
    <form className="form-panel loop-panel" onSubmit={submit}>
      <div className="section-intro"><h2 id="license-heading">PDF-лицензия</h2><p>{title} · {date}{price && ' · ' + price}</p></div>
      <div className="field-grid">
        <label className="field"><span>Правообладатель</span><input name="seller" autoComplete="off" required maxLength={120} disabled={busy} /></label>
        <label className="field"><span>Лицензиат</span><input name="buyer" defaultValue={deal.contact} required maxLength={120} disabled={busy} /></label>
      </div>
      <label className="field"><span>Тип лицензии</span><input name="format" defaultValue={format} placeholder="Например, WAV" required maxLength={80} disabled={busy} /></label>
      <label className="field"><span>Согласованные условия</span><textarea name="terms" rows={5} required maxLength={6000} disabled={busy}
        placeholder="Укажи права, ограничения, срок и другие условия, которые вы согласовали." /></label>
      {error && <p className="video-error" role="alert">{error}</p>}
      <div className="import-actions">
        <button type="submit" className="primary-button" disabled={busy}><Download size={16} /> {busy ? 'Готовим PDF…' : 'Скачать PDF'}</button>
        <button type="button" className="outline-button" disabled={busy} onClick={close}>Отмена</button>
      </div>
    </form>
  </dialog>
}
