<script setup lang="ts">
import type { Booking, BusyInterval } from '#shared/types/api'
import { apiMessage, apiStatus } from '~/utils/apiError'

const props = defineProps<{ booking: Booking, name: string }>()
const emit = defineEmits<{ updated: [], missing: [] }>()
const open = defineModel<boolean>('open', { required: true })
const pending = ref(false)
const unavailable = ref(false)
const errorMessage = ref('')
const conflictPeriod = shallowRef<BusyInterval>()
const api = useGearApi()
const toast = useToast()

watch(open, (value) => {
  if (!value) return
  unavailable.value = false
  errorMessage.value = ''
  conflictPeriod.value = undefined
})

async function submit(interval: BusyInterval) {
  if (pending.value || unavailable.value) return
  pending.value = true
  errorMessage.value = ''
  try {
    await api<Booking>(`/api/bookings/${props.booking.id}`, {
      method: 'PATCH',
      body: { ...interval }
    })
    open.value = false
    emit('updated')
    toast.add({
      title: 'Бронирование успешно изменено',
      description: props.name,
      color: 'success',
      icon: 'i-lucide-calendar-check'
    })
  } catch (error) {
    const status = apiStatus(error)
    if (status === 409) conflictPeriod.value = interval
    else conflictPeriod.value = undefined

    unavailable.value = status === 404
    if (unavailable.value) {
      errorMessage.value = 'Бронирование больше недоступно.'
      emit('missing')
    } else {
      errorMessage.value = apiMessage(error, 'Оборудование уже забронировано на выбранный интервал.')
    }
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Изменить бронирование"
    description="Выберите новые дату и время использования оборудования"
    :close="!pending"
    :dismissible="!pending"
  >
    <template #body>
      <BookingIntervalForm
        :key="booking.id"
        :original="booking"
        :pending="pending"
        :error-message="errorMessage"
        :save-disabled="unavailable"
        submit-label="Сохранить изменения"
        @cancel="open = false"
        @submit="submit"
      >
        <p class="wrap-anywhere font-semibold text-highlighted">
          {{ name }}
        </p>
      </BookingIntervalForm>
      <EquipmentAvailability
        v-if="conflictPeriod"
        :equipment-id="booking.equipment_id"
        :period="conflictPeriod"
        class="mt-4"
      />
    </template>
  </UModal>
</template>
