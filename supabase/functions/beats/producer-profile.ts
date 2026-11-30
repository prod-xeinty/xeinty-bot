import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { profileSlugPattern, type ProducerProfile } from './profile-format.ts'

const profileFields = 'slug,display_name,bio,contact,published'
const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i
const pageSize = 30

function fail(error: string, status = 400) {
  return { data: { error }, status }
}

function toProfile(row: { slug: string; display_name: string; bio: string; contact: string; published: boolean }): ProducerProfile {
  return { slug: row.slug, name: row.display_name, bio: row.bio, contact: row.contact, published: row.published }
}

export async function publicProducerProfile(db: SupabaseClient, slug: string, offset: number, filters: URLSearchParams) {
  if (!profileSlugPattern.test(slug) || !Number.isSafeInteger(offset) || offset < 0) return fail('Некорректный адрес профиля.')
  const { data, error } = await db.from('producer_profiles').select('telegram_user_id,slug,display_name,bio,contact')
    .eq('slug', slug).eq('published', true).maybeSingle()
  if (error) throw error
  if (!data) return fail('Профиль не найден или сейчас скрыт.', 404)
  const bpm = (key: string) => {
    const value = Number(filters.get(key))
    return Number.isInteger(value) && value >= 1 && value <= 300 ? value : null
  }
  const kind = filters.get('kind')
  const listing = await db.rpc('find_profile_audio', {
    p_owner: data.telegram_user_id, p_kind: kind === 'beats' || kind === 'loops' ? kind : 'all',
    p_query: (filters.get('q') ?? '').trim().slice(0, 120), p_tags: (filters.get('tags') ?? '').trim().slice(0, 120),
    p_key: (filters.get('key') ?? '').slice(0, 40), p_min: bpm('min'), p_max: bpm('max'),
  })
    .order('created_at', { ascending: false }).order('id', { ascending: false }).range(offset, offset + pageSize)
  if (listing.error) throw listing.error
  const page = (listing.data as { id: string; title: string; bpm: string; musical_key: string; tags: string; is_loop_source: boolean; playable: boolean }[]).slice(0, pageSize)
  const [inbox, covers] = await Promise.all([
    db.from('loop_inbox_settings').select('telegram_user_id').eq('telegram_user_id', data.telegram_user_id).maybeSingle(),
    page.length ? db.from('beats').select('id').eq('telegram_user_id', data.telegram_user_id)
      .eq('listed_on_profile', true).eq('profile_cover_public', true).eq('sold_exclusive', false)
      .not('cover_path', 'is', null).in('id', page.map(({ id }) => id)) : { error: null, data: [] },
  ])
  if (inbox.error) throw inbox.error
  if (covers.error) throw covers.error
  const artwork = new Set(covers.data.map(({ id }) => id))
  return { data: {
    profile: { slug: data.slug, name: data.display_name, bio: data.bio, contact: data.contact, acceptsBeats: Boolean(inbox.data) },
    beats: page.map((beat) => ({ id: beat.id, title: beat.title, bpm: beat.bpm, key: beat.musical_key, tags: beat.tags, loop: beat.is_loop_source, playable: beat.playable, artwork: artwork.has(beat.id) })),
    next: listing.data.length > pageSize ? offset + pageSize : null,
  }, status: 200 }
}

export async function producerProfileAction(db: SupabaseClient, owner: number, body: Record<string, unknown>, viewer?: { username?: unknown; first_name?: unknown }) {
  if (body.action === 'profile-own') {
    const { data, error } = await db.from('producer_profiles').select(profileFields).eq('telegram_user_id', owner).maybeSingle()
    if (error) throw error
    return { data: { profile: data ? toProfile(data) : null }, status: 200 }
  }

  if (body.action === 'profile-save') {
    const name = typeof body.name === 'string' ? body.name.trim() : ''
    const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : ''
    const bio = typeof body.bio === 'string' ? body.bio.trim() : null
    const contact = typeof body.contact === 'string' ? body.contact.trim().replace(/^@/, '') : null
    if (!name || name.length > 80 || !profileSlugPattern.test(slug) || bio === null || bio.length > 500 ||
        contact === null || (contact && !/^[a-z0-9_]{4,32}$/i.test(contact)) || typeof body.published !== 'boolean') {
      return fail('Проверь имя, адрес и контакт профиля.')
    }
    const existing = await db.from('producer_profiles').select('slug').eq('telegram_user_id', owner).maybeSingle()
    if (existing.error) throw existing.error
    if (existing.data && existing.data.slug !== slug) return fail('Адрес сохранённого профиля менять нельзя.', 409)
    const fields = { display_name: name, bio, contact, published: body.published }
    const write = existing.data
      ? db.from('producer_profiles').update(fields).eq('telegram_user_id', owner)
      : db.from('producer_profiles').insert({ telegram_user_id: owner, slug, ...fields })
    const { data, error } = await write.select(profileFields).single()
    if (error?.code === '23505') return fail('Адрес занят или профиль уже сохранён. Проверь профиль и попробуй ещё раз.', 409)
    if (error) throw error
    return { data: { profile: toProfile(data) }, status: 200 }
  }

  if (body.action === 'profile-inquiry') {
    const { slug, beatId, license } = body
    if (typeof slug !== 'string' || typeof beatId !== 'string' || typeof license !== 'string' || !['MP3', 'WAV', 'Exclusive'].includes(license)) {
      return fail('Выбери бит и лицензию.')
    }
    const listing = await publicTrack(db, slug, beatId)
    if (!listing || listing.beat.is_loop_source || !listing.profile.contact) return fail('Бит недоступен для запроса.', 404)
    if (listing.profile.telegram_user_id === owner) return fail('Это твой бит.')
    const { profile, beat } = listing
    const username = typeof viewer?.username === 'string' && /^[a-z0-9_]{4,32}$/i.test(viewer.username) ? viewer.username : undefined
    const { error } = await db.from('producer_deals').insert({
      id: crypto.randomUUID(), telegram_user_id: profile.telegram_user_id, title: beat.title, beat_id: beat.id,
      request_user_id: owner, request_license: license, sale_type: license === 'Exclusive' ? 'exclusive' : 'lease',
      contact: username ? '@' + username : typeof viewer?.first_name === 'string' ? Array.from(viewer.first_name).slice(0, 80).join('') : '',
      chat_url: username ? 'https://t.me/' + username : null,
      currency: 'RUB', notes: 'Запрос из витрины · ' + license,
    })
    if (error && error.code !== '23505') throw error
    const message = 'Привет, хочу взять ' + beat.title + ' (' + license + ')'
    return { data: { chat: 'https://t.me/' + profile.contact + '?text=' + encodeURIComponent(message) }, status: 200 }
  }

  if (body.action === 'profile-beat') {
    if (typeof body.beatId !== 'string' || !uuid.test(body.beatId) || typeof body.listed !== 'boolean' || (body.coverPublic !== undefined && typeof body.coverPublic !== 'boolean') || (body.audioPublic !== undefined && typeof body.audioPublic !== 'boolean') || (body.sold !== undefined && typeof body.sold !== 'boolean') || (body.listed && body.sold === true)) {
      return fail('Проверь выбранный бит.')
    }
    if (body.listed) {
      const { data, error } = await db.from('producer_profiles').select('slug').eq('telegram_user_id', owner).maybeSingle()
      if (error) throw error
      if (!data) return fail('Сначала создай профиль.', 409)
    }
    const { data, error } = await db.from('beats').update({ listed_on_profile: body.listed, ...(typeof body.sold === 'boolean' ? { sold_exclusive: body.sold } : {}), ...(typeof body.audioPublic === 'boolean' ? { profile_audio_public: body.listed && body.audioPublic } : {}), ...(typeof body.coverPublic === 'boolean' ? { profile_cover_public: body.listed && body.coverPublic } : {}) })
      .eq('id', body.beatId).eq('telegram_user_id', owner)
      .select('listed_on_profile,sold_exclusive,profile_audio_public,profile_cover_public').maybeSingle()
    if (error) throw error
    return data ? { data: { listed: data.listed_on_profile, sold: data.sold_exclusive, audioPublic: data.profile_audio_public, coverPublic: data.profile_cover_public }, status: 200 } : fail('Бит не найден.', 404)
  }

  return fail('Неизвестное действие.')
}

export async function publicTrack(db: SupabaseClient, slug: string, id: string) {
  if (!profileSlugPattern.test(slug) || !uuid.test(id)) return null
  const profile = await db.from('producer_profiles').select('telegram_user_id,contact').eq('slug', slug).eq('published', true).maybeSingle()
  if (profile.error) throw profile.error
  if (!profile.data) return null
  const beat = await db.from('beats').select('id,title,is_loop_source,audio_path,cover_path,profile_audio_public,profile_cover_public').eq('telegram_user_id', profile.data.telegram_user_id)
    .eq('id', id).eq('listed_on_profile', true).eq('sold_exclusive', false).maybeSingle()
  if (beat.error) throw beat.error
  return beat.data ? { profile: profile.data, beat: beat.data } : null
}
