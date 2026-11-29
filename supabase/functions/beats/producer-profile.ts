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

export async function publicProducerProfile(db: SupabaseClient, slug: string, offset: number) {
  if (!profileSlugPattern.test(slug) || !Number.isSafeInteger(offset) || offset < 0) return fail('Некорректный адрес профиля.')
  const { data, error } = await db.from('producer_profiles').select('telegram_user_id,slug,display_name,bio,contact')
    .eq('slug', slug).eq('published', true).maybeSingle()
  if (error) throw error
  if (!data) return fail('Профиль не найден или сейчас скрыт.', 404)
  const listing = await db.from('beats').select('id,title,bpm,musical_key')
    .eq('telegram_user_id', data.telegram_user_id).eq('listed_on_profile', true).eq('is_loop_source', false)
    .order('created_at', { ascending: false }).order('id', { ascending: false }).range(offset, offset + pageSize)
  if (listing.error) throw listing.error
  return { data: {
    profile: { slug: data.slug, name: data.display_name, bio: data.bio, contact: data.contact },
    beats: listing.data.slice(0, pageSize).map((beat) => ({ id: beat.id, title: beat.title, bpm: beat.bpm, key: beat.musical_key })),
    next: listing.data.length > pageSize ? offset + pageSize : null,
  }, status: 200 }
}

export async function producerProfileAction(db: SupabaseClient, owner: number, body: Record<string, unknown>) {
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

  if (body.action === 'profile-beat') {
    if (typeof body.beatId !== 'string' || !uuid.test(body.beatId) || typeof body.listed !== 'boolean') {
      return fail('Проверь выбранный бит.')
    }
    if (body.listed) {
      const { data, error } = await db.from('producer_profiles').select('slug').eq('telegram_user_id', owner).maybeSingle()
      if (error) throw error
      if (!data) return fail('Сначала создай профиль.', 409)
    }
    const { data, error } = await db.from('beats').update({ listed_on_profile: body.listed })
      .eq('id', body.beatId).eq('telegram_user_id', owner).eq('is_loop_source', false)
      .select('listed_on_profile').maybeSingle()
    if (error) throw error
    return data ? { data: { listed: data.listed_on_profile }, status: 200 } : fail('Бит не найден.', 404)
  }

  return fail('Неизвестное действие.')
}
