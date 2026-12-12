import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

import { profileSlugPattern } from './profile-format.ts'
type Fields = Record<string, unknown>
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i

export async function discovery(db: SupabaseClient, actor: number, body: Fields, username?: unknown) {
  const fail = (error: string, status = 400) => ({ status, data: { error } })
  const { op, mode, kind, request, track } = body
  const p: Fields = {}
  if (op === 'subscription') {
    const { operation, slug } = body
    if (typeof operation !== 'string' || !['list', 'status', 'follow', 'unfollow'].includes(operation))
      return fail('Неизвестное действие.')
    if (operation !== 'list' && (typeof slug !== 'string' || !profileSlugPattern.test(slug)))
      return fail('Проверь адрес профиля.')
    const { data, error } = await db.rpc('creator_subscription', {
      actor,
      target: operation === 'list' ? '' : slug,
      operation,
    })
    if (error) throw error
    if (!data) return fail('Автор сейчас недоступен.', 404)
    return { data, status: 200 }
  }
  if (op === 'activity') {
    const { ids, event } = body
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 20 ||
      !ids.every((id) => typeof id === 'string' && uuid.test(id)) ||
      !['view', 'like', 'unlike'].includes(String(event)) ||
      (event !== 'view' && ids.length !== 1)
    )
      return fail('Некорректное действие.')
    const { data, error } = await db.rpc('request_activity', { actor, ids, event })
    if (error) throw error
    return { status: 200, data: { stats: data } }
  }
  if (op === 'read') {
    if (
      typeof mode !== 'string' ||
      !['feed', 'mine', 'sent', 'catalog', 'replies', 'manage', 'pick'].includes(mode)
    )
      return fail('Неизвестный раздел.')
    p.mode = mode
    if (mode === 'catalog') {
      p.following = body.following === true
      if (typeof body.author === 'string' && profileSlugPattern.test(body.author)) p.author = body.author
    }
    p.query = typeof body.query === 'string' ? body.query.trim().slice(0, 500) : ''
    p.kind = kind === 'beat' || kind === 'loop' ? kind : ''
    p.key = typeof body.key === 'string' ? body.key.slice(0, 40) : ''
    p.offset = Number(body.offset ?? 0)
    if (!Number.isInteger(p.offset) || Number(p.offset) < 0 || Number(p.offset) > 1000000)
      return fail('Проверь номер страницы.')
    for (const k of ['min', 'max']) {
      if (!body[k]) continue
      const value = Number(body[k])
      if (!Number.isInteger(value) || value < 1 || value > 300) return fail('BPM должен быть от 1 до 300.')
      p[k] = value
    }
    if (Number(p.min) > Number(p.max)) return fail('Проверь диапазон BPM.')
    if (mode === 'pick' || mode === 'replies') {
      if (typeof request !== 'string' || !uuid.test(request)) return fail('Выбери запрос.')
      p.request = request
    }
    const { data, error } = await db.rpc('discovery_read', { actor, params: p })
    if (error) throw error
    const rows = data.slice(0, 20)
    if (rows.length && ['feed', 'mine', 'sent'].includes(mode)) {
      const stats = await db.rpc('request_activity', {
        actor,
        ids: rows.map((r: { id: string }) => r.id),
        event: 'read',
      })
      if (stats.error) throw stats.error
      for (const row of rows)
        Object.assign(
          row,
          stats.data.find((s: { id: string }) => s.id === row.id),
        )
    }
    return { status: 200, data: { rows, more: data.length > 20 } }
  }

  if (typeof op !== 'string' || !['create', 'send', 'list', 'withdraw', 'close', 'unlist'].includes(op))
    return fail('Неизвестное действие.')
  p.op = op
  if (['send', 'withdraw', 'close'].includes(op)) {
    if (typeof request !== 'string' || !uuid.test(request)) return fail('Выбери запрос.')
    p.request = request
  }
  if (op !== 'create' && op !== 'close') {
    if (typeof track !== 'string' || !uuid.test(track)) return fail('Выбери запись.')
    p.track = track
  }
  if (op === 'create' || op === 'list') {
    if (kind !== 'beat' && kind !== 'loop') return fail('Выбери тип записи.')
    p.kind = kind
    const limits = op === 'create' ? { title: 90, refs: 500, details: 600, budget: 60 } : { refs: 500 }
    for (const [field, limit] of Object.entries(limits)) {
      const value = body[field]
      if (typeof value !== 'string' || value.length > limit || value.includes('\0'))
        return fail('Проверь заполнение полей.')
      p[field] = value.trim()
    }
    if (op === 'create' && !p.title) return fail('Добавь заголовок запроса.')
  }
  const handle = typeof username === 'string' && /^[a-z0-9_]{1,32}$/i.test(username) ? username : ''
  if (!handle && (op === 'create' || op === 'send'))
    return fail('Добавь имя пользователя в Telegram и заново открой XEINTY.')
  const { data, error } = await db.rpc('discovery_write', { actor, handle, params: p })
  if (error) throw error
  if (!data) return fail('Запрос закрыт, запись недоступна или действие уже выполнено. Обнови список.', 409)
  return { status: 200, data: { ok: true } }
}
