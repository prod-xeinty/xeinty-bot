import { useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { demoOffer } from '../supabase/functions/beat-shop/offer'
import './shop.css'

type Status = 'pending' | 'succeeded' | 'canceled'
type Order = { orderId: string; paymentId?: string }
type Result = { paymentId: string; status: Status; redirect?: string; payoutStatus?: Status }
type Action = 'start' | 'status' | 'payout'

const projectUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const storageKey = 'xeinty-shop-sandbox-order'
const price = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 })
const statusText = { pending: 'ЮKassa ждёт подтверждения', succeeded: 'Оплата подтверждена ЮKassa', canceled: 'Оплата отменена' }
const payoutText = { pending: 'Выплата обрабатывается', succeeded: 'Тестовая выплата подтверждена', canceled: 'Выплата отменена' }

function readOrder(): Order | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')
    return typeof saved?.orderId === 'string' ? saved : undefined
  } catch { return undefined }
}

function Shop() {
  const [order, setOrder] = useState(readOrder)
  const [code, setCode] = useState('')
  const [result, setResult] = useState<Result>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pending = result?.status !== 'succeeded' && result?.status !== 'canceled'

  async function run(action: Action) {
    if (busy || !projectUrl || !code.trim()) return
    setError('')
    setBusy(true)
    try {
      const current: Order = order ?? { orderId: crypto.randomUUID() }
      sessionStorage.setItem(storageKey, JSON.stringify(current))
      setOrder(current)
      const response = await fetch(projectUrl + '/functions/v1/beat-shop', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Shop-Test-Code': code.trim() },
        body: JSON.stringify({ action, orderId: current.orderId, paymentId: current.paymentId }),
        cache: 'no-store',
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error ?? 'Песочница недоступна.')
      if (!data.paymentId || !data.status) throw new Error('Песочница не вернула статус платежа.')
      const next = { orderId: current.orderId, paymentId: data.paymentId }
      sessionStorage.setItem(storageKey, JSON.stringify(next))
      setOrder(next)
      setResult(data)
      if (action === 'start' && data.redirect) window.location.assign(data.redirect)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось выполнить запрос.')
    } finally { setBusy(false) }
  }

  function reset() {
    sessionStorage.removeItem(storageKey)
    setOrder(undefined)
    setResult(undefined)
    setError('')
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(order?.paymentId ? 'status' : 'start')
  }

  return <main className="shop">
    <header><strong>XEINTY</strong><span>Тестовая витрина</span></header>
    <article>
      <p className="shop-license">{demoOffer.license}</p>
      <h1>{demoOffer.title}</h1>
      <p className="shop-price">{price.format(Number(demoOffer.amount.value))}</p>
      <p>Проверка покупки и выплаты на тестовых данных ЮKassa. Реальные деньги не списываются.</p>
      <form onSubmit={submit}>
        <label htmlFor="access">Код доступа к песочнице</label>
        <input id="access" type="password" autoComplete="off" value={code} onChange={(event) => setCode(event.target.value)} required />
        <button type="submit" disabled={busy || !projectUrl}>{busy ? 'Подождите…' : order?.paymentId ? 'Проверить оплату' : 'Тестовая оплата'}</button>
      </form>
      {!projectUrl && <p role="status">Песочница ещё не подключена.</p>}
      {error && <p className="shop-error" role="alert">{error}</p>}
      {order?.paymentId && !result && <p role="status">Введите код ещё раз, чтобы проверить оплату после возврата.</p>}
      {result && <p role="status">{statusText[result.status]}</p>}
      {result?.payoutStatus && <p role="status">{payoutText[result.payoutStatus]}</p>}
      <div className="shop-actions">
        {order?.paymentId && pending && <button type="button" disabled={busy || !code} onClick={() => void run('start')}>Продолжить оплату</button>}
        {result?.status === 'succeeded' && result.payoutStatus !== 'succeeded' && <button type="button" disabled={busy || !code} onClick={() => void run('payout')}>
          {result.payoutStatus === 'pending' ? 'Проверить выплату' : 'Тестовая выплата'} {price.format(Number(demoOffer.sellerAmount.value))}
        </button>}
        {order && <button type="button" disabled={busy} onClick={reset}>Новый тестовый заказ</button>}
      </div>
    </article>
  </main>
}

createRoot(document.getElementById('root')!).render(<Shop />)
