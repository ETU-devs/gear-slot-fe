<script setup lang="ts">
import { fromDate, getLocalTimeZone, today } from '@internationalized/date'
import type { CalendarDate } from '@internationalized/date'
import type { BusyInterval, EquipmentAvailability } from '#shared/types/api'
import { apiMessage, apiStatus } from '~/utils/apiError'
import { clipBusyIntervals, localDayRange } from '~/utils/availability'

const props = defineProps<{ equipmentId: number, maintenance?: boolean, period?: BusyInterval }>()
defineEmits<{ book: [] }>()
const titleId = useId()
const date = defineModel<CalendarDate>()
const timeZone = ref('')
const api = useGearApi()
const range = computed(() => {
  if (!timeZone.value) return undefined
  if (props.period) {
    const { start_time: from, end_time: to } = props.period
    return { from, to, start: new Date(from), end: new Date(to) }
  }
  const day = date.value && localDayRange(date.value, timeZone.value)
  return day ? { ...day, from: day.start.toISOString(), to: day.end.toISOString() } : undefined
})

const { data, status, error, refresh, clear } = useAsyncData(
  `gear:availability:${props.equipmentId}${props.period ? ':conflict' : ''}`,
  async (_app, { signal }) => {
    const current = range.value
    if (!current) return { from: '', to: '', intervals: [] }
    const { from, to, start, end } = current
    const result = await api<EquipmentAvailability>(`/api/equipment/${props.equipmentId}/availability`, {
      signal,
      query: { from, to }
    })
    return { from, to, intervals: clipBusyIntervals(result.busy_intervals, start, end) }
  },
  {
    server: false,
    immediate: false,
    dedupe: 'cancel',
    getCachedData: () => undefined
  }
)

// Start immediately so deduplication can abort a request for the previous date.
watch(range, (value) => {
  if (value) void refresh()
  else clear()
})

onMounted(() => {
  timeZone.value = getLocalTimeZone()
  if (!props.period) date.value ??= today(timeZone.value)
})

const intervals = computed(() => {
  const result = data.value
  return result?.from === range.value?.from && result?.to === range.value?.to ? result?.intervals : undefined
})
const formatter = computed(() => {
  const zone = timeZone.value
  const current = range.value
  const hasClockChange = current && fromDate(current.start, zone).offset !== fromDate(new Date(current.end.getTime() - 1), zone).offset
  return new Intl.DateTimeFormat('ru-RU', {
    timeZone: zone || 'UTC',
    ...(props.period && { day: '2-digit', month: '2-digit', year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZoneName: hasClockChange ? 'shortOffset' : undefined
  })
})

function timeLabel(timestamp: number) {
  return !props.period && timestamp === range.value?.end.getTime() ? '24:00' : formatter.value.format(timestamp)
}

function segmentStyle(start: number, end: number) {
  const current = range.value
  if (!current) return
  const rangeStart = current.start.getTime()
  const duration = current.end.getTime() - rangeStart
  return { left: `${100 * (start - rangeStart) / duration}%`, width: `${100 * (end - start) / duration}%` }
}

defineExpose({ refresh })
</script>

<template>
  <section
    class="glass grid min-w-0 rounded-3xl"
    :class="period ? 'gap-3 p-4' : 'gap-5 p-5 sm:p-8'"
    :aria-labelledby="titleId"
  >
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="flex items-center gap-3">
        <span
          class="feature-icon"
          aria-hidden="true"
        ><UIcon name="i-lucide-calendar-clock" /></span>
        <h2 :id="titleId">
          {{ period ? 'Занятость в выбранном интервале' : 'Доступность оборудования' }}
        </h2>
      </div>
      <UFormField
        v-if="!period"
        label="Дата просмотра"
        class="w-full sm:w-auto"
      >
        <CalendarDatePicker
          v-model="date"
          label="Дата просмотра"
          :disabled="!timeZone"
        />
      </UFormField>
    </div>

    <UAlert
      v-if="maintenance"
      color="warning"
      variant="soft"
      icon="i-lucide-wrench"
      title="Оборудование находится на обслуживании. Бронирование недоступно."
    />

    <div
      v-if="!timeZone || (range && (status === 'idle' || status === 'pending'))"
      role="status"
      aria-label="Загрузка доступности"
    >
      <USkeleton class="h-20 rounded-xl" />
    </div>
    <UAlert
      v-else-if="!range"
      role="alert"
      color="warning"
      variant="soft"
      title="Выберите другую дату"
      description="Эти сутки недоступны в часовом поясе устройства."
    />
    <UAlert
      v-else-if="error"
      role="alert"
      color="error"
      variant="soft"
      :title="apiStatus(error) === 404 ? 'Оборудование не найдено' : 'Не удалось загрузить доступность'"
      :description="apiStatus(error) === 404 ? undefined : apiMessage(error)"
    >
      <template #actions>
        <UButton
          variant="soft"
          icon="i-lucide-refresh-cw"
          @click="refresh()"
        >
          Повторить
        </UButton>
      </template>
    </UAlert>
    <div
      v-else-if="intervals"
      class="grid gap-4"
    >
      <div aria-hidden="true">
        <div class="relative h-3 overflow-hidden rounded-full bg-success/20">
          <span
            v-for="interval in intervals"
            :key="interval.start"
            class="absolute inset-y-0 bg-error/70"
            :style="segmentStyle(interval.start, interval.end)"
          />
        </div>
        <div class="mt-1 flex justify-between text-xs text-muted tabular-nums">
          <span>{{ timeLabel(range.start.getTime()) }}</span>
          <span>{{ timeLabel(range.end.getTime()) }}</span>
        </div>
      </div>
      <div
        v-if="intervals.length"
        class="grid gap-3"
      >
        <h3>Занятые интервалы</h3>
        <ul class="flex flex-wrap gap-2">
          <li
            v-for="interval in intervals"
            :key="interval.start"
          >
            <UBadge
              color="error"
              variant="soft"
              icon="i-lucide-clock"
              class="tabular-nums"
            >
              {{ timeLabel(interval.start) }}–{{ timeLabel(interval.end) }}
            </UBadge>
          </li>
        </ul>
        <p class="text-sm">
          {{ period
            ? 'Список включает все бронирования, в том числе вашу текущую бронь.'
            : 'Зелёные участки свободны от известных бронирований.' }}
        </p>
      </div>
      <p
        v-else
        role="status"
      >
        {{ period ? 'На выбранный интервал нет бронирований.'
          : maintenance ? 'На выбранную дату нет бронирований.' : 'На выбранную дату оборудование свободно' }}
      </p>
    </div>
    <UButton
      v-if="!maintenance && !period"
      variant="soft"
      icon="i-lucide-calendar-plus"
      class="justify-center sm:justify-self-start"
      :disabled="!range"
      @click="$emit('book')"
    >
      Забронировать
    </UButton>
  </section>
</template>
