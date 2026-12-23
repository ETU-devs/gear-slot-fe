<script setup lang="ts">
import { getLocalTimeZone, today } from '@internationalized/date'
import type { CalendarDate, DateValue } from '@internationalized/date'
import type { Booking, Equipment } from '#shared/types/api'
import { apiErrorDetail, apiMessage, apiStatus } from '~/utils/apiError'
import { bookingDayKeys } from '~/utils/bookingTime'

definePageMeta({ requiresAuth: true })
useSeoMeta({ title: 'Мои бронирования' })

const api = useGearApi()
const { user } = useSession()
const selected = shallowRef<Booking>()
const cancelOpen = ref(false)
const editOpen = ref(false)
const timeZone = ref<string>()
const { search, from, to, active, validation, query, apply, updateSearch, reset } = useBookingFilters(timeZone)
const dateFields = [
  { key: 'from', label: 'С даты' },
  { key: 'to', label: 'По дату' }
] as const
const selectedDay = shallowRef<CalendarDate>()
const visibleDate = shallowRef<DateValue>()
const view = useCookie<'list' | 'calendar'>('gear-bookings-view', { default: () => 'list' })
const calendarView = computed(() => view.value === 'calendar')
const views = [
  { value: 'list', label: 'Список', icon: 'i-lucide-list' },
  { value: 'calendar', label: 'Календарь', icon: 'i-lucide-calendar-days' }
] as const

onMounted(() => {
  timeZone.value = getLocalTimeZone()
  selectedDay.value = from.value ?? to.value ?? today(timeZone.value)
  visibleDate.value = selectedDay.value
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
  const bookings = (await api<Booking[]>('/api/bookings', { signal, query: query.value }))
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
}, { immediate: !!query.value, dedupe: 'cancel', enabled: () => !!query.value })

watch(query, (params) => {
  if (params) void refresh()
})
watch([from, to], ([start, end], [oldStart, oldEnd]) => {
  if (!timeZone.value || validation.value) return
  if (start?.toString() === oldStart?.toString() && end?.toString() === oldEnd?.toString()) return
  selectedDay.value = start ?? end ?? today(timeZone.value)
  visibleDate.value = selectedDay.value
})

if (import.meta.server && (!user.value || apiStatus(error.value) === 401)) await navigateTo('/login', { replace: true })

const names = computed(() => new Map(data.value?.equipment.map(item => [item.id, item.name])))
const bookingsByDay = computed(() => {
  const days = new Map<string, Booking[]>()
  const zone = timeZone.value
  if (!zone) return days
  const first = from.value?.toString()
  const last = to.value?.toString()
  for (const booking of data.value?.bookings ?? []) {
    for (const key of bookingDayKeys(booking.start_time, booking.end_time, zone)) {
      if ((first && key < first) || (last && key > last)) continue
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

function resetFilters() {
  if (!active.value && !validation.value) void refresh()
  void reset()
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
      <div class="glass grid min-w-0 items-end gap-3 rounded-[1.25rem] p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_13rem_13rem_auto]">
        <UInput
          :model-value="search"
          placeholder="Поиск по оборудованию"
          aria-label="Поиск по оборудованию"
          icon="i-lucide-search"
          :maxlength="200"
          class="w-full min-w-0"
          @update:model-value="updateSearch"
        >
          <template #trailing>
            <UButton
              v-if="search"
              icon="i-lucide-x"
              aria-label="Очистить поиск"
              color="neutral"
              variant="ghost"
              size="xs"
              @click="updateSearch('')"
            />
          </template>
        </UInput>
        <div
          v-for="field in dateFields"
          :key="field.key"
          class="grid min-w-0 gap-1"
        >
          <span class="text-sm font-medium">{{ field.label }}</span>
          <div class="flex gap-1">
            <CalendarDatePicker
              :model-value="field.key === 'from' ? from : to"
              :label="field.label"
              :error-id="validation ? 'period-error' : undefined"
              @update:model-value="field.key === 'from' ? apply($event, to) : apply(from, $event)"
            />
            <UButton
              v-if="field.key === 'from' ? from : to"
              icon="i-lucide-x"
              :aria-label="`Очистить поле «${field.label}»`"
              color="neutral"
              variant="ghost"
              @click="field.key === 'from' ? apply(undefined, to) : apply(from)"
            />
          </div>
        </div>
        <UButton
          variant="soft"
          icon="i-lucide-rotate-ccw"
          class="justify-center"
          @click="resetFilters"
        >
          Сбросить
        </UButton>
      </div>
      <p
        v-if="validation"
        id="period-error"
        role="alert"
        class="text-error"
      >
        {{ validation }}
      </p>
      <div
        v-else-if="status === 'idle' || status === 'pending' || (calendarView && !selectedDay)"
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
        <p>{{ apiStatus(error) === 400 ? apiErrorDetail(error) ?? apiMessage(error) : apiMessage(error) }}</p>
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
            v-if="calendarView && selectedDay && visibleDate && timeZone"
            v-model="selectedDay"
            v-model:visible-date="visibleDate"
            :time-zone="timeZone"
            :marked-days="markedDays"
          />
          <div class="grid min-w-0 content-start gap-3">
            <h3
              v-if="calendarView && data?.bookings.length"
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
              <h3 v-if="data?.bookings.length">
                На этот день у вас нет бронирований
              </h3>
              <h3 v-else>
                {{ active ? 'По заданным условиям бронирований не найдено' : 'У вас пока нет бронирований' }}
              </h3>
              <UButton
                v-if="active && !data?.bookings.length"
                variant="soft"
                @click="resetFilters"
              >
                Сбросить фильтры
              </UButton>
              <UButton
                v-else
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
      @cancelled="refresh()"
    />
  </div>
</template>
