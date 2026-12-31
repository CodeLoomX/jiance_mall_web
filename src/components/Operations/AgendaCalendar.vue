<template>
  <section class="ops-sheet agenda">
    <div class="ops-between toolbar">
      <div class="ops-actions">
        <el-button icon="ArrowLeft" aria-label="上个月" @click="move(-1)" />
        <h2>{{ year }} 年 {{ month }} 月</h2>
        <el-button icon="ArrowRight" aria-label="下个月" @click="move(1)" />
        <el-button @click="selectDay(nowBJ().slice(0,10))">今天</el-button>
      </div>
      <div class="ops-actions">
        <el-checkbox v-if="classes" v-model="showClass"><i class="dot" />课程安排 {{ count('class') }}</el-checkbox>
        <el-checkbox v-if="visits" v-model="showVisit"><i class="dot visit" />到访 {{ count('visit') }}</el-checkbox>
        <el-button link icon="Refresh" aria-label="刷新日历" @click="load" />
      </div>
    </div>
    <div v-if="failed" class="ops-empty">日程加载失败 <el-button @click="load">重试</el-button></div>
    <div v-else v-loading="loading" class="calendar">
      <div class="grid">
        <span v-for="d in '一二三四五六日'" :key="d" class="weekday">{{ d }}</span>
        <button v-for="day in days" :key="day.date" type="button" :disabled="!day.number" class="day"
          :aria-label="day.number ? day.date + '，' + day.items.length + ' 项' : '空白'"
          :class="{ selected: selected === day.date, today: today === day.date }" @click="selectDay(day.date)">
          <b v-if="day.number">{{ day.number }}</b>
          <span v-for="item in day.items.slice(0,2)" :key="item.kind + item.id + item.eventTime" class="entry" :class="item.kind">
            {{ time(item) }} {{ item.title }}
          </span>
          <small v-if="day.items.length > 2">另 {{ day.items.length - 2 }} 项</small>
          <span class="dots">
            <i v-if="day.hasClass" class="dot" /><i v-if="day.hasVisit" class="dot visit" />
          </span>
        </button>
      </div>
      <div class="daily">
        <div class="ops-between"><h2>{{ Number(selected.slice(5,7)) }} 月 {{ Number(selected.slice(8)) }} 日</h2>
          <span class="ops-muted">{{ chosen.length }} 项</span></div>
        <div v-if="!chosen.length" class="ops-empty">当天暂无安排</div>
        <template v-for="item in chosen" :key="item.kind + item.id + item.eventTime">
        <button type="button" class="event"
          :disabled="!canOpen(item)" @click="open(item)">
          <span><i class="dot" :class="item.kind" />{{ time(item) }}{{ item.eventEnd ? '–'+item.eventEnd.slice(0,5) : '' }} · {{ item.phase ? phase[item.phase] : '到访' }}</span>
          <strong>{{ item.title }}</strong>
          <small v-if="item.kind === 'class'">{{ item.location }} · {{ item.occupied }} / {{ item.capacity }} 人</small>
          <small v-else>{{ item.status === 'pending' ? '待确认' : states[item.status!] }}</small>
        </button>
        <el-button v-if="canEdit && item.kind==='class' && item.phase!=='archived'" class="edit-plan"
          link type="primary" @click="emit('edit',item.id)">{{ item.phase==='unplanned' ? '补课表' : '编辑班级' }}</el-button>
        </template>
      </div>
    </div>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch } from '@vue/runtime-core'
import { useRouter } from 'vue-router'
import { can, nowBJ } from './workspace'
import { detail, states } from '@/api/business'
const phase = { first:'开班',lesson:'上课',unplanned:'待补课表',archived:'历史班期' }
interface Event {
  phase?: keyof typeof phase
  eventEnd?: string
  kind: 'class' | 'visit'
  id: number
  title: string
  eventDate: string
  eventTime?: string
  status?: string
  location?: string
  occupied?: number
  capacity?: number
}
const props = defineProps<{ day?: string; canEdit?: boolean }>()
const emit = defineEmits<{ day: [value: string]; edit:[id:number] }>()
const router = useRouter()
const classes = can('business:course:schedule:list')
const visits = can('business:order:list', 'business:scope:visit')
const showClass = ref(classes), showVisit = ref(visits)
const today = nowBJ().slice(0,10)
const selected = ref(today)
watch(() => props.day, day => {
  selected.value = day && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(day) ? day : today
}, { immediate: true })
const period = computed(() => selected.value.slice(0,7))
const year = computed(() => Number(period.value.slice(0,4)))
const month = computed(() => Number(period.value.slice(5)))
function selectDay(day: string) {
  selected.value = day
  emit('day',day)
}
function move(step: number) {
  selectDay(new Date(Date.UTC(year.value,month.value-1+step,1)).toISOString().slice(0,10))
}
const rows = ref<Event[]>([]), loading = ref(false), failed = ref(false)
let sequence = 0
async function load() {
  const current = ++sequence
  loading.value = true
  failed.value = false
  try {
    const events = await detail<Event[]>('agenda?month=' + period.value)
    if (current === sequence) rows.value = events
  } catch {
    if (current === sequence) failed.value = true
  } finally {
    if (current === sequence) loading.value = false
  }
}
defineExpose({ load })
watch(period, load, { immediate: true })
const count = (kind: Event['kind']) => rows.value.filter(r => r.kind === kind).length
const time = (row: Event) => row.eventTime?.slice(0,5) || '待定'
const grouped = computed(() => {
  const result = new Map<string,Event[]>()
  for (const row of rows.value) {
    if (row.kind === 'class' ? !showClass.value : !showVisit.value) continue
    if (!result.has(row.eventDate)) result.set(row.eventDate, [])
    result.get(row.eventDate)!.push(row)
  }
  for (const group of result.values()) group.sort((a,b) => (a.eventTime || '99').localeCompare(b.eventTime || '99'))
  return result
})
const chosen = computed(() => grouped.value.get(selected.value) || [])
const days = computed(() => {
  const offset = (new Date(year.value, month.value-1,1).getDay()+6)%7
  const length = new Date(year.value, month.value,0).getDate()
  return Array.from({ length: Math.ceil((offset+length)/7)*7 }, (_,i) => {
    const n = i+1-offset
    const number = n > 0 && n <= length ? n : null
    const date = period.value + '-' + String(n).padStart(2,'0')
    const items = grouped.value.get(date) || []
    return { date, number, items, hasClass: items.some(t => t.kind === 'class'), hasVisit: items.some(t => t.kind === 'visit') }
  })
})
function canOpen(item: Event) {
  return item.kind === 'visit' ? can('business:order:query') : can('business:course:schedule:students','business:scope:course')
}
function open(item: Event) {
  const query = { calendar: '1', day: selected.value }
  router.push(item.kind === 'visit'
    ? { path: '/trade/visit', query: { ...query, id: item.id } }
    : { path: '/teach/schedule', query: { ...query, rosterId: item.id } })
}
</script>
<style scoped>
.agenda { --lesson:#255fc0; --appointment:#087765; }
.toolbar { padding:12px 18px; border-bottom:1px solid var(--rule) }
.toolbar h2 { min-width:116px; text-align:center }
.toolbar .el-checkbox { margin-right:4px }
.calendar { display:grid; align-items:start; grid-template-columns:minmax(0,1fr) minmax(232px,25%) }
.grid { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)) }
.weekday { padding:9px 0; line-height:1.5; text-align:center; background:var(--el-fill-color-light); color:var(--muted) }
.day,.event { border:none; border-top:1px solid var(--rule); color:inherit; background:none; text-align:left; cursor:pointer; font:inherit }
.day { min-height:96px; line-height:1.55; padding:6px; display:flex; flex-direction:column; gap:3px; border-right:1px solid var(--rule); min-width:0 }
.day b { width:23px; text-align:center; font-weight:500; border-radius:50% }
.day.today b { color:white; background:var(--lesson) }
.day:disabled { background:var(--el-fill-color-lighter); cursor:default }
.day:hover:not(:disabled), .day.selected { background:var(--el-color-primary-light-9) }
.day.selected { box-shadow:inset 0 0 0 2px var(--el-color-primary) }
.entry { width:100%; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; background:#e8f0ff; color:var(--lesson); padding:1px 4px; border-radius:3px; font-size:12px }
.entry.visit { color:var(--appointment); background:#dff4ed }
.day small, .event small { color:var(--muted); font-size:12px }
.daily { padding:16px 20px; max-height:610px; overflow:auto; line-height:1.5 }
.daily .ops-between { margin-bottom:13px }
.event { width:100%; display:grid; gap:5px; padding:14px 0; overflow-wrap:anywhere }
.daily .edit-plan {margin:-8px 0 8px}
.event span { font-size:13px; color:var(--muted) }
.event:disabled { cursor:default }
.event:hover:enabled strong { color:var(--el-color-primary) }
.dots { display:none }
.dot { display:inline-block; width:8px; height:8px; margin-right:6px; border-radius:50%; background:var(--lesson) }
.dot.visit { background:var(--appointment) }
@container(max-width:940px) {
  .calendar { display:block }
  .daily { border-left:none; border-top:1px solid var(--rule) }
  .day { min-height:78px }
}
@container(max-width:660px) {
  .day { padding:6px 0; min-height:52px; align-items:center }
  .entry,.day small { display:none }
  .dots { display:flex; gap:3px }
  .dots i { margin:0; width:6px; height:6px }
  .toolbar { padding:10px 12px; gap:6px }
  .toolbar .ops-actions { gap:7px }
}
</style>
