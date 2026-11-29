import { demoOffer } from './offer.ts'

const idPattern = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i
const accessCode = Deno.env.get('XEINTY_SHOP_TEST_ACCESS_CODE')
const shopId = Deno.env.get('XEINTY_YOOKASSA_TEST_SHOP_ID')
const shopKey = Deno.env.get('XEINTY_YOOKASSA_TEST_SECRET')
const shopUrl = Deno.env.get('XEINTY_SHOP_TEST_URL')
const page = shopUrl ? new URL(shopUrl) : null
const integration = 'xeinty-beat-shop-test-v1'
const testWallet = '4100116075156746'

class CheckoutError extends Error {
  constructor(message: string, readonly status = 400) { super(message) }
}

type ProviderObject = {
  id?: string
  status?: string
  test?: boolean
  paid?: boolean
  created_at?: string
  amount?: { value: string; currency: string }
  confirmation?: { confirmation_url?: string }
  deal?: { id?: string; settlements?: { type: string; amount: { value: string; currency: string } }[] }
  metadata?: { order_id?: string; integration?: string }
}

function sameAmount(value: ProviderObject['amount'], expected: ProviderObject['amount']) {
  return value?.value === expected?.value && value?.currency === expected?.currency
}

async function yoo(path: string, payload?: object, key?: string): Promise<ProviderObject> {
  const headers = new Headers({ Authorization: 'Basic ' + btoa(shopId + ':' + shopKey) })
  if (key) headers.set('Idempotence-Key', key)
  if (payload) headers.set('Content-Type', 'application/json')
  const response = await fetch('https://api.yookassa.ru/v3/' + path, {
    method: payload ? 'POST' : 'GET', headers,
    body: payload ? JSON.stringify(payload) : undefined,
    signal: AbortSignal.timeout(10_000),
  })
  const result = await response.json()
  if (!response.ok) {
    console.warn('Sandbox operation rejected by YooKassa', response.status, result?.code)
    throw new CheckoutError('ЮKassa не приняла запрос. Проверь настройки тестовой площадки или повтори попытку.', 502)
  }
  if (result.test !== true) throw new CheckoutError('Площадка ЮKassa должна быть тестовой.', 503)
  return result
}

function readPayment(payment: ProviderObject, orderId: string) {
  const settlement = payment.deal?.settlements?.find((item) => item.type === 'payout')
  if (!payment.id || !idPattern.test(payment.id) || payment.metadata?.order_id !== orderId ||
      payment.metadata.integration !== integration || !sameAmount(payment.amount, demoOffer.amount) ||
      !sameAmount(settlement?.amount, demoOffer.sellerAmount) || !payment.deal?.id) {
    throw new CheckoutError('Не найден тестовый платёж этого заказа.', 404)
  }
  return {
    paymentId: payment.id,
    dealId: payment.deal.id,
    status: payment.status === 'succeeded' && payment.paid ? 'succeeded'
      : payment.status === 'canceled' ? 'canceled' : 'pending',
  }
}

Deno.serve(async (request) => {
  const origin = request.headers.get('origin')
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Vary': 'Origin',
  })
  const json = (body: object, status = 200) => Response.json(body, { status, headers })
  if (!page || page.protocol !== 'https:' || page.username || page.password || page.hash || page.search ||
      !accessCode || accessCode.length < 24 || !shopId || !shopKey) {
    return json({ error: 'Песочница ещё не настроена.' }, 503)
  }
  if (origin !== page.origin) return json({ error: 'Откройте тестовую витрину.' }, 403)
  headers.set('Access-Control-Allow-Origin', origin)
  headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS')
  headers.set('Access-Control-Allow-Headers', 'content-type, x-shop-test-code')
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return json({ error: 'Метод не поддерживается.' }, 405)
  if (request.headers.get('x-shop-test-code') !== accessCode) return json({ error: 'Код доступа не подошёл.' }, 401)

  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body.orderId !== 'string' || !idPattern.test(body.orderId)) {
      throw new CheckoutError('Некорректный номер тестового заказа.')
    }
    const orderId = body.orderId.toLowerCase()
    const metadata = { order_id: orderId, integration }
    if (body.action === 'start') {
      // Both operations are idempotent when a browser retries after a timeout.
      const deal = await yoo('deals', { type: 'safe_deal', fee_moment: 'deal_closed', metadata }, 'deal-' + orderId)
      if (!deal.id) throw new CheckoutError('ЮKassa не вернула номер сделки.', 502)
      const payment = await yoo('payments', {
        amount: demoOffer.amount,
        capture: true,
        description: 'XEINTY — тестовая покупка NO SIGNAL',
        confirmation: { type: 'redirect', return_url: page.href },
        deal: { id: deal.id, settlements: [{ type: 'payout', amount: demoOffer.sellerAmount }] },
        metadata,
      }, 'pay-' + orderId)
      const result = readPayment(payment, orderId)
      const destination = payment.confirmation?.confirmation_url
      if (result.status === 'pending') {
        const url = destination ? new URL(destination) : null
        if (!url || url.protocol !== 'https:' || url.username || url.password ||
            !['yoomoney.ru', 'yookassa.ru'].some((domain) => url.hostname === domain || url.hostname.endsWith('.' + domain))) {
          throw new CheckoutError('ЮKassa не вернула ссылку для оплаты.', 502)
        }
        return json({ ...result, redirect: url.href })
      }
      return json(result)
    }

    if (body.action !== 'status' && body.action !== 'payout') throw new CheckoutError('Неизвестное действие.')
    if (typeof body.paymentId !== 'string' || !idPattern.test(body.paymentId)) throw new CheckoutError('Некорректный номер платежа.')
    const payment = await yoo('payments/' + body.paymentId)
    const result = readPayment(payment, orderId)
    if (body.action === 'status') return json(result)

    if (result.status !== 'succeeded') throw new CheckoutError('Сначала завершите тестовую оплату.', 409)
    const age = Date.now() - Date.parse(payment.created_at ?? '')
    if (!Number.isFinite(age) || age < -60_000 || age > 60 * 60_000) {
      throw new CheckoutError('Для тестовой выплаты начните новый заказ.', 409)
    }
    const payout = await yoo('payouts', {
      amount: demoOffer.sellerAmount,
      description: 'XEINTY — тестовая выплата',
      deal: { id: result.dealId },
      payout_destination_data: { type: 'yoo_money', account_number: testWallet },
      metadata,
    }, 'payout-' + orderId)
    return json({ ...result, payoutStatus: payout.status === 'succeeded' ? 'succeeded' : payout.status === 'canceled' ? 'canceled' : 'pending' })
  } catch (error) {
    if (error instanceof CheckoutError) return json({ error: error.message }, error.status)
    console.warn('XEINTY sandbox request failed', error instanceof Error ? error.name : 'Unknown error')
    return json({ error: 'Сервис не ответил. Повторите запрос.' }, 502)
  }
})
