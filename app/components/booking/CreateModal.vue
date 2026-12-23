<script setup lang="ts">
import type { CalendarDate } from '@internationalized/date'
import type { Booking, BusyInterval, Equipment } from '#shared/types/api'
import { apiMessage, apiStatus } from '~/utils/apiError'

const props = defineProps<{ item: Equipment, initialDate?: CalendarDate }>()
const emit = defineEmits<{ created: [], conflict: [] }>()
const open = defineModel<boolean>('open', { required: true })
const pending = ref(false)
const errorMessage = ref('')
const api = useGearApi()
const toast = useToast()
const bookingsLink = useBookingsLink()

watch(open, (value) => {
  if (value) errorMessage.value = ''
})

async function submit(interval: BusyInterval) {
  if (pending.value || props.item.status !== 'available') return
  pending.value = true
  errorMessage.value = ''
  try {
    await api<Booking>('/api/bookings', {
      method: 'POST',
      body: { equipment_id: props.item.id, ...interval }
    })
    clearNuxtData('gear:bookings')
    open.value = false
    emit('created')
    toast.add({
      title: 'Бронирование создано',
      description: props.item.name,
      color: 'success',
      icon: 'i-lucide-calendar-check',
      actions: [{ label: 'Мои бронирования', to: bookingsLink.value, color: 'success', variant: 'soft' }]
    })
  } catch (error) {
    errorMessage.value = apiMessage(error)
    if (apiStatus(error) === 409) emit('conflict')
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Забронировать оборудование"
    :description="item.name"
    :dismissible="!pending"
    :close="!pending"
  >
    <template #body>
      <BookingIntervalForm
        :initial-date="initialDate"
        :pending="pending"
        :error-message="errorMessage"
        :save-disabled="item.status !== 'available'"
        submit-label="Забронировать"
        @cancel="open = false"
        @submit="submit"
      >
        <p>Укажите интервал по местному времени устройства.</p>
      </BookingIntervalForm>
    </template>
  </UModal>
</template>
