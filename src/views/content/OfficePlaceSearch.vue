<template>
  <div v-click-outside="close" class="office-search" @keydown.esc.stop="close" @focusout="blur">
    <el-input
      v-model="query"
      aria-label="搜索公司名称、区域或地址"
      role="combobox"
      aria-autocomplete="list"
      :aria-expanded="expanded"
      aria-controls="office-options"
      :aria-activedescendant="expanded && active >= 0 ? 'office-place-' + active : undefined"
      placeholder="输入公司名和区域，如 南京建策科技"
      maxlength="100"
      clearable
      @input="suggest"
      @focus="suggest"
      @keydown.down.prevent="step(1)"
      @keydown.up.prevent="step(-1)"
      @keydown.enter="enter"
    />
    <el-button :icon="Search" :disabled="!query.trim()" type="primary" :loading="loading" @mousedown.prevent @click="search">
      搜索
    </el-button>
    <div v-if="expanded" id="office-options" role="listbox" class="results">
      <button
        v-for="(place, i) of places"
        :id="'office-place-' + i"
        :key="i"
        type="button"
        role="option"
        :aria-selected="i === active"
        @mousedown.prevent
        @click="pick(place)"
      >
        <span>
          <strong>{{ place.name }}</strong>
          <small v-if="place.address && place.address !== place.name">{{ place.address }}</small>
        </span>
        <small>{{ place.source }}</small>
      </button>
      <div v-if="status" class="status" role="status">{{ status }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref } from '@vue/runtime-core'
import { ClickOutside as vClickOutside } from 'element-plus'
import { Search } from '@element-plus/icons-vue'
import { queryCity } from './officePlaces'
import { searchOnline, type Place } from './officeSearch'

const props = defineProps<{ local: (query: string) => Place[] }>()
const emit = defineEmits<{ select: [place: Place] }>()
const query = ref('')
const places = ref<Place[]>([])
const expanded = ref(false)
const active = ref(-1)
const status = ref('')
const loading = ref(false)
let request: AbortController | undefined

function close() {
  request?.abort()
  request = undefined
  expanded.value = loading.value = false
  active.value = -1
}
onBeforeUnmount(close)

function blur(event: FocusEvent) {
  if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)) close()
}

function suggest() {
  close()
  const keyword = query.value.trim()
  if (!keyword) return
  places.value = props.local(keyword)
  status.value = places.value.length ? '' : '按回车搜索更多地点'
  expanded.value = true
}

function pick(place: Place) {
  close()
  query.value = place.name
  emit('select', place)
}

function step(direction: number) {
  if (!expanded.value) suggest()
  const count = places.value.length
  if (!count) return
  active.value = active.value < 0 ? (direction > 0 ? 0 : count - 1) : (active.value + direction + count) % count
  nextTick(() => document.getElementById('office-place-' + active.value)?.scrollIntoView({ block: 'nearest' }))
}

function enter(event: KeyboardEvent) {
  if (event.isComposing) return
  event.preventDefault()
  if (expanded.value && active.value >= 0) pick(places.value[active.value])
  else search()
}

async function search() {
  const keyword = query.value.trim()
  if (loading.value || !keyword) return
  suggest()
  const local = places.value
  // 当前公司、精确城市名直接定位，不向第三方发送公司资料。
  if (local[0]?.source === '公司标注' || (local[0]?.source === '城市' && local[0].name === queryCity(keyword))) {
    return pick(local[0])
  }
  if (keyword.length < 2) {
    status.value = '请至少输入两个字'
    return
  }
  const current = new AbortController()
  request = current
  const timer = setTimeout(() => current.abort(), 8000)
  loading.value = true
  status.value = '正在搜索地点…'
  try {
    const online = await searchOnline(keyword, queryCity(keyword), current.signal)
    if (request !== current) return
    const other = online.filter(place => !local.some(item => item.name === place.name &&
      Math.abs(item.point[0] - place.point[0]) < 0.0002 && Math.abs(item.point[1] - place.point[1]) < 0.0002))
    places.value = [...local, ...other]
    status.value = places.value.length ? '' : '未找到匹配地点，请试试附近的楼宇或道路名称'
  } catch {
    if (request === current) status.value = '在线搜索暂不可用，可直接在地图标注或使用高德选点'
  } finally {
    clearTimeout(timer)
    if (request === current) {
      loading.value = false
      request = undefined
    }
  }
}
</script>

<style scoped>
.office-search {
  display: flex;
  flex: 1;
  gap: 8px;
  min-width: 0;
  position: relative;
}
.office-search .el-input { min-width: 0; }
.results {
  position: absolute;
  top: calc(100% + 5px);
  left: 0;
  right: 0;
  z-index: 5;
  max-height: min(36vh, 300px);
  overflow-y: auto;
  padding: 4px;
  background: var(--el-bg-color-overlay);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  box-shadow: var(--el-box-shadow-light);
}
.results button {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  width: 100%;
  border: 0;
  background: none;
  text-align: left;
  border-radius: 5px;
  cursor: pointer;
  font: inherit;
  color: var(--el-text-color-primary);
}
.results button, .status { padding: 10px 12px; }
.results button[aria-selected="true"], .results button:hover { background: var(--el-fill-color-light); }
.results small, .status { font-size: 13px; color: var(--el-text-color-regular); }
.results span small { display: block; margin-top: 4px; overflow-wrap: anywhere; }
.results button > small { flex: none; color: var(--el-color-primary); }
@media (max-width: 520px) {
  .office-search { flex-basis: 100%; }
}
</style>
