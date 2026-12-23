export default defineEventHandler(async (event) => {
  checkOrigin(event)
  await backend(event, `/api/favorites/${equipmentId(event)}`, { method: 'PUT' })
  return sendNoContent(event)
})
