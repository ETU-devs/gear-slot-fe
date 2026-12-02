<script setup lang="ts">
import type { FormError } from '@nuxt/ui'
import type { CalendarDate, Time } from '@internationalized/date'
import type { BusyInterval } from '#shared/types/api'
import { bookingIntervalInOrder, bookingTimeFields, bookingTimestamp } from '~/utils/bookingTime'

const props = defineProps<{
  initialDate?: CalendarDate
  original?: BusyInterval
  pending: boolean
  errorMessage: string
  submitLabel: string
  saveDisabled?: boolean
}>()
const emit = defineEmits<{ submit: [interval: BusyInterval], cancel: [] }>()
const start = props.original && bookingTimeFields(props.original.start_time)
const end = props.original && bookingTimeFields(props.original.end_time)
const state = shallowReactive<{
  startDate?: CalendarDate
  startTime?: Time
  endDate?: CalendarDate
  endTime?: Time
}>({
  startDate: start?.date ?? props.initialDate,
  startTime: start?.time,
  endDate: end?.date ?? props.initialDate,
  endTime: end?.time
})

const startTime = computed(() => bookingTimestamp(state.startDate, state.startTime, props.original?.start_time))
const endTime = computed(() => bookingTimestamp(state.endDate, state.endTime, props.original?.end_time))
const unchanged = computed(() => props.original
  && startTime.value === props.original.start_time
  && endTime.value === props.original.end_time)
const invalidOrder = computed(() => startTime.value && endTime.value
  && !bookingIntervalInOrder(startTime.value, endTime.value))

function validate(): FormError[] {
  const errors: FormError[] = []
  if (!state.startDate) errors.push({ name: 'startDate', message: 'Выберите дату начала.' })
  if (!state.endDate) errors.push({ name: 'endDate', message: 'Выберите дату окончания.' })
  if (!state.startTime) errors.push({ name: 'startTime', message: 'Укажите время начала.' })
  else if (state.startDate && !startTime.value) errors.push({ name: 'startTime', message: 'Это время недоступно в часовом поясе устройства.' })
  if (!state.endTime) errors.push({ name: 'endTime', message: 'Укажите время окончания.' })
  else if (state.endDate && !endTime.value) errors.push({ name: 'endTime', message: 'Это время недоступно в часовом поясе устройства.' })
  if (invalidOrder.value) errors.push({ name: 'endTime', message: 'Окончание должно быть позже начала.' })
  return errors
}

function submit() {
  if (props.pending || props.saveDisabled || unchanged.value || invalidOrder.value || !startTime.value || !endTime.value) return
  emit('submit', { start_time: startTime.value, end_time: endTime.value })
}
</script>

<template>
  <UForm
    :state="state"
    :validate="validate"
    class="form-stack"
    :disabled="pending"
    @submit="submit"
  >
    <slot />
    <BookingDateTimePicker
      v-model:date="state.startDate"
      v-model:time="state.startTime"
      date-field="startDate"
      time-field="startTime"
      label="Начало бронирования"
      :disabled="pending"
    />
    <BookingDateTimePicker
      v-model:date="state.endDate"
      v-model:time="state.endTime"
      date-field="endDate"
      time-field="endTime"
      label="Окончание бронирования"
      :disabled="pending"
    />
    <UAlert
      v-if="errorMessage"
      role="alert"
      color="error"
      variant="soft"
      :description="errorMessage"
    />
    <div class="dialog-actions">
      <UButton
        color="neutral"
        variant="ghost"
        :disabled="pending"
        @click="$emit('cancel')"
      >
        Отмена
      </UButton>
      <UButton
        type="submit"
        :loading="pending"
        :disabled="saveDisabled || unchanged"
      >
        {{ submitLabel }}
      </UButton>
    </div>
  </UForm>
</template>
