import type { Equipment } from '#shared/types/api'

export default defineEventHandler(async (event) => {
  checkOrigin(event)
  return backend<Equipment>(event, `/api/equipment/${equipmentId(event)}`, { method: 'PATCH', body: await readBody(event) })
})
