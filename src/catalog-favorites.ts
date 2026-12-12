import { useEffect, useState } from 'react'

type Favorite = {
  slug: string
  id: string
  title: string
  name?: string
  bpm?: string
  key?: string
  tags?: string
  refs?: string
  artwork?: boolean
  kind?: 'beat' | 'loop'
}
const storageKey = 'xeinty-catalog-favorites'

function readFavorites(): Favorite[] {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]')
    return Array.isArray(saved)
      ? saved.filter(
          (item) =>
            item && typeof item.slug === 'string' && typeof item.id === 'string' && typeof item.title === 'string',
        )
      : []
  } catch {
    return []
  }
}

export function useCatalogFavorites() {
  const [favorites, setFavorites] = useState(readFavorites)
  const [persisted, setPersisted] = useState(true)
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) setFavorites(readFavorites())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function isFavorite(slug: string, id: string) {
    return favorites.some((item) => item.slug === slug && item.id === id)
  }
  function toggleFavorite(item: Favorite) {
    const updated = isFavorite(item.slug, item.id)
      ? favorites.filter((f) => f.slug !== item.slug || f.id !== item.id)
      : [...favorites, item]
    setFavorites(updated)
    try {
      localStorage.setItem(storageKey, JSON.stringify(updated))
      setPersisted(true)
    } catch {
      setPersisted(false)
    }
  }
  return { favorites, isFavorite, toggleFavorite, persisted }
}
