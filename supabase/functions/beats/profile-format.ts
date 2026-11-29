export const profileSlugPattern = /^[a-z0-9][a-z0-9_-]{2,29}$/

export type ProducerProfile = {
  slug: string
  name: string
  bio: string
  contact: string
  published: boolean
}

export type PublicProfile = Omit<ProducerProfile, 'published'>
export type PublicProfileBeat = { id: string; title: string; bpm: string; key: string }
