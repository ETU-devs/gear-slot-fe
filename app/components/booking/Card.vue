<script setup lang="ts">
import type { Booking } from '#shared/types/api'
import { equipmentVisual } from '~/utils/equipment'

defineProps<{ booking: Booking, name: string, formatter: Intl.DateTimeFormat }>()
defineEmits<{ edit: [], cancel: [] }>()
</script>

<template>
  <li class="glass booking-card">
    <div class="booking-heading">
      <span
        class="feature-icon"
        aria-hidden="true"
      ><UIcon :name="equipmentVisual(name).icon" /></span>
      <h3>
        <NuxtLink
          :to="`/equipment/${booking.equipment_id}`"
          class="inline-block rounded-sm hover:text-primary hover:underline"
        >
          {{ name }}
        </NuxtLink>
      </h3>
    </div>
    <dl class="booking-dates">
      <div>
        <dt>Начало</dt>
        <dd><time :datetime="booking.start_time">{{ formatter.format(new Date(booking.start_time)).replace(', ', ' ') }}</time></dd>
      </div>
      <div>
        <dt>Окончание</dt>
        <dd><time :datetime="booking.end_time">{{ formatter.format(new Date(booking.end_time)).replace(', ', ' ') }}</time></dd>
      </div>
    </dl>
    <div class="flex flex-wrap gap-2 sm:justify-end">
      <UButton
        variant="soft"
        icon="i-lucide-pencil"
        @click="$emit('edit')"
      >
        Изменить
      </UButton>
      <UButton
        color="error"
        variant="soft"
        icon="i-lucide-calendar-x"
        @click="$emit('cancel')"
      >
        Отменить
      </UButton>
    </div>
  </li>
</template>
