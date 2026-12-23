import type { Booking } from '#shared/types/api'

export default defineEventHandler((event) => {
  const { search, from, to } = getQuery(event)
  return backend<Booking[]>(event, '/api/bookings', { query: { search, from, to } })
})
