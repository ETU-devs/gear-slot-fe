<script setup lang="ts">
import type { FormError } from '@nuxt/ui'
import type { Equipment, EquipmentStatus } from '#shared/types/api'
import { equipmentStatuses } from '~/utils/equipment'
import { apiErrorDetail, apiMessage, apiStatus } from '~/utils/apiError'

const props = defineProps<{ item?: Equipment }>()
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ saved: [item: Equipment] }>()
const state = reactive({ name: '', description: '', status: 'available' as EquipmentStatus })
const pending = ref(false)
const errorMessage = ref('')
const api = useGearApi()
const toast = useToast()

watch(open, (value) => {
  if (value) {
    Object.assign(state, {
      name: props.item?.name ?? '',
      description: props.item?.description ?? '',
      status: props.item?.status ?? 'available'
    })
    errorMessage.value = ''
  }
}, { immediate: true })

const changes = computed(() => {
  const updated: Partial<Pick<Equipment, 'name' | 'description' | 'status'>> = {}
  if (!props.item) return updated
  const name = state.name.trim()
  if (name !== props.item.name) updated.name = name
  if (state.description !== props.item.description) updated.description = state.description
  if (state.status !== props.item.status) updated.status = state.status
  return updated
})
const unchanged = computed(() => !!props.item && !Object.keys(changes.value).length)

function validate(values: typeof state): FormError[] {
  const errors: FormError[] = []
  const length = Array.from(values.name.trim()).length
  if (!length || length > 200) {
    errors.push({ name: 'name', message: 'Введите название длиной от 1 до 200 символов.' })
  }
  if (Array.from(values.description).length > 10000) {
    errors.push({ name: 'description', message: 'Введите не более 10 000 символов.' })
  }
  if (!equipmentStatuses.some(item => item.value === values.status)) {
    errors.push({ name: 'status', message: 'Выберите статус.' })
  }
  return errors
}

async function submit() {
  if (pending.value || unchanged.value) return
  pending.value = true
  errorMessage.value = ''
  try {
    const updated = props.item
      ? await api<Equipment>(`/api/equipment/${props.item.id}`, { method: 'PATCH', body: changes.value })
      : await api<Equipment>('/api/equipment', {
          method: 'POST',
          body: { name: state.name.trim(), description: state.description.trim(), status: state.status }
        })
    const title = props.item ? 'Оборудование успешно обновлено' : 'Оборудование добавлено'
    open.value = false
    toast.add({ title, color: 'success', icon: 'i-lucide-circle-check' })
    emit('saved', updated)
  } catch (error) {
    errorMessage.value = apiStatus(error) === 401 ? apiMessage(error) : apiErrorDetail(error) ?? apiMessage(error)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="item ? 'Редактировать оборудование' : 'Добавить оборудование'"
    :description="item ? 'Измените название, описание или статус.' : 'Новая позиция появится в каталоге.'"
    :dismissible="!pending"
    :close="!pending"
  >
    <template #body>
      <UForm
        :state="state"
        :validate="validate"
        class="form-stack"
        :disabled="pending"
        @submit="submit"
      >
        <UFormField
          name="name"
          label="Название"
          required
        >
          <UInput
            v-model="state.name"
            placeholder="Например, проектор Epson"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="description"
          label="Описание"
        >
          <UTextarea
            v-model="state.description"
            placeholder="Характеристики и назначение"
            class="w-full"
          />
        </UFormField>
        <UFormField
          name="status"
          label="Статус"
          required
        >
          <USelect
            v-model="state.status"
            :items="equipmentStatuses"
            class="w-full"
          />
        </UFormField>
        <p
          v-if="item && state.status === 'maintenance'"
          class="text-sm"
        >
          Новые бронирования будут недоступны. Существующие бронирования сохранятся.
        </p>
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
            @click="open = false"
          >
            Отмена
          </UButton>
          <UButton
            type="submit"
            :loading="pending"
            :disabled="unchanged"
            :icon="item ? 'i-lucide-check' : 'i-lucide-plus'"
          >
            {{ item ? 'Сохранить изменения' : 'Добавить в каталог' }}
          </UButton>
        </div>
      </UForm>
    </template>
  </UModal>
</template>
