export default defineEventHandler(event => backend<number[]>(event, '/api/favorites/ids'))
