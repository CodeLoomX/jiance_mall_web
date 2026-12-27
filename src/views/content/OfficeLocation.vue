<template>
  <div class="location-row">
    <el-button :icon="Location" plain type="primary" @click="open">
      {{ value ? '调整标注' : '地图标注' }}
    </el-button>
    <span v-if="value" class="located"><el-icon><CircleCheckFilled /></el-icon>已标注</span>
    <span v-else class="ops-muted">未标注</span>
    <el-button v-if="value" link @click="value = ''">清除</el-button>
  </div>
  <el-dialog
    v-model="visible"
    title="标注公司位置"
    width="min(840px, 94vw)"
    top="5vh"
    append-to-body
    destroy-on-close
    :close-on-click-modal="false"
    @opened="start"
    @close="dispose"
  >
    <div class="picker">
      <div v-if="address" class="address"><el-icon><LocationFilled /></el-icon>{{ address }}</div>
      <el-input v-else v-model="newAddress" placeholder="联系地址（可在选择地点后补充楼层和房号）" maxlength="300" />
      <div class="toolbar">
        <OfficePlaceSearch v-if="ready" :local="search" @select="locate" />
        <el-input v-else disabled placeholder="输入公司名和区域" />
        <el-button :icon="Aim" :disabled="!ready || !draft" @click="recenter">回到标记</el-button>
      </div>
      <div class="stage">
        <div ref="canvas" class="map" aria-label="点击地图放置标记，拖动标记调整位置" />
        <div v-if="!ready" class="loading">
          <template v-if="unavailable">
            <span>地图加载失败，可重试或用高德选点</span>
            <el-button @click="start">重试</el-button>
          </template>
          <template v-else>地图加载中…</template>
        </div>
      </div>
      <div class="map-help">
        <span>{{ hint }}</span>
        <el-button link type="primary" @click="toggleManual">{{ manual ? '收起' : '使用高德选点' }}</el-button>
      </div>
      <div v-if="manual" class="toolbar">
        <a href="https://lbs.amap.com/tools/picker" target="_blank" rel="noopener noreferrer">
          高德拾取器 <el-icon><TopRight /></el-icon>
        </a>
        <el-input v-model="text" maxlength="48" placeholder="粘贴高德选点结果" clearable @keyup.enter="paste" />
        <el-button :disabled="!text.trim()" @click="paste">定位</el-button>
      </div>
    </div>
    <template #footer>
      <el-button @click="visible = false">取消</el-button>
      <el-button type="primary" :disabled="!draft || !!text.trim() || (!address && !newAddress.trim())" @click="confirm">确认标注</el-button>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onDeactivated, ref } from '@vue/runtime-core'
import { Aim, CircleCheckFilled, Location, LocationFilled, TopRight } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import type { Map as GLMap, Marker } from 'maplibre-gl'
import { displayPoint, officePoint, normalizePoint, type Point } from './officePoint'
import { cityCenter, findPlaces } from './officePlaces'
import { matchesPlace, type Place } from './officeSearch'
import OfficePlaceSearch from './OfficePlaceSearch.vue'

const props = defineProps<{
  company: string
  address: string
  previous: { company: string; address: string; point: string }
}>()
const emit = defineEmits<{ address: [value: string] }>()
const newAddress = ref('')
const value = defineModel<string>()
const visible = ref(false)
const draft = ref('')
const text = ref('')
const manual = ref(false)
const hint = ref('')
const canvas = ref<HTMLDivElement>()
const ready = ref(false)
const unavailable = ref(false)
let map: GLMap | undefined
let marker: Marker | undefined
let timer: ReturnType<typeof setTimeout> | undefined
let generation = 0

function open() {
  draft.value = normalizePoint(value.value || '')
  newAddress.value = ''
  text.value = ''
  manual.value = false
  hint.value = '点击地图标注，拖动图钉微调位置'
  visible.value = true
}

function dispose() {
  generation++
  clearTimeout(timer)
  marker?.remove()
  map?.remove()
  map = marker = undefined
  ready.value = unavailable.value = false
}
onBeforeUnmount(dispose)
onDeactivated(() => {
  visible.value = false
  dispose()
})

async function start() {
  dispose()
  const id = generation
  function fail() {
    if (id !== generation || ready.value) return
    unavailable.value = manual.value = true
  }
  timer = setTimeout(fail, 12000)
  try {
    const [{ default: gl }] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')])
    if (id !== generation || !canvas.value) return
    const center = displayPoint(draft.value)
    const city = cityCenter(props.address)
    const previous = displayPoint(props.previous.point)
    const nearby = previous && (!city || (Math.abs(previous[0] - city[0]) < 0.5 && Math.abs(previous[1] - city[1]) < 0.5))
    // 未标注时仅移动视窗，需要操作员明确选点。
    const view = new gl.Map({
      container: canvas.value,
      style: import.meta.env.VITE_OFFICE_MAP_STYLE || 'https://tiles.openfreemap.org/styles/liberty',
      center: center || (nearby && previous) || city || [118.79, 32.05],
      zoom: center ? 16 : nearby ? 14 : 12,
      maxZoom: 19,
      dragRotate: false,
      touchPitch: false,
      renderWorldCopies: false,
      localIdeographFontFamily: 'Microsoft YaHei, PingFang SC, sans-serif',
      attributionControl: {
        compact: false,
        customAttribution: '城市定位 © <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a>（<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>，已整理）'
      }
    })
    map = view
    view.addControl(new gl.NavigationControl({ showCompass: false }), 'top-right')
    view.on('style.load', () => {
      // 平面楼宇轮廓更容易选中入口，避免高楼立面遮住相邻道路。
      if (view.getLayer('building') && view.getLayer('building-3d')) {
        view.setLayerZoomRange('building', 13, 24)
        view.setLayoutProperty('building-3d', 'visibility', 'none')
      }
      for (const layer of view.getStyle().layers) {
        if (layer.type === 'symbol' && layer.layout?.['text-field']) {
          const label = layer.layout['text-field']
          if (JSON.stringify(label).includes('name:nonlatin')) {
            view.setLayoutProperty(layer.id, 'text-field', ['coalesce', ['get', 'name:zh'], ['get', 'name'], label])
            if (layer.id.startsWith('poi_')) view.setLayoutProperty(layer.id, 'text-font', ['Noto Sans Regular'])
          }
        }
      }
    })
    view.on('sourcedata', event => {
      // 矢量瓦片到达才解除遮罩。仅收到数据源描述时地图仍是空白。
      if (!event.tile || event.source.type !== 'vector' || ready.value) return
      clearTimeout(timer)
      ready.value = true
      unavailable.value = false
    })
    marker = new gl.Marker({ draggable: true, color: '#e6413e' })
    marker.on('dragend', () => {
      const point = marker!.getLngLat()
      mark([point.lng, point.lat])
    })
    view.on('click', ({ lngLat }) => mark([lngLat.lng, lngLat.lat]))
    recenter()
  } catch {
    fail()
  }
}

function mark(point: Point, place?: Place) {
  if (!ready.value || !map || !marker) return
  const raw = place?.savedPoint || officePoint(point)
  if (!raw) return
  draft.value = raw
  marker.setLngLat(point).addTo(map)
  hint.value = '已选位置，可拖动图钉微调'
}

function recenter() {
  const point = displayPoint(draft.value)
  if (!point || !map || !marker) return
  marker.setLngLat(point).addTo(map)
  map.jumpTo({ center: point, zoom: 16 })
}

function search(query: string) {
  if (!map) return []
  const results = findPlaces(map, query, props.company, props.address, value.value)
  const saved = props.previous
  const point = displayPoint(saved.point)
  // 地址编辑或清除图钉后，旧位置仅供主动选择，不能自动当作新地址的定位。
  if (!value.value && point && matchesPlace(query, saved.company, saved.address)) {
    results.push({
      name: saved.company, address: saved.address, point, zoom: 17, precise: true,
      source: '上次标注', savedPoint: saved.point
    })
  }
  return results
}

function locate(result: Place) {
  if (!map) return
  map.jumpTo({ center: result.point, zoom: result.zoom })
  if (result.precise) {
    mark(result.point, result)
    if (!props.address) {
      newAddress.value = result.savedPoint && result.address
        ? result.address
        : [result.address, result.name].filter(Boolean).join(' ').slice(0, 300)
    }
    hint.value = result.source === '公司标注' ? '已定位到公司标注' : '已定位到 ' + result.name + '，可拖动图钉微调'
  } else {
    draft.value = ''
    marker?.remove()
    hint.value = '请在地图上点击具体位置'
  }
}

function toggleManual() {
  manual.value = !manual.value
  text.value = ''
}

function paste() {
  const raw = normalizePoint(text.value)
  if (!raw) return ElMessage.warning('请粘贴高德拾取器中的经度和纬度')
  draft.value = raw
  text.value = ''
  recenter()
  hint.value = '已选用高德位置'
}

function confirm() {
  if (!draft.value || text.value.trim()) return
  if (!props.address) emit('address', newAddress.value.trim())
  value.value = draft.value
  visible.value = false
}
</script>

<style scoped>
.location-row, .toolbar, .map-help, .address, .located, a {
  display: flex;
  align-items: center;
  gap: 10px;
}
.location-row { flex-wrap: wrap; gap: 14px; }
.located { color: #19805e; gap: 5px; }
.picker { display: grid; gap: 12px; min-width: 0; grid-template-columns: minmax(0, 1fr); }
.address { color: var(--el-text-color-primary); overflow-wrap: anywhere; max-height: 56px; overflow: auto; }
.address .el-icon { color: #225dc4; flex-shrink: 0; font-size: 18px; }
.stage { position: relative; border-radius: 8px; overflow: hidden; background: #eff3f7; height: clamp(220px, 48vh, 480px); }
.map, .loading { position: absolute; inset: 0; }
.loading { display: flex; align-items: center; justify-content: center; gap: 10px; background: #eff3f7; color: #526882; }
.map :deep(.maplibregl-canvas-container) { cursor: crosshair; }
.map-help { justify-content: space-between; font-size: 13px; color: var(--el-text-color-secondary); }
a { flex: none; color: var(--el-color-primary); gap: 2px; }
.toolbar > .el-input { min-width: 0; flex: 1; }
@media (max-width: 520px) {
  .toolbar, .map-help, .loading { flex-wrap: wrap; }
  .toolbar a { width: 100%; }
}
</style>
