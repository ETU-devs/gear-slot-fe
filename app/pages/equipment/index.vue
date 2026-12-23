<script setup lang="ts">
import type { Equipment, EquipmentStatus } from '#shared/types/api'
import { equipmentStatuses } from '~/utils/equipment'
import { apiMessage } from '~/utils/apiError'

definePageMeta({ requiresAuth: true })
useSeoMeta({ title: 'Оборудование' })

const route = useRoute()
const router = useRouter()
const { user } = useSession()
const api = useGearApi()
const favoritesOnly = computed(() => route.query.favorites === '1')
const modes = [
  { label: 'Все оборудование', favorites: false, icon: 'i-lucide-layout-grid' },
  { label: 'Избранное', favorites: true, icon: 'i-lucide-heart' }
]
const searchQuery = computed(() => typeof route.query.search === 'string' ? route.query.search : '')
const statusQuery = computed(() => {
  const status = route.query.status
  return status === 'available' || status === 'maintenance' ? status : 'all'
})
const search = ref(searchQuery.value)
const catalogQuery = computed(() => ({
  favorites: favoritesOnly.value ? '1' : undefined,
  search: search.value.trim() || undefined,
  status: statusQuery.value === 'all' ? undefined : statusQuery.value
}))
const filters: { label: string, value: EquipmentStatus | 'all' }[] = [
  { label: 'Все статусы', value: 'all' },
  ...equipmentStatuses
]
const formOpen = ref(false)
const editing = shallowRef<Equipment>()
const bookOpen = ref(false)
const selected = shallowRef<Equipment>()
let searchTimer: ReturnType<typeof setTimeout> | undefined

function updateQuery(text: string, status: EquipmentStatus | 'all', favorites = favoritesOnly.value) {
  clearTimeout(searchTimer)
  search.value = text.trim()
  return router.replace({
    query: { favorites: favorites ? '1' : undefined, search: search.value || undefined, status: status === 'all' ? undefined : status }
  })
}

function updateSearch(value: string) {
  search.value = value
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => updateQuery(value, statusQuery.value), 300)
}

watch(searchQuery, (value) => {
  clearTimeout(searchTimer)
  search.value = value
})
onBeforeRouteLeave(() => clearTimeout(searchTimer))
onScopeDispose(() => clearTimeout(searchTimer))

const favorites = useFavorites()
const { data, status, error, refresh } = await useAsyncData(
  'gear:equipment',
  (_app, { signal }) => api<Equipment[]>(favoritesOnly.value ? '/api/favorites' : '/api/equipment', {
    signal,
    query: {
      search: searchQuery.value || undefined,
      status: statusQuery.value === 'all' ? undefined : statusQuery.value
    }
  }),
  { watch: [searchQuery, statusQuery, favoritesOnly] }
)

await favorites
if (import.meta.server && !user.value) await navigateTo('/login', { replace: true })

const emptyFavorites = computed(() => favoritesOnly.value && !favorites.data.value?.length)
watch(favorites.data, (ids, previous) => {
  if (!favoritesOnly.value || !ids || !previous) return
  if (status.value === 'pending' || ids.length > previous.length) {
    void refresh()
  } else {
    const remaining = new Set(ids)
    data.value = data.value?.filter(item => remaining.has(item.id))
  }
})

function book(item: Equipment) {
  if (item.status !== 'available') return
  selected.value = item
  bookOpen.value = true
}

function openForm(item?: Equipment) {
  editing.value = item
  formOpen.value = true
}

function onEquipmentSaved(item: Equipment) {
  if (editing.value) {
    clearNuxtData(key => key === `gear:equipment:${item.id}` || key === 'gear:bookings')
  }
  return refresh()
}
</script>

<template>
  <div class="page-stack">
    <section class="glass page-hero">
      <div class="hero-content">
        <span class="feature-icon"><UIcon name="i-lucide-boxes" /></span>
        <h1>Каталог оборудования</h1>
        <p>Найдите нужное оборудование и выберите время бронирования.</p>
      </div>
      <div
        class="hero-art"
        aria-hidden="true"
      >
        <span class="hero-orbit" />
        <span class="hero-object"><UIcon name="i-lucide-box" /></span>
        <span class="hero-mini"><UIcon name="i-lucide-scan-line" /></span>
      </div>
    </section>

    <section
      class="catalog-section"
      aria-labelledby="catalog-results"
      :aria-busy="status === 'pending'"
    >
      <div class="section-heading">
        <h2 id="catalog-results">
          Оборудование
        </h2>
        <UButton
          v-if="user?.role === 'admin'"
          icon="i-lucide-plus"
          @click="openForm()"
        >
          Добавить оборудование
        </UButton>
      </div>
      <div
        role="group"
        aria-label="Режим каталога"
        class="flex flex-wrap gap-1"
      >
        <UButton
          v-for="mode in modes"
          :key="mode.label"
          :icon="mode.icon"
          :aria-pressed="favoritesOnly === mode.favorites"
          :variant="favoritesOnly === mode.favorites ? 'solid' : 'soft'"
          @click="updateQuery(search, statusQuery, mode.favorites)"
        >
          {{ mode.label }}
        </UButton>
      </div>
      <div class="glass filters">
        <UInput
          :model-value="search"
          aria-label="Поиск по названию"
          placeholder="Поиск по названию"
          icon="i-lucide-search"
          size="lg"
          :maxlength="200"
          @update:model-value="updateSearch"
        />
        <USelect
          :model-value="statusQuery"
          :items="filters"
          aria-label="Статус оборудования"
          icon="i-lucide-list-filter"
          size="lg"
          @update:model-value="updateQuery(search, $event)"
        />
      </div>

      <EquipmentFavoriteError
        v-if="favorites.error.value"
        @retry="favorites.refresh()"
      />
      <div
        v-if="status === 'pending' || (favoritesOnly && favorites.status.value === 'pending')"
        class="equipment-grid"
        role="status"
        aria-label="Загрузка оборудования"
      >
        <USkeleton
          v-for="n in 3"
          :key="n"
          class="card-skeleton"
        />
      </div>
      <div
        v-else-if="error"
        class="glass list-state"
        role="alert"
      >
        <span class="feature-icon"><UIcon name="i-lucide-wifi-off" /></span>
        <h3>Не удалось загрузить каталог</h3>
        <p>{{ apiMessage(error) }}</p>
        <UButton
          variant="soft"
          icon="i-lucide-refresh-cw"
          @click="refresh()"
        >
          Повторить
        </UButton>
      </div>
      <div
        v-else-if="!data?.length && !(favoritesOnly && favorites.error.value)"
        class="glass list-state"
        role="status"
      >
        <span class="feature-icon"><UIcon name="i-lucide-package-open" /></span>
        <template v-if="emptyFavorites">
          <h3>В избранном пока ничего нет</h3>
          <p>Добавляйте оборудование в избранное, чтобы быстрее находить его</p>
          <UButton @click="updateQuery(search, statusQuery, false)">
            Перейти в каталог
          </UButton>
        </template>
        <h3 v-else>
          {{ searchQuery || statusQuery !== 'all' ? 'По заданным условиям ничего не найдено' : 'Каталог пока пуст' }}
        </h3>
        <UButton
          v-if="!emptyFavorites && (searchQuery || statusQuery !== 'all')"
          variant="soft"
          @click="updateQuery('', 'all')"
        >
          Сбросить фильтры
        </UButton>
      </div>
      <div
        v-else
        class="equipment-grid"
      >
        <EquipmentCard
          v-for="item in data"
          :key="item.id"
          :item="item"
          :can-edit="user?.role === 'admin'"
          :details-to="{ path: `/equipment/${item.id}`, query: catalogQuery }"
          @book="book"
          @edit="openForm"
        />
      </div>
    </section>

    <EquipmentFormModal
      v-if="user?.role === 'admin'"
      v-model:open="formOpen"
      :item="editing"
      @saved="onEquipmentSaved"
    />
    <BookingCreateModal
      v-if="selected"
      v-model:open="bookOpen"
      :item="selected"
    />
  </div>
</template>
