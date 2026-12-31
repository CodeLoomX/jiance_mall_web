<template>
  <section class="lesson-editor">
    <div class="lesson-title"><strong>上课安排</strong><span>{{ dayCount }} 个上课日 · {{ rows.length }} 个时段</span></div>
    <p v-if="!date || !time">选好开班日期和时刻后可生成课表。</p>
    <template v-else>
      <div class="pattern">
        <el-select v-model="pattern" aria-label="上课规律">
          <el-option label="工作日" value="work" /><el-option label="周六、周日" value="weekend" />
          <el-option label="每周同一天" value="weekly" /><el-option label="连续上课" value="daily" />
        </el-select>
        <el-input-number v-model="days" :min="minDays" :max="366" controls-position="right" :precision="0" aria-label="上课天数"><template #suffix>天</template></el-input-number>
        <el-button @click="generate(true)">重新生成</el-button>
      </div>
      <p v-if="rows.length">预计结束 <b>{{ last?.date }} {{ last?.end }}</b>。请核对每次上课时间，首课开始时间在上方修改。</p>
      <p v-else>这期还没有课表，请选择上课规律与天数后生成。</p>
      <div v-if="rows.length" class="slots">
        <div class="slot" v-for="(item,i) of rows" :key="i">
          <input type="date" v-model="item.date" :disabled="!i" :aria-label="'课次日期 '+(Number(i)+1)" />
          <span>{{ weekday(item.date) }}</span>
          <input type="time" v-model="item.start" :disabled="!i" :aria-label="'开始时间 '+(Number(i)+1)" />
          <span>至</span>
          <input type="time" v-model="item.end" :aria-label="'结束时间 '+(Number(i)+1)" />
          <button type="button" class="erase" :disabled="!i" @click="rows.splice(i,1)" :aria-label="'删除课次 '+(Number(i)+1)">×</button>
        </div>
      </div>
      <div v-if="rows.length" class="bottom">
        <el-button link type="primary" :disabled="rows.length>=366" @click="append">＋ 添加时段</el-button>
        <el-button link @click="syncTime">统一为首课时间</el-button>
      </div>
    </template>
  </section>
</template>
<script setup lang="ts">
import { computed, ref, watch } from '@vue/runtime-core'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { Lesson } from '@/types/api/course'
const props=defineProps<{ date: string; time?: string; minDays: number; existing: boolean }>()
const rows=defineModel<Lesson[]>({required:true})
const days=ref(Math.max(props.minDays,new Set(rows.value.map((x:Lesson)=>x.date)).size))
const last=computed(()=>rows.value.at(-1))
const dayCount=computed(()=>new Set(rows.value.map((x:Lesson)=>x.date)).size)
function weekday(s: string) { return s ? '周'+'日一二三四五六'[new Date(s).getUTCDay()] : '' }
function weekend(s: string) {return [0,6].includes(new Date(s).getUTCDay())}
function nextDay(s: string,n=1){return new Date(Date.parse(s)+n*86400000).toISOString().slice(0,10)}
const pattern=ref(weekend(props.date)?'weekend':'work')
const changed=ref(false)
let generated=''
function next(s:string) {
  do {s=nextDay(s,pattern.value==='weekly'?7:1)}
  while ((pattern.value==='work' && weekend(s)) || (pattern.value==='weekend' && !weekend(s)))
  return s
}
function append(){
  const x=last.value
  if(x?.date) rows.value.push({...x,date:next(x.date)})
}
function syncTime(){
  const first=rows.value[0]
  for(const row of rows.value){row.start=first.start;row.end=first.end}
}
async function generate(ask=false){
  if(!props.date || !props.time || !days.value) return
  if(ask && ((pattern.value==='work' && weekend(props.date)) || (pattern.value==='weekend' && !weekend(props.date))))
    return ElMessage.warning('开班日期与上课规律不符，请调整开班日期或上课规律')
  if(ask && rows.value.length && JSON.stringify(rows.value)!==generated) {
    if(!await ElMessageBox.confirm('重新生成将覆盖当前课次，继续吗？','重新生成课表',{confirmButtonText:'重新生成',cancelButtonText:'取消'}).then(()=>true).catch(()=>false))return
  }
  const start=props.time.slice(0,5)
  const hour=Number(start.slice(0,2))
  const duration=hour<16?8:3
  const end=hour+duration<24?String(hour+duration).padStart(2,'0')+start.slice(2):'23:59'
  let date=props.date
  rows.value=Array.from({length:days.value},()=>{const row={date,start,end};date=next(date);return row})
  generated=JSON.stringify(rows.value)
  changed.value=true
}
watch(()=>[props.date,props.time,props.minDays],()=>{
  if(!props.date || !props.time) return
  if(!rows.value.length || (changed.value && JSON.stringify(rows.value)===generated)) {
    pattern.value=weekend(props.date)?'weekend':'work'
    days.value=props.minDays
    generate()
  } else {
    rows.value[0].date=props.date
    rows.value[0].start=props.time.slice(0,5)
    days.value=Math.max(days.value,props.minDays)
  }
},{immediate:!props.existing})
</script>
<style scoped>
.lesson-editor {border-top:1px solid var(--rule);padding:16px 0 4px;color:var(--ink);font-size:14px}
.lesson-title,.bottom {display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap}
.lesson-title span,p,.slot span {color:var(--muted);font-size:13px}
p {line-height:1.7;margin:12px 0} p b{color:var(--ink)}
.pattern {display:grid;grid-template-columns:1.3fr 1fr auto;align-items:center;gap:10px;margin-top:14px}
.pattern :deep(.el-input-number){width:100%}
.slots {max-height:310px;overflow:auto}
.slot {display:grid;grid-template-columns:1.32fr 30px 1fr auto 1fr 26px;gap:6px;align-items:center;padding:5px 0}
.slot input {width:100%;min-width:0;font:inherit;color:inherit;padding:6px 3px;border:1px solid var(--el-border-color);border-radius:5px;background:var(--el-bg-color);height:36px}
.slot input:disabled{background:var(--el-fill-color-light)}
.erase {background:none;border:0;color:var(--el-color-danger);font-size:20px;cursor:pointer}
.erase:disabled{visibility:hidden}
.bottom{margin-top:12px}
@media(max-width:590px){.slot{grid-template-columns:1fr auto 1fr 24px;padding:10px 0;border-bottom:1px solid var(--rule)}
.slot input[type=date]{grid-column:1/4}.slot span:first-of-type{white-space:nowrap}
.pattern{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.pattern button{grid-column:1/-1}}
</style>
