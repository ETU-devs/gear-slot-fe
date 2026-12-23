<script setup lang="ts">
defineEmits<{ retry: [] }>()
</script>

<template>
  <UAlert
    title="Не удалось загрузить избранное"
    color="warning"
    variant="soft"
  >
    <template #actions>
      <UButton
        variant="soft"
        @click="$emit('retry')"
      >
        Повторить
      </UButton>
    </template>
  </UAlert>
</template>
