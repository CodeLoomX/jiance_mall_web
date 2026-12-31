<template>
  <section class="lesson-editor">
    <div class="ops-between heading">
      <h2>上课计划</h2>
      <div class="tools">
        <el-button v-if="restorePoint" link type="primary" @click="restore">还原修改</el-button>
        <el-radio-group :model-value="manual" @change="changeMode(Boolean($event))">
          <el-radio-button :value="false">按规律排课</el-radio-button>
          <el-radio-button :value="true" :disabled="!rows.length">逐日调整</el-radio-button>
        </el-radio-group>
      </div>
    </div>
    <div v-if="!manual">
      <div class="date-line">
        <div>
          <label for="first-day">{{ count === 1 ? '上课日期' : '开班日期' }}</label>
          <el-date-picker id="first-day" type="date" value-format="YYYY-MM-DD" format="YYYY-MM-DD"
            placeholder="选日期或点下方日历" :clearable="false" :editable="false" :model-value="first || null"
            :disabled-date="disabledDate" @update:model-value="chooseStart" />
        </div>
        <div>
          <label for="day-count">上课天数 <small v-if="minDays>1">至少 {{ minDays }} 天</small></label>
          <el-input-number id="day-count" :model-value="count" :min="minDays" :max="366" :precision="0"
            @change="(value?: number) => setCount(value || minDays)" />
        </div>
      </div>
      <template v-if="count>1">
        <label>上课规律</label>
        <div class="choices">
          <button v-for="item in rules" :key="item.key" type="button" :aria-pressed="rule===item.key"
            @click="selectRule(item.key)">{{ item.label }}</button>
        </div>
        <div v-if="rule==='custom'" class="choices week-options">
          <button v-for="(key,i) in weekdays" :key="key" type="button" :aria-pressed="custom.includes(i)"
            @click="selectWeekday(i)">周{{ key }}</button>
        </div>
      </template>
      <div class="ops-between slot-heading">
        <label>{{ count===1 ? '上课时间' : '每天上课时间' }}</label>
        <div class="shortcuts">
          <button type="button" @click="preset('09:00','17:00')">全天</button>
          <button type="button" @click="preset('09:00','12:00')">上午</button>
          <button type="button" @click="preset('14:00','17:00')">下午</button>
          <button type="button" @click="preset('19:00','21:00')">晚间</button>
          <button type="button" @click="splitDay">上下午分段</button>
        </div>
      </div>
      <div v-for="(slot,i) in slots" :key="i" class="slot">
        <input type="time" v-model="slot.start" :aria-label="'开始时间 '+(Number(i)+1)" />
        <span>至</span>
        <input type="time" v-model="slot.end" :aria-label="'结束时间 '+(Number(i)+1)" />
        <button v-if="slots.length>1" type="button" class="minus" aria-label="删除时段" @click="removeSlot(i)">×</button>
        <el-button v-else link type="primary" @click="addSlot">＋ 时段</el-button>
      </div>
    </div>
    <div class="summary" v-if="rows.length" aria-live="polite">
      <div><b>{{ days.length }} 天</b> · {{ rows.length }} 个时段</div>
      <div>{{ range }}</div>
    </div>
    <div v-if="problem" class="problem" role="alert">{{ problem }}</div>
    <div class="month-card" v-if="manual || count>1 || !first">
      <div class="ops-between month-bar">
        <div class="tools">
          <button type="button" aria-label="上个月" @click="move(-1)">‹</button>
          <strong>{{ view.slice(0,4) }} 年 {{ +view.slice(5) }} 月</strong>
          <button type="button" aria-label="下个月" @click="move(1)">›</button>
        </div>
        <span>{{ manual ? '点日期可加课或停课' : '点日期选开班日' }}</span>
      </div>
      <div class="month-grid">
        <span v-for="w in weekdays" :key="w">{{ w }}</span>
        <button type="button" v-for="date in cells" :key="date" :aria-label="date"
          :disabled="date<earliest && !selected.has(date)" :aria-pressed="selected.has(date)"
          :class="{ faded:!date.startsWith(view), first: date===days[0], last:date===days.at(-1) && days.length>1 }"
          @click="pick(date)">
          {{ +date.slice(-2) }}<small v-if="date===days[0]">开</small>
          <small v-else-if="date===days.at(-1)">结</small>
        </button>
      </div>
      <div class="months" v-if="covered.length>1">
        <button type="button" v-for="m in covered" :key="m" :aria-pressed="view===m" @click="view=m">
          {{ m.slice(0,4)===view.slice(0,4) ? '' : m.slice(0,4)+'年' }}{{ +m.slice(5) }}月 · {{ days.filter((d:string)=>d.startsWith(m)).length }}天
        </button>
      </div>
    </div>
    <p class="tip" v-if="!manual && count>1">蓝色为上课日。调休、补课或个别日期改时间，请选「逐日调整」。</p>
    <div v-if="manual" class="manual">
      <div class="ops-between"><strong>逐日时间</strong><span>改动只影响当前时段</span></div>
      <div class="details">
        <div class="slot day" v-for="(r,i) in rows" :key="i">
          <span class="date">{{ r.date.slice(5) }} 周{{ weekdays[weekday(r.date)] }}</span>
          <input type="time" v-model="r.start" :aria-label="r.date+' 开始 '+(Number(i)+1)" />
          <span>至</span>
          <input type="time" v-model="r.end" :aria-label="r.date+' 结束 '+(Number(i)+1)" />
          <button type="button" class="plus" :aria-label="r.date+' 添加时段'" @click="insert(i)">＋</button>
          <button type="button" class="minus" :disabled="rows.length===1" :aria-label="r.date+' 删除时段'" @click="rows.splice(i,1)">×</button>
        </div>
      </div>
    </div>
  </section>
</template>
<script setup lang="ts">
import { ref, computed, watch } from '@vue/runtime-core'
import { ElMessage } from 'element-plus'
import type { Lesson } from '@/types/api/course'
import { nowBJ, confirmAction } from '@/components/Operations/workspace'
import { calendarCells, dates, infer, ordered, plan, rules, standard, validate, weekday, weekdays, type Rule, type Slot } from './planner'

const props = defineProps<{ date: string; minDays: number; existing: boolean; template?: Lesson[] }>()
const rows = defineModel<Lesson[]>({required:true})
const original = rows.value.map((r:Lesson)=>({...r}))
const template = original.length ? original : props.template || []
const inferred = infer(template)
const today = nowBJ().slice(0,10)
const earliest = props.existing && props.date && props.date<today ? props.date : today
const first = ref(original[0]?.date || props.date || '')
let anchor = first.value
const count = ref(Math.max(props.minDays, dates(template).length))
const rule = ref(template.length ? inferred.rule : standard(first.value))
const custom = ref(inferred.custom.length ? inferred.custom : [0,2,4])
const view = ref((first.value || today).slice(0,7))
const manual = ref(original.length>0 && !inferred.regular)
const changedRule = ref(Boolean(props.existing || props.template?.length))
const slots = ref<Slot[]>(inferred.slots.length ? inferred.slots : [
  {start:'09:00',end:'17:00'}
])
const days = computed(()=>dates(rows.value))
const selected = computed(()=>new Set(days.value))
const cells = computed(()=>calendarCells(view.value))
const covered = computed(()=>[...new Set(days.value.map(d=>d.slice(0,7)))])
const restorePoint = computed(()=>props.existing && original.length>0 && JSON.stringify(rows.value)!==JSON.stringify(original))
const range = computed(()=>{
  const start = rows.value[0], end = rows.value.at(-1)!
  return start.date+' '+start.start+' 至 '+(start.date===end.date?'':end.date+' ')+end.end
})
const problem = computed(()=> {
  if (!manual.value && count.value*slots.value.length>366) return '上课时段超过 366 个，请减少天数或合并时段'
  return rows.value.length ? validate(rows.value,props.minDays) : ''
})
function move(amount:number) {
  const d=new Date(view.value+'-01')
  d.setUTCMonth(d.getUTCMonth()+amount)
  view.value=d.toISOString().slice(0,7)
}
function disabledDate(d:Date) {
  const [y,m,day]=earliest.split('-').map(Number)
  return d<new Date(y,m-1,day)
}
function generate() {
  if (manual.value) return
  const next=plan(anchor,count.value,slots.value,rule.value,custom.value)
  if (next.length && first.value!==next[0].date) {
    first.value=next[0].date
    if (first.value!==anchor) ElMessage.info('已按所选规律顺延至 '+first.value+' 开班')
  }
  if (first.value) view.value=first.value.slice(0,7)
  rows.value=next
}
function chooseStart(d:string) {
  if (!d) return
  first.value=d
  anchor=d
  if (!changedRule.value) rule.value=standard(d)
  generate()
}
function selectRule(key:Rule) {
  changedRule.value=true
  rule.value=key
  generate()
}
function selectWeekday(n:number) {
  if (custom.value.length===1 && custom.value.includes(n)) return ElMessage.warning('请保留至少一个上课日')
  custom.value=custom.value.includes(n) ? custom.value.filter(i=>i!==n) : [...custom.value,n]
  generate()
}
function setCount(n:number) {count.value=n;generate()}
function preset(start:string,end:string) {slots.value=[{start,end}]}
function splitDay() {
  slots.value=[{start:'09:00',end:'12:00'},{start:'13:30',end:'17:00'}]
}
function removeSlot(index:number) {slots.value.splice(index,1)}
function nextSlot(after:string) {
  const h=Number(after.slice(0,2))
  const end=h<21 ? String(h+2).padStart(2,'0')+after.slice(2) : '23:59'
  return { start:after,end }
}
function addSlot() {
  slots.value.push(nextSlot(slots.value.at(-1)!.end))
}
function insert(i:number) {
  if (rows.value.length>=366) return ElMessage.warning('最多安排 366 个时段')
  const row=rows.value[i]
  rows.value.splice(i+1,0,{date:row.date,...nextSlot(row.end)})
}
function pick(date:string) {
  if (!manual.value) return chooseStart(date)
  if (selected.value.has(date)) {
    if (days.value.length===1) {
      ElMessage.info('请先点选新的上课日期，再取消原日期')
      return
    }
    rows.value=rows.value.filter((x:Lesson)=>x.date!==date)
  } else {
    if (rows.value.length+slots.value.length>366) return ElMessage.warning('最多安排 366 个时段')
    rows.value=ordered([...rows.value,...slots.value.map(s=>({date,...s}))])
  }
}
function resetFields(source:Lesson[]) {
  const settings=infer(source)
  first.value=source[0].date
  anchor=first.value
  view.value=first.value.slice(0,7)
  rule.value=settings.rule
  changedRule.value=true
  slots.value=settings.slots
  custom.value=settings.custom
  count.value=Math.max(props.minDays,dates(source).length)
  manual.value=!settings.regular
}
function restore() {
  rows.value=original.map((r:Lesson)=>({...r}))
  resetFields(rows.value)
}
async function changeMode(next:boolean) {
  if (next) {
    if (problem.value) return ElMessage.warning(problem.value)
    manual.value=true
    return
  }
  const sorted=ordered(rows.value)
  if (!infer(sorted).regular || days.value.length<props.minDays) {
    if (!await confirmAction('按规律排课将根据首日时段和选中的星期重新安排各天，单独调整的时间将被替换。','按规律重排')) return
  }
  resetFields(sorted)
  manual.value=false
  generate()
}
watch(slots,generate,{deep:true})
watch(()=>props.minDays,(n)=>{
  if (manual.value) return
  count.value=n
  generate()
})

</script>
<style scoped>
.lesson-editor { color:var(--ink); min-width:0; font-size:14px }
.heading {margin-bottom:16px;gap:8px;min-height:36px}
.date-line {display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:16px}
.date-line>div {min-width:0}
.date-line :deep(.el-date-editor),.date-line :deep(.el-input-number) {width:100%}
.date-line small {font-size:13px;line-height:1;color:var(--muted);margin-left:6px}
.date-line :deep(.el-input-number .el-input__inner) {text-align:center}
.date-line label,.date-line+label,.slot-heading>label {display:block;margin:0 0 6px;font-weight:500;line-height:22px}
.date-line+label {margin-top:16px}
.tools,.choices,.shortcuts,.months {display:flex;gap:8px;flex-wrap:wrap;align-items:center}
button {color:inherit;background:none;border:0;cursor:pointer;font:inherit;padding:0}
button:disabled {cursor:default;color:#b6c0ce}
button:focus-visible {outline:2px solid #286bd7;outline-offset:1px}
.choices button,.months button {border:1px solid #d7dfeb;border-radius:5px;padding:6px 10px;flex:1;white-space:nowrap}
button[aria-pressed=true],.choices button:hover,.months button:hover {color:var(--el-color-primary);background:#edf4ff;border-color:#77a4ef}
.week-options {margin-top:9px}
.week-options button {padding:4px 7px}
.slot-heading {margin:13px 0 7px;gap:3px 12px}
.slot-heading label {margin:0}
.shortcuts {gap:4px}
.shortcuts button {padding:0 8px;border-radius:4px}
.shortcuts button:hover {background:var(--el-color-primary-light-9)}
.shortcuts button,.plus {font-size:14px;color:var(--el-color-primary);min-height:26px}
.shortcuts button:hover {text-decoration:underline}
.slot {display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) 60px;align-items:center;gap:10px;margin:6px 0}
.slot input {font:inherit;height:36px;width:100%;min-width:0;border:1px solid var(--el-border-color);color:var(--ink);background:var(--el-bg-color);border-radius:5px;padding:0 12px}
.slot input:focus {outline:1px solid var(--el-color-primary)}
.minus,.plus {font-size:20px;line-height:34px}
.minus:enabled {color:#b44742}
.summary {display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:4px 10px;margin:15px 0 10px;background:#edf5ff;border-radius:6px;padding:10px 14px;color:#224f98;font-size:14px}
.summary b {font-size:14px}
.problem {color:#a2480d;margin:9px 0}
.month-card {margin-top:12px;border:1px solid var(--rule);padding:8px 14px 13px;border-radius:8px}
.month-bar {gap:5px}
.month-bar .tools {gap:6px}
.month-bar button {font-size:23px;width:30px;line-height:28px;border-radius:5px}
.month-bar span,.tip,.manual span {color:var(--muted);font-size:13px}
.month-grid {display:grid;grid-template-columns:repeat(7,1fr);text-align:center;gap:3px}
.month-grid>span {font-size:12px;color:var(--muted);padding:5px}
.month-grid button {height:32px;border-radius:4px;position:relative}
.month-grid button[aria-pressed=true] {font-weight:600;background:#dceaff}
.month-grid button.first,.month-grid button.last {background:#225dc4;color:white}
.month-grid small {font-size:12px;margin-left:4px}
.month-grid button.faded[aria-pressed=false] {color:#a7b4c6}
.month-grid button:enabled:hover,.month-bar button:hover {box-shadow:inset 0 0 0 1px var(--el-color-primary)}
.months {margin-top:10px;max-height:84px;overflow-y:auto}
.months button {flex:none;font-size:12px;padding:4px 8px}
.lesson-editor .tip {margin-top:8px;color:var(--muted)}
.manual {margin-top:16px}
.day {grid-template-columns:92px minmax(0,1fr) auto minmax(0,1fr) 24px 26px}
.details {overflow:auto;max-height:285px}
@media(max-width:560px){
 .date-line {grid-template-columns:1fr;gap:10px}
 .slot {gap:5px}
 .slot input {padding:0 4px}
 .slot.day {grid-template-columns:minmax(0,1fr) auto minmax(0,1fr) 24px 22px}
 .day .date {grid-column:1/-1}
 .month-card {padding:8px}
 .month-grid small {display:none}
 .choices:not(.week-options) {display:grid;grid-template-columns:repeat(6,minmax(0,1fr))}
 .choices:not(.week-options) button {grid-column:span 2}
 .choices:not(.week-options) button:nth-child(n+4) {grid-column:span 3}
 .choices button {padding:6px 4px}
}
</style>
