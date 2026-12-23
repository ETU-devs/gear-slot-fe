import type { Equipment } from '#shared/types/api'

export default defineEventHandler((event) => {
  const { search, status } = getQuery(event)
  return backend<Equipment[]>(event, '/api/favorites', { query: { search, status } })
})
