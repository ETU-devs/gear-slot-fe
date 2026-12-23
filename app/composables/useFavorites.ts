import { apiMessage, apiStatus } from '~/utils/apiError'

export const favoritesKey: InjectionKey<{
  ids: ComputedRef<Set<number>>
  pending: Ref<number[]>
  ready: ComputedRef<boolean>
  toggle: (id: number) => Promise<void>
}> = Symbol('favorites')

export function useFavorites() {
  const api = useGearApi()
  const toast = useToast()
  const { user } = useSession()
  const pending = useState<number[]>('gear:favorite-pending', () => [])
  const request = useAsyncData('gear:favorite-ids', (_app, { signal }) =>
    api<number[]>('/api/favorites/ids', { signal }))
  const ids = computed(() => new Set(request.data.value))
  const ready = computed(() => request.status.value === 'success')

  async function toggle(id: number) {
    if (!ready.value || pending.value.includes(id)) return
    const owner = user.value?.id
    const removing = ids.value.has(id)
    pending.value.push(id)
    try {
      await api(`/api/favorites/${id}`, { method: removing ? 'DELETE' : 'PUT' })
      if (user.value?.id !== owner) return
      const next = new Set(ids.value)
      if (removing) next.delete(id)
      else next.add(id)
      request.data.value = [...next]
      if (request.status.value === 'pending') await request.refresh()
    } catch (error) {
      if (apiStatus(error) !== 401) {
        toast.add({ color: 'error', title: apiStatus(error) === 404 ? 'Оборудование не найдено' : apiMessage(error) })
      }
    } finally {
      if (user.value?.id === owner) pending.value = pending.value.filter(value => value !== id)
    }
  }

  provide(favoritesKey, { ids, pending, ready, toggle })
  return request
}
