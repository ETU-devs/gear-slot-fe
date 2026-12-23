<script setup lang="ts">
import { today, toCalendarDate } from '@internationalized/date'
import type { CalendarDate, DateValue } from '@internationalized/date'

const props = defineProps<{ timeZone: string, markedDays: ReadonlySet<string> }>()
const selected = defineModel<CalendarDate>({ required: true })
const legendId = useId()
const visibleDate = defineModel<DateValue>('visibleDate', { required: true })

function selectDay(day?: DateValue) {
  if (day) selected.value = toCalendarDate(day)
}

function goToToday() {
  const date = today(props.timeZone)
  selected.value = date
  visibleDate.value = date
}
</script>

<template>
  <section
    aria-label="Календарь бронирований"
    class="glass grid min-w-0 content-start gap-3 rounded-3xl p-3 sm:p-4"
  >
    <UButton
      variant="soft"
      icon="i-lucide-calendar-days"
      class="justify-self-start"
      @click="goToToday"
    >
      Сегодня
    </UButton>
    <UCalendar
      v-model:placeholder="visibleDate"
      :model-value="selected"
      :range="false"
      :multiple="false"
      :week-starts-on="1"
      :year-controls="false"
      :aria-describedby="legendId"
      :ui="{ cellTrigger: 'group mx-auto data-today:ring data-today:ring-primary data-today:ring-inset' }"
      locale="ru-RU"
      weekday-format="short"
      size="sm"
      prevent-deselect
      @update:model-value="selectDay"
    >
      <template #day="{ day }">
        <span>{{ day.day }}</span>
        <span
          v-if="markedDays.has(day.toString())"
          aria-hidden="true"
          title="Есть бронирования"
          class="absolute inset-x-0 bottom-0.5 mx-auto size-1 rounded-full bg-primary group-data-selected:bg-current"
        />
      </template>
    </UCalendar>
    <p
      :id="legendId"
      class="flex items-center gap-2 text-sm"
    >
      <span
        class="size-1.5 shrink-0 rounded-full bg-primary"
        aria-hidden="true"
      />
      День с бронированиями
    </p>
  </section>
</template>
