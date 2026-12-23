<script setup lang="ts">
const props = defineProps<{ id: number }>()
const { ids, pending, ready, toggle } = inject(favoritesKey)!
const active = computed(() => ids.value.has(props.id))
const label = computed(() => active.value ? 'Удалить из избранного' : 'Добавить в избранное')
</script>

<template>
  <UTooltip :text="label">
    <UButton
      class="relative z-10 shrink-0 rounded-full"
      :aria-label="label"
      :aria-pressed="active"
      :loading="pending.includes(id)"
      :disabled="!ready"
      :variant="active ? 'soft' : 'ghost'"
      square
      @click="toggle(id)"
    >
      <UIcon
        v-if="!pending.includes(id)"
        name="i-lucide-heart"
        mode="svg"
        class="size-5"
        :class="{ '[&_path]:fill-current': active }"
      />
    </UButton>
  </UTooltip>
</template>
