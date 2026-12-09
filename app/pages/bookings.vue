<script setup lang="ts">
import { getLocalTimeZone, today } from '@internationalized/date'
import type { CalendarDate } from '@internationalized/date'
import type { Booking, Equipment } from '#shared/types/api'
import { apiMessage, apiStatus } from '~/utils/apiError'
import { bookingDayKeys } from '~/utils/bookingTime'

definePageMeta({ requiresAuth: true })
useSeoMeta({ title: 'Мои бронирования' })

const api = useGearApi()
const { user } = useSession()
const selected = shallowRef<Booking>()
const cancelOpen = ref(false)
const editOpen = ref(false)
const timeZone = ref<string>()
const selectedDay = shallowRef<CalendarDate>()
const view = useCookie<'list' | 'calendar'>('gear-bookings-view', { default: () => 'list' })
const calendarView = computed(() => view.value === 'calendar')
const views = [
  { value: 'list', label: 'Список', icon: 'i-lucide-list' },
  { value: 'calendar', label: 'Календарь', icon: 'i-lucide-calendar-days' }
] as const

onMounted(() => {
  timeZone.value = getLocalTimeZone()
  selectedDay.value = today(timeZone.value)
})

const formatter = computed(() => new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: timeZone.value ?? 'UTC'
}))

const { data, status, error, refresh } = await useAsyncData('gear:bookings', async (_app, { signal }) => {
  const bookings = (await api<Booking[]>('/api/bookings', { signal }))
    .filter(booking => booking.user_id === user.value?.id)
  let equipment: Equipment[] = []
  let namesUnavailable = false
  if (bookings.some(booking => !booking.equipment?.name)) {
    try {
      equipment = await api<Equipment[]>('/api/equipment', { signal })
    } catch (error) {
      if (apiStatus(error) === 401) throw error
      namesUnavailable = true
    }
  }
  return { bookings, equipment, namesUnavailable }
})
if (import.meta.server && apiStatus(error.value) === 401) await navigateTo('/login', { replace: true })

const names = computed(() => new Map(data.value?.equipment.map(item => [item.id, item.name])))
const bookingsByDay = computed(() => {
  const days = new Map<string, Booking[]>()
  const zone = timeZone.value
  if (!zone) return days
  for (const booking of data.value?.bookings ?? []) {
    for (const key of bookingDayKeys(booking.start_time, booking.end_time, zone)) {
      const group = days.get(key)
      if (group) group.push(booking)
      else days.set(key, [booking])
    }
  }
  return days
})
const markedDays = computed(() => new Set(bookingsByDay.value.keys()))
const visibleBookings = computed(() => calendarView.value && selectedDay.value
  ? bookingsByDay.value.get(selectedDay.value.toString()) ?? []
  : data.value?.bookings ?? [])
const selectedDayLabel = computed(() => {
  if (!selectedDay.value || !timeZone.value) return ''
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(selectedDay.value.toDate('UTC'))
})

function equipmentName(booking: Booking) {
  return booking.equipment?.name || names.value.get(booking.equipment_id) || `Оборудование №${booking.equipment_id}`
}

function confirmCancel(booking: Booking) {
  selected.value = booking
  cancelOpen.value = true
}

function editBooking(booking: Booking) {
  selected.value = booking
  editOpen.value = true
}

function onCancelled(id: number) {
  if (data.value) data.value = { ...data.value, bookings: data.value.bookings.filter(booking => booking.id !== id) }
  refresh()
}
</script>

<template>
  <div class="page-stack">
    <section class="glass page-hero">
      <div class="hero-content">
        <span class="feature-icon"><UIcon name="i-lucide-calendar-days" /></span>
        <h1>Мои бронирования</h1>
        <p>Просматривайте свои бронирования, меняйте время или отменяйте бронь, если планы изменились.</p>
      </div>
      <div
        class="hero-art"
        aria-hidden="true"
      >
        <span class="hero-orbit" />
        <span class="hero-object"><UIcon name="i-lucide-calendar-check-2" /></span>
        <span class="hero-mini"><UIcon name="i-lucide-clock-3" /></span>
      </div>
    </section>

    <section
      class="catalog-section"
      aria-labelledby="booking-results"
      :aria-busy="status === 'pending'"
    >
      <div class="section-heading">
        <h2 id="booking-results">
          Просмотр бронирований
        </h2>
        <div class="flex flex-wrap gap-2">
          <div
            role="group"
            aria-label="Режим просмотра"
            class="flex flex-wrap gap-1"
          >
            <UButton
              v-for="option in views"
              :key="option.value"
              :icon="option.icon"
              :aria-pressed="option.value === (calendarView ? 'calendar' : 'list')"
              :variant="option.value === (calendarView ? 'calendar' : 'list') ? 'solid' : 'soft'"
              @click="view = option.value"
            >
              {{ option.label }}
            </UButton>
          </div>
          <UButton
            to="/equipment"
            icon="i-lucide-layout-grid"
            variant="soft"
          >
            Перейти в каталог
          </UButton>
        </div>
      </div>
      <div
        v-if="(status === 'pending' && !data) || (calendarView && !selectedDay)"
        class="booking-list"
        role="status"
        aria-label="Загрузка бронирований"
      >
        <USkeleton
          v-for="n in 2"
          :key="n"
          class="booking-skeleton"
        />
      </div>
      <div
        v-else-if="error"
        class="glass list-state"
        role="alert"
      >
        <span class="feature-icon"><UIcon name="i-lucide-wifi-off" /></span>
        <h3>Не удалось загрузить бронирования</h3>
        <p>{{ apiMessage(error) }}</p>
        <UButton
          variant="soft"
          icon="i-lucide-refresh-cw"
          @click="refresh()"
        >
          Повторить
        </UButton>
      </div>
      <template v-else>
        <UAlert
          v-if="data?.namesUnavailable"
          color="warning"
          variant="soft"
          title="Не удалось загрузить названия оборудования"
        >
          <template #actions>
            <UButton
              variant="soft"
              @click="refresh()"
            >
              Повторить
            </UButton>
          </template>
        </UAlert>
        <div :class="calendarView ? 'grid items-start gap-4 xl:grid-cols-[20rem_minmax(0,1fr)]' : ''">
          <BookingMonthCalendar
            v-if="calendarView && selectedDay && timeZone"
            v-model="selectedDay"
            :time-zone="timeZone"
            :marked-days="markedDays"
          />
          <div class="grid min-w-0 content-start gap-3">
            <h3
              v-if="calendarView"
              aria-live="polite"
            >
              Бронирования на {{ selectedDayLabel }}
            </h3>
            <ul
              v-if="visibleBookings.length"
              class="booking-list"
            >
              <BookingCard
                v-for="booking in visibleBookings"
                :key="booking.id"
                :booking="booking"
                :formatter="formatter"
                :name="equipmentName(booking)"
                @edit="editBooking(booking)"
                @cancel="confirmCancel(booking)"
              />
            </ul>
            <div
              v-else
              class="glass list-state"
              role="status"
            >
              <span class="feature-icon"><UIcon name="i-lucide-calendar-plus" /></span>
              <h3>{{ calendarView ? 'На этот день у вас нет бронирований' : 'У вас пока нет бронирований' }}</h3>
              <UButton
                to="/equipment"
                trailing-icon="i-lucide-arrow-right"
              >
                Открыть каталог
              </UButton>
            </div>
          </div>
        </div>
      </template>
    </section>

    <BookingEditModal
      v-if="selected"
      v-model:open="editOpen"
      :booking="selected"
      :name="equipmentName(selected)"
      @updated="refresh()"
      @missing="refresh()"
    />
    <BookingCancelModal
      v-if="selected"
      v-model:open="cancelOpen"
      :booking="selected"
      :name="equipmentName(selected)"
      @cancelled="onCancelled"
    />
  </div>
</template>
