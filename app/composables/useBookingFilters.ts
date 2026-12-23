import { parseDate } from '@internationalized/date'
import type { CalendarDate } from '@internationalized/date'
import { localDayRange } from '~/utils/availability'

export function useBookingsLink() {
  return useState('gear:bookings-link', () => '/bookings')
}

function readDate(value: unknown) {
  if (typeof value !== 'string') return
  try {
    return parseDate(value)
  } catch {
    return undefined
  }
}

export function useBookingFilters(timeZone: Ref<string | undefined>) {
  const route = useRoute()
  const router = useRouter()
  const link = useBookingsLink()
  const { user } = useSession()
  const text = computed(() => typeof route.query.search === 'string' ? route.query.search.trim() : '')
  const search = ref(text.value)
  const from = computed(() => readDate(route.query.from))
  const to = computed(() => readDate(route.query.to))
  const active = computed(() => Boolean(text.value || from.value || to.value))
  const start = computed(() => from.value && timeZone.value ? localDayRange(from.value, timeZone.value)?.start : undefined)
  const end = computed(() => to.value && timeZone.value ? localDayRange(to.value, timeZone.value)?.end : undefined)
  const validation = computed(() => {
    if ((route.query.from && !from.value) || (route.query.to && !to.value)) return 'Проверьте формат дат.'
    if (from.value && to.value && from.value.compare(to.value) > 0) return 'Дата начала не может быть позже даты окончания.'
    if ((from.value && !start.value) || (to.value && !end.value)) {
      if (timeZone.value) return 'Выберите другую дату.'
    }
    return ''
  })
  const query = computed(() => {
    if (validation.value) return
    const params: Record<string, string> = {}
    if (text.value) params.search = text.value
    if (from.value || to.value) {
      if (!timeZone.value) return
      if (start.value) params.from = start.value.toISOString()
      if (end.value) params.to = end.value.toISOString()
    }
    return params
  })

  let timer: ReturnType<typeof setTimeout> | undefined
  function apply(start?: CalendarDate, end?: CalendarDate) {
    clearTimeout(timer)
    const query = { search: search.value.trim() || undefined, from: start?.toString(), to: end?.toString() }
    return router.replace({ query })
  }

  function updateSearch(value: string) {
    clearTimeout(timer)
    search.value = value
    timer = setTimeout(() => apply(from.value, to.value), 350)
  }

  function reset() {
    search.value = ''
    return apply()
  }

  watch(text, (value) => {
    clearTimeout(timer)
    search.value = value
  })
  onBeforeRouteLeave(() => {
    clearTimeout(timer)
    if (user.value) link.value = route.fullPath
  })
  onScopeDispose(() => clearTimeout(timer))

  return { search, from, to, active, validation, query, apply, updateSearch, reset }
}
