import type { Booking } from '#shared/types/api'

export default defineEventHandler(async (event) => {
  checkOrigin(event)
  return backend<Booking>(event, bookingPath(event), { method: 'PATCH', body: await readBody(event) })
})
